import { type CSSProperties } from "react";
import { partitionComponentProps } from "../componentProps";
import { evenDevicePixels } from "../devicePixelRatio";
import { ioniconsGlyphs, type IoniconName } from "./ioniconsGlyphs";
import { octiconsGlyphs, type OcticonName } from "./octiconsGlyphs";

export type { IoniconName } from "./ioniconsGlyphs";
export type { OcticonName } from "./octiconsGlyphs";

/*
 * Font-based vector icons ported verbatim from Happy's `@expo/vector-icons`
 * usage: Ionicons and Octicons. Each set is a font whose Private Use Area
 * codepoints are addressed by the generated name -> codepoint glyphmaps, so a
 * name renders the exact same glyph here that it renders in Happy. The glyph is
 * emitted as a single PUA character inside a span pinned to the icon font; the
 * box never distorts inside a flex row and the color follows `currentColor`.
 */

type VectorIconBaseProps = {
    size?: number;
    color?: string;
    className?: string;
    style?: CSSProperties;
    "aria-label"?: string;
    "data-testid"?: string;
};

export type IoniconProps = VectorIconBaseProps & { name: IoniconName };
export type OcticonProps = VectorIconBaseProps & { name: OcticonName };

const FORWARDED = ["aria-label", "className", "color", "data-testid", "size", "style"] as const;

function renderVectorIcon(
    set: "ionicons" | "octicons",
    glyph: number,
    name: string,
    props: VectorIconBaseProps,
) {
    const [local] = partitionComponentProps(props, FORWARDED);
    const size = evenDevicePixels(local.size ?? 16);
    return (
        <span
            aria-hidden={local["aria-label"] ? undefined : "true"}
            aria-label={local["aria-label"]}
            className={["happy-vector-icon", local.className].filter(Boolean).join(" ")}
            data-glyph={name}
            data-happy-desktop-ui="vector-icon"
            data-set={set}
            data-testid={local["data-testid"]}
            role={local["aria-label"] ? "img" : undefined}
            style={{
                fontSize: size,
                lineHeight: 1,
                width: size,
                height: size,
                ...local.style,
                ...(local.color === undefined ? null : { color: local.color }),
            }}
        >
            {String.fromCodePoint(glyph)}
        </span>
    );
}

/** Ionicons glyph, addressed by Happy's Ionicons name. */
export function Ionicon(props: IoniconProps) {
    return renderVectorIcon("ionicons", ioniconsGlyphs[props.name], props.name, props);
}

/** Octicons glyph, addressed by Happy's Octicons name. */
export function Octicon(props: OcticonProps) {
    return renderVectorIcon("octicons", octiconsGlyphs[props.name], props.name, props);
}

export const ioniconNames = Object.keys(ioniconsGlyphs) as IoniconName[];
export const octiconNames = Object.keys(octiconsGlyphs) as OcticonName[];

/**
 * One glyph from either family, for a mark the reader picked by name, such as
 * a pin group's. Resolved from a name with `vectorGlyphOf`, so an unknown name
 * never reaches the font.
 */
export type VectorGlyph =
    | { readonly set: "ionicons"; readonly name: IoniconName }
    | { readonly set: "octicons"; readonly name: OcticonName };

/** The glyph a family and name address, or undefined when the family draws no such glyph. */
export function vectorGlyphOf(set: "ionicons" | "octicons", name: string): VectorGlyph | undefined {
    if (set === "ionicons")
        return Object.hasOwn(ioniconsGlyphs, name) ? { set, name: name as IoniconName } : undefined;
    return Object.hasOwn(octiconsGlyphs, name) ? { set, name: name as OcticonName } : undefined;
}

export type VectorGlyphIconProps = VectorIconBaseProps & { glyph: VectorGlyph };

/** A `VectorGlyph`, drawn by its own family. */
export function VectorGlyphIcon(props: VectorGlyphIconProps) {
    const { glyph, ...rest } = props;
    return glyph.set === "ionicons" ? (
        <Ionicon {...rest} name={glyph.name} />
    ) : (
        <Octicon {...rest} name={glyph.name} />
    );
}
