import { useState } from "react";
import { EntityIconPicker, type EntityIconPickerTile } from "../../src/EntityIconPicker";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-422";

/** The server's colours, as `GET /v0/entity-icons` answers them. */
const COLORS: readonly string[] = [
    "#5f6368",
    "#d93025",
    "#e8710a",
    "#f9ab00",
    "#188038",
    "#12858a",
    "#1a73e8",
    "#9334e6",
    "#d01884",
];

const NAMES =
    "rocket star heart bolt flame house briefcase folder book bulb chat mail bell megaphone phone code terminal bug gear wrench chart target trophy flag calendar people person robot brain eye lock key shield globe pin cloud database server laptop smartphone camera music palette coffee bag coin card box plant sparkles".split(
        " ",
    );

/**
 * The server draws each tile in the colour being picked; the blueprint has
 * two of its renderings on disk, blue and orange, and shows the nearer one.
 */
function tilesOf(color: string): EntityIconPickerTile[] {
    const set =
        color === "#e8710a" || color === "#d93025" || color === "#f9ab00" ? "orange" : "blue";
    return NAMES.map((name) => ({
        name,
        url: new URL(`../assets/entity-icons/${set}/${name}.png`, import.meta.url).href,
    }));
}

function Live() {
    const [color, setColor] = useState("#1a73e8");
    const [chosen, setChosen] = useState<string | undefined>("rocket");
    const tiles = tilesOf(color);
    return (
        <EntityIconPicker
            catalog="ready"
            chosen={chosen}
            currentUrl={chosen ? tiles.find((tile) => tile.name === chosen)?.url : undefined}
            currentIconColor={chosen ? color : undefined}
            onClose={() => {}}
            onColorChoose={setColor}
            onIconChoose={setChosen}
            onRemove={() => setChosen(undefined)}
            onTitleCommit={() => {}}
            onUpload={() => {}}
            color={color}
            colors={COLORS}
            removable={chosen !== undefined}
            tiles={tiles}
            title="Launch checklist"
        />
    );
}

export function EntityIconPickerPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="The picture of a task, a Happy Space or a channel, picked in place from its row's menu. Its name sits at the top with its picture beside it and is renamed on Enter or as the picker closes. Under it a row of colours chooses the one colour the server draws every icon in, its second tone the same colour lighter, and under that the server's icons are drawn in it. Upload image, for a picture of its own, leads the bottom line; Remove icon trails it while one is worn. The grid keeps its rows' room while it is read, so nothing under it moves."
            title="Entity icon picker"
        >
            <div className="specimen-grid">
                <Specimen
                    detail="310px card · 12px padding · 8 × 32px tiles, 4px gaps · 20px swatches · one colour row · interactive"
                    label="Icon set"
                    number="EIP-01"
                    stage="app"
                >
                    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                        <DimensionRule label="width 310" />
                        <Live />
                    </div>
                </Specimen>
                <Specimen
                    detail="nothing worn · first colour preselected · no Remove"
                    label="No icon yet"
                    number="EIP-02"
                    stage="app"
                >
                    <EntityIconPicker
                        catalog="ready"
                        onClose={() => {}}
                        onIconChoose={() => {}}
                        onColorChoose={() => {}}
                        onRemove={() => {}}
                        onTitleCommit={() => {}}
                        onUpload={() => {}}
                        color="#e8710a"
                        colors={COLORS}
                        removable={false}
                        tiles={tilesOf("#e8710a")}
                        title="design-reviews"
                    />
                </Specimen>
                <Specimen
                    detail="icons being read · the grid keeps seven rows"
                    label="Loading"
                    number="EIP-03"
                    stage="app"
                >
                    <EntityIconPicker
                        catalog="loading"
                        onClose={() => {}}
                        onIconChoose={() => {}}
                        onColorChoose={() => {}}
                        onRemove={() => {}}
                        onTitleCommit={() => {}}
                        onUpload={() => {}}
                        color=""
                        colors={[]}
                        removable
                        tiles={[]}
                        title="Fix login redirect"
                    />
                </Specimen>
                <Specimen
                    detail="the read failed · a name that cannot be changed here"
                    label="Failed, read-only name"
                    number="EIP-04"
                    stage="app"
                >
                    <EntityIconPicker
                        catalog="failed"
                        onClose={() => {}}
                        onIconChoose={() => {}}
                        onColorChoose={() => {}}
                        onRemove={() => {}}
                        onUpload={() => {}}
                        color=""
                        colors={[]}
                        removable={false}
                        tiles={[]}
                        title="Team dashboard"
                    />
                </Specimen>
            </div>
        </ComponentPage>
    );
}
