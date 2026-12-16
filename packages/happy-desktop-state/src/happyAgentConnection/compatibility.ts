declare const __HAPPY_ALLOW_SOURCE_AGENT__: boolean | undefined;

import type { DaemonVersion } from "happy-desktop-client";
import type { ServerCompatibility } from "./types.js";

// Desktop requires runners (protocol 26). Keep this product minimum independent
// of the SDK's newest protocol: additive features must not raise the global gate.
export const MINIMUM_HAPPY_AGENT_PROTOCOL_VERSION = 26;

/**
 * The oldest Happy Agent this build works with, as the daemon's own product
 * version — the number people see, install, and update to.
 *
 * This is the one knob to raise when Happy starts requiring a newer daemon.
 * The wire protocol number stays the hard gate underneath: a daemon speaking
 * an older protocol cannot be talked to at all, whatever its version says.
 * The screens quote this version, not the protocol number.
 */
export const MINIMUM_HAPPY_AGENT_VERSION = "0.4.44";

/**
 * Orders two daemon product versions the way releases are cut: by the dotted
 * numeric release, then a prerelease (`0.4.84-preview.2`) before the release it
 * previews and in its own numeric order. A feature that first ships in a
 * preview is therefore present in that preview, later ones, and the release.
 */
function versionCompare(left: string, right: string): number {
    const [leftRelease = "", leftPreview] = left.split("-", 2);
    const [rightRelease = "", rightPreview] = right.split("-", 2);
    const release = dottedCompare(leftRelease, rightRelease);
    if (release !== 0) return release;
    if (leftPreview === undefined || rightPreview === undefined)
        return leftPreview === rightPreview ? 0 : leftPreview === undefined ? 1 : -1;
    return dottedCompare(
        leftPreview.replace(/^[^.\d]*\.?/u, ""),
        rightPreview.replace(/^[^.\d]*\.?/u, ""),
    );
}

function dottedCompare(left: string, right: string): number {
    const leftParts = left.split(".");
    const rightParts = right.split(".");
    const length = Math.max(leftParts.length, rightParts.length);
    for (let index = 0; index < length; index += 1) {
        const leftValue = Number.parseInt(leftParts[index] ?? "0", 10) || 0;
        const rightValue = Number.parseInt(rightParts[index] ?? "0", 10) || 0;
        if (leftValue !== rightValue) return leftValue < rightValue ? -1 : 1;
    }
    return 0;
}

/** Whether the last daemon product version observed supports a versioned feature. */
export function happyAgentVersionAtLeast(
    version: string | undefined,
    minimumVersion: string,
): boolean {
    return version !== undefined && versionCompare(version, minimumVersion) >= 0;
}

export const CHECKING_SERVER_COMPATIBILITY: ServerCompatibility = {
    status: "checking",
    minimumSupportedProtocolVersion: MINIMUM_HAPPY_AGENT_PROTOCOL_VERSION,
    minimumSupportedVersion: MINIMUM_HAPPY_AGENT_VERSION,
};

export function serverCompatibility(
    version: DaemonVersion,
): Exclude<ServerCompatibility, { status: "checking" }> {
    const protocol =
        Number.isSafeInteger(version.protocol) && version.protocol >= 0 ? version.protocol : 0;
    const supported = {
        minimumSupportedProtocolVersion: MINIMUM_HAPPY_AGENT_PROTOCOL_VERSION,
        minimumSupportedVersion: MINIMUM_HAPPY_AGENT_VERSION,
        serverProtocolVersion: protocol,
        serverVersion: version.daemon,
    };
    // Opt-in source builds retain their honest 0.0.0 identity. The wire protocol
    // remains mandatory, and ordinary builds still require the released version.
    const sourceBuild =
        typeof __HAPPY_ALLOW_SOURCE_AGENT__ !== "undefined" &&
        __HAPPY_ALLOW_SOURCE_AGENT__ === true &&
        version.daemon === "0.0.0";
    if (
        protocol < MINIMUM_HAPPY_AGENT_PROTOCOL_VERSION ||
        (!sourceBuild && !happyAgentVersionAtLeast(version.daemon, MINIMUM_HAPPY_AGENT_VERSION))
    )
        return { ...supported, status: "server_outdated" };
    return { ...supported, status: "compatible" };
}

export function describeServerCompatibility(compatibility: ServerCompatibility): string {
    if (compatibility.status === "server_outdated") {
        if (compatibility.serverProtocolVersion < compatibility.minimumSupportedProtocolVersion)
            return `Happy Agent on this machine is version ${compatibility.serverVersion}, but this build of Happy requires a more recent version.`;
        return `Happy Agent on this machine is version ${compatibility.serverVersion}, but this build of Happy needs at least version ${compatibility.minimumSupportedVersion}.`;
    }
    return compatibility.status === "compatible"
        ? "The Happy Agent server is compatible."
        : "The Happy Agent server compatibility check is still in progress.";
}
