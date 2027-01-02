/**
 * Reads an address a copy or a save was given, wherever its bytes are.
 *
 * A picture sent from this window is shown from a `data:` address until the
 * server has one for it. The page's Content-Security-Policy lets an image show
 * such an address but lets nothing connect to it, so `fetch` refuses what is
 * plainly on screen. Its bytes are in the address itself and are decoded here;
 * every other address is fetched.
 */
export async function addressRead(url: string, init?: RequestInit): Promise<Response> {
    if (!/^data:/iu.test(url)) return fetch(url, init);
    const comma = url.indexOf(",");
    if (comma === -1) throw new Error("The file's address holds no data.");
    const header = url.slice("data:".length, comma);
    const mediaType = header.replace(/;\s*base64\s*$/iu, "");
    const body = url.slice(comma + 1);
    const bytes =
        mediaType === header
            ? new TextEncoder().encode(decodeURIComponent(body))
            : Uint8Array.from(atob(body), (character) => character.charCodeAt(0));
    return new Response(bytes, {
        headers: {
            "content-type": mediaType || "text/plain;charset=US-ASCII",
            "content-length": String(bytes.byteLength),
        },
    });
}
