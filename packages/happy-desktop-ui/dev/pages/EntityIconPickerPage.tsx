import { useState } from "react";
import { EntityEditButton, EntityEditContext, EntityEditMenu } from "../../src/EntityEdit";
import {
    EntityIconPicker,
    type EntityIconPickerEmoji,
    type EntityIconPickerProps,
    type EntityIconPickerTab,
    type EntityIconPickerTile,
} from "../../src/EntityIconPicker";
import { Menu, type MenuItem } from "../../src/Menu";
import { ENTITY_EMOJI_FIXTURE } from "../entityEmojiFixture";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-422";

/** The server's colours and their dark tones, as `GET /v0/entity-icons` answers them. */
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
const DARK_COLORS: readonly string[] = [
    "#9aa0a6",
    "#f28b82",
    "#fcad70",
    "#fdd663",
    "#81c995",
    "#78d9ec",
    "#8ab4f8",
    "#c58af9",
    "#ff8bcb",
];

const NAMES =
    "rocket star heart bolt flame house briefcase folder book bulb chat mail bell megaphone phone code terminal bug gear wrench chart target trophy flag calendar people person robot brain eye lock key shield globe pin cloud database server laptop smartphone camera music palette coffee bag coin card box plant sparkles".split(
        " ",
    );
const ART =
    "rocket star heart bolt flame house briefcase folder book bulb chat mail bell megaphone phone code terminal bug gear wrench chart target trophy flag calendar".split(
        " ",
    );

/**
 * The Blueprint's stand-in for the server's icon routes (`vite.config.ts`):
 * `theme=dark` answers with the dark tone where one is on disk.
 */
const served = (path: string): string => `/__entity-icons/${path}`;

/**
 * The server draws each tile in the colour being picked; the blueprint has
 * two of its renderings on disk, blue and orange, and shows the nearer one.
 */
function tilesOf(color: string): EntityIconPickerTile[] {
    const set =
        color === "#e8710a" || color === "#d93025" || color === "#f9ab00" ? "orange" : "blue";
    return NAMES.map((name) => {
        const url = served(`entity-icons/${set}/${name}.png`);
        return { name, url, darkUrl: `${url}?theme=dark` };
    });
}

const ART_TILES: readonly EntityIconPickerTile[] = ART.map((name) => ({
    name,
    url: served(`entity-icons/art/${name}.png`),
}));

const EMOJI: readonly EntityIconPickerEmoji[] = ENTITY_EMOJI_FIXTURE;

const TABS: readonly EntityIconPickerTab[] = ["art", "icons", "emoji"];

/** The full-colour icons as a server that gives sections would group them. */
const ART_SECTIONS: Readonly<Record<string, string>> = {
    rocket: "Work",
    briefcase: "Work",
    folder: "Work",
    book: "Work",
    target: "Work",
    trophy: "Work",
    flag: "Work",
    calendar: "Work",
    chart: "Work",
    chat: "People",
    mail: "People",
    bell: "People",
    megaphone: "People",
    phone: "People",
    heart: "People",
    code: "Engineering",
    terminal: "Engineering",
    bug: "Engineering",
    gear: "Engineering",
    wrench: "Engineering",
    bulb: "Ideas",
    star: "Ideas",
    bolt: "Ideas",
    flame: "Ideas",
    house: "Ideas",
};
const ORDER = ["Work", "People", "Engineering", "Ideas"];
const ART_SECTIONED: readonly EntityIconPickerTile[] = ART_TILES.map((tile) => ({
    ...tile,
    section: ART_SECTIONS[tile.name] ?? "Ideas",
})).sort((a, b) => ORDER.indexOf(a.section) - ORDER.indexOf(b.section));
const noop = () => {};

/** What every specimen shares; each says only what it is about. */
const base = {
    art: ART_TILES,
    colors: COLORS,
    darkColors: DARK_COLORS,
    emoji: EMOJI,
    onArtChoose: noop,
    onClose: noop,
    onColorChoose: noop,
    onEmojiChoose: noop,
    onIconChoose: noop,
    onRemove: noop,
    onTabChoose: noop,
    onTitleCommit: noop,
    onUpload: noop,
    tabs: TABS,
} satisfies Partial<EntityIconPickerProps>;
const { onTitleCommit: _rename, ...readOnly } = base;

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
    const [tab, setTab] = useState<EntityIconPickerTab>("art");
    const [color, setColor] = useState("#1a73e8");
    const [chosen, setChosen] = useState<EntityIconPickerProps["chosen"]>({
        kind: "icon",
        name: "rocket",
    });
    const tiles = tilesOf(color);
    const dark = DARK_COLORS[COLORS.indexOf(color)];
    const current =
        chosen?.kind === "icon"
            ? {
                  face: {
                      imageUrl: tiles.find((tile) => tile.name === chosen.name)?.url ?? "",
                      imageTile: { color, ...(dark ? { darkColor: dark } : {}) },
                  },
              }
            : chosen?.kind === "art"
              ? {
                    face: {
                        imageUrl: ART_TILES.find((tile) => tile.name === chosen.name)?.url ?? "",
                        imageTile: "neutral" as const,
                    },
                }
              : chosen?.kind === "emoji"
                ? { face: { imageTile: { emoji: chosen.emoji } } }
                : { face: { initials: "", placeholderSeed: "launch-checklist" } };
    return (
        <EntityIconPicker
            {...base}
            {...current}
            catalog="ready"
            {...(chosen ? { chosen } : {})}
            color={color}
            onArtChoose={(name) => setChosen({ kind: "art", name })}
            onColorChoose={setColor}
            onEmojiChoose={(emoji) => setChosen({ kind: "emoji", emoji })}
            onIconChoose={(name) => setChosen({ kind: "icon", name })}
            onRemove={() => setChosen(undefined)}
            onTabChoose={setTab}
            removable={chosen !== undefined}
            tab={tab}
            tiles={tiles}
            title="Launch checklist"
        />
    );
}

export function EntityIconPickerPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="The name and picture of a task, a Happy Space, a channel or a bot, edited in place from its row's or tab's one Edit item. Its name sits at the top with its picture beside it and is renamed on Enter or as the picker closes. Its picture is exactly what its row draws now: its icon or picture, else its placeholder, its owner's face or its mark. Under it a tab for each kind of icon the server keeps: Icons, full-colour icons, under their sections' names once the server gives them; Minimal, the tinted set under a row of colours, each icon in the one colour chosen with its second tone lighter; and Emoji, searched by name and listed by category, drawing only the lines in view. In a dark appearance the colours and the tinted icons are drawn in their dark tones. It opens on the tab of what is worn, else on Icons. The tabs keep one height, so nothing under them moves. Upload image, for a picture of its own, leads the bottom line; Remove icon trails it while one is worn. Where the server keeps no icons for the kind, the tabs are left out."
            title="Entity icon picker"
        >
            <div className="specimen-grid">
                <Specimen
                    detail="310px card · 12px padding · tabs · 8 × 32px tiles, 4px gaps · 20px swatches · interactive"
                    label="Live"
                    number="EIP-01"
                    stage="app"
                >
                    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                        <DimensionRule label="width 310" />
                        <Live />
                    </div>
                </Specimen>
                <Specimen
                    detail="the tinted set under the colours · rocket in blue worn"
                    label="Minimal"
                    number="EIP-02"
                    stage="app"
                >
                    <div data-shot="tab-icons">
                        <EntityIconPicker
                            {...base}
                            catalog="ready"
                            chosen={{ kind: "icon", name: "rocket" }}
                            color="#1a73e8"
                            face={{
                                imageTile: { color: "#1a73e8", darkColor: "#8ab4f8" },
                                imageUrl: served("entity-icons/blue/rocket.png"),
                            }}
                            removable
                            tab="icons"
                            tiles={tilesOf("#1a73e8")}
                            title="Launch checklist"
                        />
                    </div>
                </Specimen>
                <Specimen
                    detail="full-colour icons on the neutral chip · one unnamed section until the server gives sections"
                    label="Icons"
                    number="EIP-03"
                    stage="app"
                >
                    <div data-shot="tab-art">
                        <EntityIconPicker
                            {...base}
                            catalog="ready"
                            chosen={{ kind: "art", name: "bulb" }}
                            color="#1a73e8"
                            face={{
                                imageTile: "neutral",
                                imageUrl: served("entity-icons/art/bulb.png"),
                            }}
                            removable
                            tab="art"
                            tiles={tilesOf("#1a73e8")}
                            title="Ideas"
                        />
                    </div>
                </Specimen>
                <Specimen
                    detail="full-colour icons under the sections a server's catalog gives"
                    label="Icons, in sections"
                    number="EIP-10"
                    stage="app"
                >
                    <div data-shot="tab-art-sections">
                        <EntityIconPicker
                            {...base}
                            art={ART_SECTIONED}
                            catalog="ready"
                            color="#1a73e8"
                            face={{ initials: "", placeholderSeed: "roadmap" }}
                            removable={false}
                            tab="art"
                            tiles={tilesOf("#1a73e8")}
                            title="Roadmap"
                        />
                    </div>
                </Specimen>
                <Specimen
                    detail="nothing of its own yet · the preview is what its row draws, here its placeholder · opens on Icons"
                    label="No icon yet"
                    number="EIP-11"
                    stage="app"
                >
                    <div data-shot="empty">
                        <EntityIconPicker
                            {...base}
                            catalog="ready"
                            color="#1a73e8"
                            face={{ initials: "", placeholderSeed: "fix-login-redirect" }}
                            removable={false}
                            tab="art"
                            tiles={tilesOf("#1a73e8")}
                            title="Fix login redirect"
                        />
                    </div>
                </Specimen>
                <Specimen
                    detail="search · sections by category · only the lines in view are drawn"
                    label="Emoji"
                    number="EIP-04"
                    stage="app"
                >
                    <div data-shot="tab-emoji">
                        <EntityIconPicker
                            {...base}
                            catalog="ready"
                            chosen={{ kind: "emoji", emoji: "😀" }}
                            color="#1a73e8"
                            face={{ imageTile: { emoji: "😀" } }}
                            removable
                            tab="emoji"
                            tiles={tilesOf("#1a73e8")}
                            title="random"
                        />
                    </div>
                </Specimen>
                <Specimen
                    detail="the catalog being read · the tabs keep their room"
                    label="Loading"
                    number="EIP-05"
                    stage="app"
                >
                    <EntityIconPicker
                        {...base}
                        catalog="loading"
                        color=""
                        colors={[]}
                        removable
                        tab="icons"
                        tiles={[]}
                        title="Fix login redirect"
                    />
                </Specimen>
                <Specimen
                    detail="the read failed · a name that cannot be changed here"
                    label="Failed, read-only name"
                    number="EIP-06"
                    stage="app"
                >
                    <EntityIconPicker
                        {...readOnly}
                        catalog="failed"
                        color=""
                        colors={[]}
                        removable={false}
                        tab="icons"
                        tiles={[]}
                        title="Team dashboard"
                    />
                </Specimen>
                <Specimen
                    detail="a server that keeps no icons for the kind · name, Upload image and Remove only"
                    label="Pictures only"
                    number="EIP-07"
                    stage="app"
                >
                    <EntityIconPicker
                        {...base}
                        catalog="loading"
                        color=""
                        face={{
                            imageUrl: new URL("../assets/repo-photo-fox.webp", import.meta.url)
                                .href,
                        }}
                        removable
                        tab="icons"
                        tabs={[]}
                        tiles={[]}
                        title="Release Bot"
                    />
                </Specimen>
                <Specimen
                    detail="opened from a settings dialog, which has the name itself"
                    label="Icon alone"
                    number="EIP-07b"
                    stage="app"
                >
                    <EntityIconPicker
                        {...readOnly}
                        catalog="ready"
                        chosen={{ kind: "icon", name: "rocket" }}
                        color="#1a73e8"
                        iconAlone
                        removable
                        tab="icons"
                        tiles={tilesOf("#1a73e8")}
                        title="Fix login redirect"
                    />
                </Specimen>
                <Specimen
                    detail="a bot's row menu · one item opens the picker"
                    label="Bot menu"
                    number="EIP-08"
                    stage="app"
                >
                    <div data-shot="bot-menu" style={{ display: "flex" }}>
                        <Menu items={botMenu} width={232} />
                    </div>
                </Specimen>
                <Specimen
                    detail="a channel's row and tab menu · one item opens the picker"
                    label="Channel menu"
                    number="EIP-09"
                    stage="app"
                >
                    <div data-shot="channel-menu" style={{ display: "flex" }}>
                        <Menu items={channelMenu} width={232} />
                    </div>
                </Specimen>
                <Specimen
                    detail="Small ghost control in a header · greyed out, never hidden, for who may not change it · small control with its name in a dialog"
                    label="Edit on an open screen"
                    number="EIP-10"
                    stage="app"
                >
                    <div
                        data-shot="edit-buttons"
                        style={{ alignItems: "center", display: "flex", gap: "12px" }}
                    >
                        {[false, true].map((disabled) => (
                            <EntityEditContext
                                key={String(disabled)}
                                value={() => ({ disabled, open: () => undefined })}
                            >
                                <EntityEditButton subject={{ kind: "bot", id: "bot-1" }} />
                                <EntityEditButton subject={{ kind: "bot", id: "bot-1" }} text />
                            </EntityEditContext>
                        ))}
                    </div>
                </Specimen>
                <Specimen
                    detail="a list row's context menu · right-click the row"
                    label="Edit on a list row"
                    number="EIP-11"
                    stage="app"
                >
                    <EntityEditContext value={() => ({ disabled: false, open: () => undefined })}>
                        <EntityEditMenu subject={{ kind: "vault", id: "vault-1" }}>
                            {(onContextMenu) => <div onContextMenu={onContextMenu}>Files</div>}
                        </EntityEditMenu>
                    </EntityEditContext>
                </Specimen>
            </div>
        </ComponentPage>
    );
}
