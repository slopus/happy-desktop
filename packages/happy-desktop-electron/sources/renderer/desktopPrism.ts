import { HAPPY_SHARE_LINK_ORIGIN } from "happy-desktop-state";
import { HAPPY_CLOUD_IDENTITY_URL } from "../shared/happyCloud";

// Only the H path registers a short-lived lookup. QR keeps the full public key.
// This POST carries no cookies, watch token, secret or grant. Desktop only
// displays the four pages once Accounts has acknowledged this particular key.
export async function desktopPrismEnable(
    link: string,
    signal: AbortSignal,
): Promise<readonly number[]> {
    const prefix = `${HAPPY_SHARE_LINK_ORIGIN}/#1/sign-in?`;
    const publicKey = link.slice(prefix.length);
    if (!link.startsWith(prefix) || !/^[-_A-Za-z0-9]{42}[AEIMQUYcgkosw048]$/u.test(publicKey))
        throw new Error("Invalid computer sign-in link");
    const tag = new TextEncoder().encode("happy-prism:v1\n");
    const input = new Uint8Array(tag.length + 32);
    input.set(tag);
    input.set(
        Uint8Array.from(atob(publicKey.replaceAll("-", "+").replaceAll("_", "/")), (c) =>
            c.charCodeAt(0),
        ),
        tag.length,
    );
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", input));
    const response = await fetch(
        new URL("v2/auth/sign-in-request/prism/enable", HAPPY_CLOUD_IDENTITY_URL),
        {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ publicKey }),
            credentials: "omit",
            redirect: "error",
            referrerPolicy: "no-referrer",
            signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
        },
    );
    if (response.status !== 204) throw new Error("Color scanning is unavailable");
    return desktopPrismPages(digest);
}

// 60 high bits of the domain-separated digest. Each face contributes 15
// bits, a 2-bit ordinal and a nibble of CRC-16 (shared with HappyPrism.c).
export function desktopPrismPages(digest: Uint8Array): readonly number[] {
    let crc = 0xffff;
    const pages: number[] = [];
    for (let i = 0; i < 60; i++) {
        const bit = (digest[i >> 3]! >> (7 - (i % 8))) & 1;
        const mix = (crc >> 15) ^ bit;
        crc = ((crc << 1) & 0xffff) ^ (mix ? 0x1021 : 0);
        const page = Math.floor(i / 15);
        pages[page] = ((pages[page] ?? 0) << 1) | bit;
    }
    return pages.map(
        (payload, index) => payload | (((crc >> (12 - index * 4)) & 15) << 15) | (index << 19),
    );
}

/** An advisory wake can be shared by two different screens. It only starts
 * motion. A failed listener also starts motion, so the H remains usable. */
export async function desktopPrismListen(link: string, signal: AbortSignal): Promise<void> {
    const publicKey = link.slice(`${HAPPY_SHARE_LINK_ORIGIN}/#1/sign-in?`.length);
    const url = new URL("v2/auth/sign-in-request/prism/listen", HAPPY_CLOUD_IDENTITY_URL);
    while (!signal.aborted) {
        const began = performance.now();
        const response = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ publicKey }),
            credentials: "omit",
            redirect: "error",
            referrerPolicy: "no-referrer",
            signal: AbortSignal.any([signal, AbortSignal.timeout(26000)]),
        });
        if (response.status !== 204 || performance.now() - began < 1000) return;
    }
}
