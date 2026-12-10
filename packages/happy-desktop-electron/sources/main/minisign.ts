import { createHash, createPublicKey, verify } from "node:crypto";

/** The prefix that makes a raw Ed25519 public key a DER `SubjectPublicKeyInfo`. */
const ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");

/**
 * Whether `signature`, a minisign `.minisig` file's text, signs `message`
 * with the key in `publicKey`, the base64 line minisign prints for it. Both
 * the signature and its trusted comment's global signature must hold, as
 * `minisign -V` checks them. Prehashed (`ED`) and legacy (`Ed`) signatures
 * are both accepted.
 */
export function minisignVerify(message: Uint8Array, signature: string, publicKey: string): boolean {
    const key = Buffer.from(publicKey.trim(), "base64");
    if (key.length !== 42 || key.subarray(0, 2).toString("latin1") !== "Ed") return false;
    const keyId = key.subarray(2, 10);
    const verifier = createPublicKey({
        key: Buffer.concat([ED25519_SPKI_PREFIX, key.subarray(10)]),
        format: "der",
        type: "spki",
    });

    const lines = signature.split(/\r?\n/u);
    if (!lines[0]?.startsWith("untrusted comment:")) return false;
    const signed = Buffer.from(lines[1]?.trim() ?? "", "base64");
    const trustedPrefix = "trusted comment: ";
    const trustedLine = lines[2] ?? "";
    if (signed.length !== 74 || !trustedLine.startsWith(trustedPrefix)) return false;
    const algorithm = signed.subarray(0, 2).toString("latin1");
    if (algorithm !== "ED" && algorithm !== "Ed") return false;
    if (!signed.subarray(2, 10).equals(keyId)) return false;
    const body = signed.subarray(10);
    const signedMessage =
        algorithm === "ED" ? createHash("blake2b512").update(message).digest() : message;
    if (!verify(null, signedMessage, verifier, body)) return false;

    const global = Buffer.from(lines[3]?.trim() ?? "", "base64");
    if (global.length !== 64) return false;
    const trusted = Buffer.from(trustedLine.slice(trustedPrefix.length), "utf8");
    return verify(null, Buffer.concat([body, trusted]), verifier, global);
}
