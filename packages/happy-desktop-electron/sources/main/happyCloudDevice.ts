import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { cpus, machine, release } from "node:os";
import { dirname, join } from "node:path";
import { HAPPY_CLOUD_API_URL } from "../shared/happyCloud";
import { execFileHiddenAsync } from "./childProcess";

/** The platform named in both the signed sign-in request and the token exchange. */
export const happyCloudDevicePlatform =
    process.platform === "darwin" ? "macos" : process.platform === "win32" ? "windows" : "linux";

const DEVICE_READ_TIMEOUT_MS = 1_000;
const ACCOUNT_ORIGIN = new URL(HAPPY_CLOUD_API_URL).origin;

/** A bounded, visible label with no control, zero-width or text-direction characters. */
export function happyCloudLabel(value: string, limit: number): string {
    const visible = value
        .normalize("NFC")
        .replace(/[\p{C}\p{Default_Ignorable_Code_Point}\u2800]/gu, " ")
        .replace(/\s+/gu, " ")
        .trim();
    return Array.from(visible).slice(0, limit).join("").trim();
}

/** Read only the product model. No computer name, serial number or machine ID. */
async function hardwareModel(): Promise<string> {
    const options = { timeout: DEVICE_READ_TIMEOUT_MS, maxBuffer: 4096 };
    if (process.platform === "darwin") {
        const { stdout } = await execFileHiddenAsync(
            "/usr/sbin/sysctl",
            ["-n", "hw.model"],
            options,
        );
        return stdout;
    }
    if (process.platform === "win32") {
        const reg = join(process.env.SystemRoot ?? "C:\\Windows", "System32", "reg.exe");
        const { stdout } = await execFileHiddenAsync(
            reg,
            ["query", "HKLM\\HARDWARE\\DESCRIPTION\\System\\BIOS", "/v", "SystemProductName"],
            options,
        );
        return /^\s*SystemProductName\s+REG_SZ\s+(.+)$/imu.exec(stdout)?.[1] ?? "";
    }
    const signal = AbortSignal.timeout(DEVICE_READ_TIMEOUT_MS);
    return readFile("/sys/class/dmi/id/product_name", { encoding: "utf8", signal }).catch(() =>
        readFile("/sys/firmware/devicetree/base/model", { encoding: "utf8", signal }),
    );
}

/** On Linux Electron reports the kernel. Prefer the distribution's own version. */
async function systemVersion(): Promise<string> {
    if (process.platform !== "linux") return process.getSystemVersion();
    const info = await readFile("/etc/os-release", {
        encoding: "utf8",
        signal: AbortSignal.timeout(DEVICE_READ_TIMEOUT_MS),
    });
    return /^PRETTY_NAME=["']?([^"'\r\n]+)/mu.exec(info)?.[1] ?? "";
}

const INSTALL_ID = /^[A-Za-z0-9._:-]{1,64}$/u;

/**
 * This installation's ID: made once, kept in `path`, and named as `deviceId` in
 * every sign-in so the server can tell this app from the person's others. A
 * file that cannot be kept only makes this run name a new installation.
 */
export function happyCloudInstallIdRead(path: string): string {
    try {
        const stored = readFileSync(path, "utf8").trim();
        if (INSTALL_ID.test(stored)) return stored;
    } catch {
        // Made below.
    }
    const created = randomUUID();
    try {
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, `${created}\n`, { mode: 0o600 });
    } catch {
        // This run still names one installation.
    }
    return created;
}

const PLACEHOLDER =
    /^(?:unknown|default string|not specified|system product name|to be filled by o\.e\.m\.)$/iu;

let hardware: Promise<{ readonly model: string; readonly osVersion: string }> | undefined;

/**
 * The product model and system version, read once per run and shared by every
 * caller. `model` is empty when the computer names no real product.
 */
export function happyCloudHardwareRead(): Promise<{
    readonly model: string;
    readonly osVersion: string;
}> {
    return (hardware ??= Promise.all([
        hardwareModel().catch(() => ""),
        systemVersion().catch(() => ""),
    ]).then(([product, version]) => {
        const model = happyCloudLabel(product, 100);
        return {
            model: !model || PLACEHOLDER.test(model) || model.includes("\uFFFD") ? "" : model,
            osVersion: happyCloudLabel(version, 64),
        };
    }));
}

async function deviceHeader(appVersion: string, installId: string | undefined): Promise<string> {
    const read = await happyCloudHardwareRead();
    const model = read.model || happyCloudLabel(`${machine()} ${cpus()[0]?.model || "CPU"}`, 100);
    const osVersion = read.osVersion || happyCloudLabel(release(), 64);
    return Buffer.from(
        JSON.stringify({
            deviceKind: "desktop",
            platform: happyCloudDevicePlatform,
            appVersion,
            model,
            osVersion,
            ...(installId ? { deviceId: installId } : {}),
        }),
        "utf8",
    ).toString("base64url");
}

/** Only the cluster's own token endpoints receive the native device details. */
export function happyCloudDeviceCreate(
    version: string,
    send: typeof globalThis.fetch,
    installId?: string,
) {
    const appVersion = happyCloudLabel(version, 40);
    let header: Promise<string> | undefined;
    const fetch: typeof globalThis.fetch = async (input, init) => {
        if (!appVersion || init?.method !== "POST" || input instanceof Request)
            return send(input, init);
        const url = new URL(input);
        if (
            url.origin !== ACCOUNT_ORIGIN ||
            url.username ||
            url.password ||
            url.search ||
            url.hash ||
            !/^\/(?:v1\/session|v1\/servers\/[a-zA-Z0-9_-]+\/token|token)$/u.test(url.pathname)
        )
            return send(input, init);
        // Concurrent refreshes on restore share a single hardware lookup.
        const headers = new Headers(init.headers);
        headers.set("Happy-Device", await (header ??= deviceHeader(appVersion, installId)));
        return send(url, { ...init, headers, redirect: "error" });
    };
    return { appVersion, fetch };
}
