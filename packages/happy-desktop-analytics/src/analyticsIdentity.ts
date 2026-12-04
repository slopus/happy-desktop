import type { AnalyticsAccountKind, AnalyticsMemberRole } from "./analyticsCatalog";

/**
 * Who an event is about, as the catalog's `identity` section defines it: the
 * account the action happened in. Only ids the catalog names go in, and each
 * leaves only hashed.
 */
export type AnalyticsAccount =
    /**
     * A Happy Cloud server. `serverId` is its health `instanceId`, `userId`
     * the reader's user there, `owner` what `GET /v0/permissions` said;
     * each undefined until read.
     */
    | {
          readonly kind: "happy_cloud";
          readonly serverId: string | undefined;
          readonly userId: string | undefined;
          readonly owner: boolean | undefined;
      }
    /** A Happy Agent reached with no account; `agentId` is its health `instanceId`. */
    | { readonly kind: "my_computer"; readonly agentId: string | undefined }
    /** Someone else's server: nothing of it is hashed or sent. */
    | { readonly kind: "team_server" }
    | { readonly kind: "none" };

/** The common properties that say whose an event is. */
export interface AnalyticsAccountProperties {
    /**
     * An `H()` hash, or null for this install's own ID, which only the
     * envelope knows: it is read only right before a request that may go.
     */
    readonly happy_identity: string | null;
    readonly account_kind: AnalyticsAccountKind;
    readonly connection_hash: string | null;
    readonly member_role: AnalyticsMemberRole | null;
}

/** What a server, user, or agent id must look like; anything else is unknown. */
const ID = /^[a-z][a-z0-9]{23}$/;

const idOf = (value: string | undefined): string | undefined =>
    value !== undefined && ID.test(value) ? value : undefined;

const ROUND = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const rotate = (value: number, bits: number): number => (value >>> bits) | (value << (32 - bits));

/**
 * SHA-256 of a string's UTF-8 bytes, as lowercase hex. Written out so an event
 * is put together in the call that sends it, the window's closing included,
 * which Web Crypto's promise could not keep.
 */
export function analyticsSha256(text: string): string {
    const bytes = new TextEncoder().encode(text);
    const padded = new Uint8Array((((bytes.length + 8) >> 6) + 1) << 6);
    padded.set(bytes);
    padded[bytes.length] = 0x80;
    const view = new DataView(padded.buffer);
    const bits = bytes.length * 8;
    view.setUint32(padded.length - 8, Math.floor(bits / 0x1_0000_0000));
    view.setUint32(padded.length - 4, bits >>> 0);
    const hash = new Uint32Array([
        0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab,
        0x5be0cd19,
    ]);
    const words = new Uint32Array(64);
    for (let offset = 0; offset < padded.length; offset += 64) {
        for (let index = 0; index < 16; index += 1)
            words[index] = view.getUint32(offset + index * 4);
        for (let index = 16; index < 64; index += 1) {
            const early = words[index - 15]!;
            const late = words[index - 2]!;
            words[index] =
                words[index - 16]! +
                (rotate(early, 7) ^ rotate(early, 18) ^ (early >>> 3)) +
                words[index - 7]! +
                (rotate(late, 17) ^ rotate(late, 19) ^ (late >>> 10));
        }
        let [a, b, c, d, e, f, g, h] = [...hash] as [
            number,
            number,
            number,
            number,
            number,
            number,
            number,
            number,
        ];
        for (let index = 0; index < 64; index += 1) {
            const first =
                (h +
                    (rotate(e, 6) ^ rotate(e, 11) ^ rotate(e, 25)) +
                    ((e & f) ^ (~e & g)) +
                    ROUND[index]! +
                    words[index]!) >>>
                0;
            const second =
                ((rotate(a, 2) ^ rotate(a, 13) ^ rotate(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>>
                0;
            h = g;
            g = f;
            f = e;
            e = (d + first) >>> 0;
            d = c;
            c = b;
            b = a;
            a = (first + second) >>> 0;
        }
        const rounds = [a, b, c, d, e, f, g, h];
        for (let index = 0; index < 8; index += 1) hash[index] = hash[index]! + rounds[index]!;
    }
    return [...hash].map((word) => word.toString(16).padStart(8, "0")).join("");
}

/** The few inputs this window hashes, each kept once. */
const hashes = new Map<string, string>();
const HASHES_KEPT = 64;

/** The catalog's `H(x)`: the first 32 hex characters of SHA-256 of `x`. */
export function analyticsHash(input: string): string {
    const kept = hashes.get(input);
    if (kept !== undefined) return kept;
    const hash = analyticsSha256(input).slice(0, 32);
    if (hashes.size >= HASHES_KEPT) hashes.clear();
    hashes.set(input, hash);
    return hash;
}

/** The common identity properties of an event that belongs to `account`. */
export function analyticsAccountProperties(account: AnalyticsAccount): AnalyticsAccountProperties {
    switch (account.kind) {
        case "happy_cloud": {
            const serverId = idOf(account.serverId);
            const userId = idOf(account.userId);
            return {
                happy_identity:
                    serverId !== undefined && userId !== undefined
                        ? analyticsHash(`happy-identity:cloud:${serverId}:${userId}`)
                        : null,
                account_kind: "happy_cloud",
                connection_hash:
                    serverId === undefined
                        ? null
                        : analyticsHash(`happy-connection:cloud:${serverId}`),
                // A role is on a server: with no server, there is none.
                member_role:
                    serverId === undefined || account.owner === undefined
                        ? null
                        : account.owner
                          ? "owner"
                          : "member",
            };
        }
        case "my_computer": {
            const agentId = idOf(account.agentId);
            return {
                happy_identity:
                    agentId === undefined ? null : analyticsHash(`happy-identity:agent:${agentId}`),
                account_kind: "my_computer",
                connection_hash:
                    agentId === undefined
                        ? null
                        : analyticsHash(`happy-connection:agent:${agentId}`),
                member_role: null,
            };
        }
        case "team_server":
        case "none":
            return {
                happy_identity: null,
                account_kind: account.kind,
                connection_hash: null,
                member_role: null,
            };
    }
}
