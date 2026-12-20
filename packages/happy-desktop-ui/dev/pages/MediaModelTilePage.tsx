import { MediaModelTile } from "../../src/MediaModelTile";
import { MEDIA_MODEL_TILE_HEIGHT, MEDIA_MODEL_TILE_MAX_WIDTH } from "../../src/mediaLayout";
import { ComponentPage, DimensionRule, Specimen } from "../kit";
import { emptyModelUrl, pyramidUrl } from "./modelFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-416";

const noop = () => undefined;
const tile = {
    width: "100%",
    maxWidth: `${String(MEDIA_MODEL_TILE_MAX_WIDTH)}px`,
    height: `${String(MEDIA_MODEL_TILE_HEIGHT)}px`,
} as const;

export function MediaModelTilePage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="A 3D model drawn where a tool presented it, still and framed, in a box reserved before it is read. It draws only near the window and gives its GPU memory back when scrolled away; a click opens the full viewer. A model that cannot be read keeps the box and states the file's facts."
            title="MediaModelTile"
        >
            <Specimen
                detail="Framed to fit · the file's name along its foot · click opens the viewer"
                label="Drawn"
                number="01"
                stage="surface"
            >
                <div style={{ display: "flex", flexDirection: "column", gap: 12, width: 560 }}>
                    <MediaModelTile
                        data-testid="media-model-tile-ready"
                        detail="3D model · 12 KB"
                        format="stl"
                        name="pyramid.stl"
                        onOpen={noop}
                        style={tile}
                        url={pyramidUrl}
                    />
                    <DimensionRule
                        label={`${String(MEDIA_MODEL_TILE_HEIGHT)} px high · at most ${String(MEDIA_MODEL_TILE_MAX_WIDTH)} px wide`}
                    />
                </div>
            </Specimen>
            <Specimen
                detail="The bytes hold no model: the same box, stating the file as its card would"
                label="Cannot be read"
                number="02"
                stage="surface"
            >
                <div style={{ width: 560 }}>
                    <MediaModelTile
                        data-testid="media-model-tile-failed"
                        detail="3D model · 0 B"
                        format="stl"
                        name="broken.stl"
                        onOpen={noop}
                        style={tile}
                        url={emptyModelUrl}
                    />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
