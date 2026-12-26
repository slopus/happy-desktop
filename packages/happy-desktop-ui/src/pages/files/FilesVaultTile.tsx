import { Icon } from "../../Icon";
import { thumbhashDataUrl } from "../../thumbhashDataUrl";
import type { HappyAgentSurfacePicture } from "../surfaces/surfacePresentation";

/**
 * A vault's mark: its own picture, with its ThumbHash standing in until the
 * picture loads, or the vault glyph on the blue of a vault's folders.
 */
export function FilesVaultTile(props: {
    image?: HappyAgentSurfacePicture;
    /** `header` is the small one beside a name in the window's header band. */
    size?: "row" | "header";
}) {
    const placeholder = props.image ? thumbhashDataUrl(props.image.thumbhash) : undefined;
    return (
        <span
            aria-hidden="true"
            className="happy-files__tile"
            data-image={props.image ? "" : undefined}
            data-size={props.size}
            style={placeholder ? { backgroundImage: `url("${placeholder}")` } : undefined}
        >
            {props.image ? (
                <img
                    alt=""
                    className="happy-files__tile-image"
                    draggable={false}
                    key={props.image.url}
                    onError={(event) => {
                        // The placeholder stays rather than a broken-image glyph.
                        event.currentTarget.hidden = true;
                    }}
                    src={props.image.url}
                />
            ) : (
                <Icon name="vault" size={props.size === "header" ? 14 : 18} />
            )}
        </span>
    );
}
