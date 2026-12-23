/** The red, green and blue of a `#rgb`, `#rgba`, `#rrggbb` or `#rrggbbaa` colour; its alpha is ignored. */
export function channels(color: string): [number, number, number] {
    const hex = color.slice(1);
    const full = hex.length < 6 ? [...hex].map((digit) => digit + digit).join("") : hex;
    return [0, 2, 4].map((at) => Number.parseInt(full.slice(at, at + 2), 16)) as [
        number,
        number,
        number,
    ];
}

function luminance(color: readonly number[]): number {
    const [red, green, blue] = color.map((channel) => {
        const value = channel / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(one: number, other: number): number {
    return (Math.max(one, other) + 0.05) / (Math.min(one, other) + 0.05);
}

/**
 * Black or white, whichever reads better on `ground`: the words or glyph of a
 * fill a theme sets without theirs. iOS and Android choose the same.
 */
export function inkReadable(ground: string): "#000000" | "#ffffff" {
    const under = luminance(channels(ground));
    return contrast(1, under) >= contrast(0, under) ? "#ffffff" : "#000000";
}

/**
 * `color`, moved towards `ink` a tenth at a time until it stands out from
 * `ground` by WCAG's `least` ratio: a fixed hue on a bubble a theme recoloured.
 * iOS and Android do the same, so a name is one colour everywhere.
 */
export function colorLegible(color: string, ground: string, ink: string, least: number): string {
    const [from, to, under] = [channels(color), channels(ink), luminance(channels(ground))];
    for (let tenth = 0; tenth < 10; tenth += 1) {
        const mixed = from.map((channel, index) =>
            Math.round(channel + ((to[index]! - channel) * tenth) / 10),
        );
        if (contrast(luminance(mixed), under) >= least)
            return `#${mixed.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
    }
    return ink;
}
