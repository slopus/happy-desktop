import { useState } from "react";
import { EntityIconPicker, type EntityIconPickerTile } from "../../src/EntityIconPicker";
import { Menu, type MenuItem } from "../../src/Menu";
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

/* A bot's row menu and a channel's: one item opens this picker for the name
   and the icon, in place of Rename, Change and Remove. */
const botMenu: MenuItem[] = [
    { kind: "item", id: "link", label: "Copy link to bot", icon: "link" },
    { kind: "separator" },
    { kind: "item", id: "edit", label: "Edit", icon: "edit" },
    { kind: "item", id: "settings", label: "Bot settings…", icon: "settings" },
    { kind: "separator" },
    { kind: "item", id: "mute", label: "Mute bot", icon: "bell-off" },
    { kind: "item", id: "hide", label: "Hide from sidebar", icon: "eye-off" },
];

const channelMenu: MenuItem[] = [
    { kind: "item", id: "settings", label: "Channel settings…", icon: "settings" },
    { kind: "item", id: "members", label: "Members", icon: "users" },
    { kind: "item", id: "members-add", label: "Add people", icon: "plus" },
    { kind: "item", id: "edit", label: "Edit", icon: "edit" },
    { kind: "separator" },
    { kind: "item", id: "unread", label: "Mark as unread" },
];

function Live() {
    const [color, setColor] = useState("#1a73e8");
    const [chosen, setChosen] = useState<string | undefined>("rocket");
    const tiles = tilesOf(color);
    return (
        <EntityIconPicker
            catalog="ready"
            chosen={chosen}
            icons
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
            summary="The name and picture of a task, a Happy Space, a channel or a bot, edited in place from its row's or tab's one Edit item. Its name sits at the top with its picture beside it and is renamed on Enter or as the picker closes. Under it a row of colours chooses the one colour the server draws every icon in, its second tone the same colour lighter, and under that the server's icons are drawn in it. Upload image, for a picture of its own, leads the bottom line; Remove icon trails it while one is worn. The grid keeps its rows' room while it is read, so nothing under it moves. Where the server keeps no built-in icons for the kind, the colours and the grid are left out."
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
                        icons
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
                        icons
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
                        icons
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
                <Specimen
                    detail="a kind whose server keeps no built-in icons for it · name, Upload image and Remove only"
                    label="Pictures only"
                    number="EIP-05"
                    stage="app"
                >
                    <EntityIconPicker
                        catalog="loading"
                        currentUrl={new URL("../assets/repo-photo-fox.webp", import.meta.url).href}
                        icons={false}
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
                        title="Release Bot"
                    />
                </Specimen>
                <Specimen
                    detail="a bot's row menu · one item opens the picker"
                    label="Bot menu"
                    number="EIP-06"
                    stage="app"
                >
                    <div data-shot="bot-menu" style={{ display: "flex" }}>
                        <Menu items={botMenu} width={232} />
                    </div>
                </Specimen>
                <Specimen
                    detail="a channel's row and tab menu · one item opens the picker"
                    label="Channel menu"
                    number="EIP-07"
                    stage="app"
                >
                    <div data-shot="channel-menu" style={{ display: "flex" }}>
                        <Menu items={channelMenu} width={232} />
                    </div>
                </Specimen>
                <Specimen
                    detail="a bot, as a task is: its name, the colours and the grid, Upload image and Remove icon"
                    label="Bot"
                    number="EIP-08"
                    stage="app"
                >
                    <div data-shot="bot-picker">
                        <EntityIconPicker
                            catalog="ready"
                            chosen="robot"
                            currentIconColor="#1a73e8"
                            currentUrl={
                                tilesOf("#1a73e8").find((tile) => tile.name === "robot")?.url
                            }
                            icons
                            onClose={() => {}}
                            onIconChoose={() => {}}
                            onColorChoose={() => {}}
                            onRemove={() => {}}
                            onTitleCommit={() => {}}
                            onUpload={() => {}}
                            color="#1a73e8"
                            colors={COLORS}
                            removable
                            tiles={tilesOf("#1a73e8")}
                            title="Release Bot"
                        />
                    </div>
                </Specimen>
            </div>
        </ComponentPage>
    );
}
