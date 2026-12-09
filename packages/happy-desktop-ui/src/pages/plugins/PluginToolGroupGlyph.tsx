import { VectorGlyphIcon, vectorGlyphOf } from "../../vectorIcons/VectorIcon";

/** The tile hues the groups of one plugin take in turn, so neighbours differ. */
const TONES = ["green", "orange", "blue", "indigo", "purple", "red", "teal"] as const;

/**
 * A tool group's Ionicons glyph on a soft tile of one hue. The hue only tells
 * neighbouring groups apart; it means nothing about the group.
 */
export function PluginToolGroupGlyph(props: { readonly icon: string; readonly index: number }) {
    const glyph =
        vectorGlyphOf("ionicons", props.icon) ?? vectorGlyphOf("ionicons", "construct-outline")!;
    return (
        <span
            aria-hidden="true"
            className="happy-plugin-group-glyph"
            data-happy-desktop-ui="happy-plugin-group-glyph"
            data-tone={TONES[props.index % TONES.length]}
        >
            <VectorGlyphIcon glyph={glyph} size={18} />
        </span>
    );
}
