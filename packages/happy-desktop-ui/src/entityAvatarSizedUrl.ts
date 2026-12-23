/**
 * An entity avatar's or entity icon's address at the size it is drawn: the
 * server answers `size` with the smallest square rendition (64, 128, 256 or
 * 512) at least that many pixels, so it is asked for the box's CSS pixels
 * times the device's scale.
 */
export function entityAvatarSizedUrl(url: string, cssPixels: number): string {
    const scale = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
    const size = String(Math.ceil(cssPixels * scale));
    return `${url}${url.includes("?") ? "&" : "?"}size=${size}`;
}
