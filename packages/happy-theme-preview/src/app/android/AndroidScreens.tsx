import type { CSSProperties, ReactNode } from "react";
import gruvbox from "../../../references/themes/gruvbox-dark.json";
import { themeBuiltIn } from "../../core/palette";
import type { ThemeMap } from "../../core/themeMap";
import type { Theme } from "../../core/themeValidate";
import { ChannelThread } from "../ChannelThread";
import { androidFixed, androidPalette } from "./androidPalette";
import avatar011 from "./avatars/avatar-placeholder-011.webp";
import avatar048 from "./avatars/avatar-placeholder-048.webp";
import avatar057 from "./avatars/avatar-placeholder-057.webp";
import avatar064 from "./avatars/avatar-placeholder-064.webp";
import avatar099 from "./avatars/avatar-placeholder-099.webp";
import avatar168 from "./avatars/avatar-placeholder-168.webp";
import avatar176 from "./avatars/avatar-placeholder-176.webp";
import avatar200 from "./avatars/avatar-placeholder-200.webp";

/**
 * The Android app's home, a conversation and Appearance, drawn at the
 * reference device's size (411 × 891 dp; `references/android/`) from the
 * app's own numbers: every position, size and type style below is the one
 * the composables state (happy-android `ui/connection/AgentHomeList.kt`,
 * `components/HomeCard.kt`, `components/TopBar.kt`,
 * `conversation/ConversationComposer.kt`, `chat/MarkdownView.kt`,
 * `chat/PeerBubble.kt`, `components/ItemGroup.kt`, `components/Item.kt`,
 * `components/Switch.kt`), with the fixture `ThemePreviewShots.kt` renders.
 * One unit is one dp. Colours come from the theme through the app's map.
 */
export type AndroidScreen = "home" | "conversation" | "channel" | "appearance";
export const ANDROID_SCREENS: readonly AndroidScreen[] = [
    "home",
    "conversation",
    "channel",
    "appearance",
];

export function AndroidScreenView(props: {
    screen: AndroidScreen;
    theme: Theme;
    choice: string;
    map: ThemeMap;
}) {
    const palette = androidPalette(props.theme, props.map);
    const fixed = androidFixed(props.theme, props.map);
    const style: Record<string, string> = { colorScheme: props.theme.base };
    for (const [name, color] of Object.entries({ ...palette, ...fixed }))
        style[`--a-${name}`] = color;
    return (
        <div className="a-screen" data-android-screen={props.screen} style={style as CSSProperties}>
            {props.screen === "home" ? <Home /> : null}
            {props.screen === "conversation" ? <Conversation /> : null}
            {props.screen === "channel" ? <Channel theme={props.theme} /> : null}
            {props.screen === "appearance" ? (
                <Appearance theme={props.theme} choice={props.choice} map={props.map} />
            ) : null}
        </div>
    );
}

/** Ionicons glyphs, by the codepoints the app draws (`ui/components/Ionicon.kt`). */
const ION = {
    arrowBack: 0xf127,
    checkmark: 0xf21d,
    copyOutline: 0xf290,
    createOutline: 0xf293,
    documentOutline: 0xf2b1,
    documentTextOutline: 0xf2b4,
    add: 0xf103,
    folderOutline: 0xf329,
    layersOutline: 0xf3b0,
    searchOutline: 0xf563,
    settingsOutline: 0xf56c,
} as const;

const ION_NAME: ReadonlyMap<number, string> = new Map(
    Object.entries(ION).map(([name, code]) => [code, name]),
);

/** `GlyphIcon`: the glyph at [size] sp on a [size] line, centred in a [size] dp box. */
function Glyph(props: { code: number; size: number; x: number; y: number; color: string }) {
    return (
        <span
            className="a-glyph"
            data-audit-label={ION_NAME.get(props.code)}
            style={{
                left: props.x,
                top: props.y,
                width: props.size,
                height: props.size,
                fontSize: props.size,
                lineHeight: `${props.size}px`,
                color: props.color,
            }}
        >
            {String.fromCodePoint(props.code)}
        </span>
    );
}

/** Material Symbols, as `ui/components/MaterialSymbols.kt` draws them: 24 viewport, filled. */
const SYMBOL = {
    add: "M19,13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z",
    arrowBack: "M20,11H7.83l5.59,-5.59L12,4l-8,8 8,8 1.41,-1.41L7.83,13H20v-2z",
    arrowUpward: "M4,12l1.41,1.41L11,7.83V20h2V7.83l5.58,5.59L20,12l-8,-8 -8,8z",
} as const;

function MaterialSymbol(props: {
    path: string;
    size: number;
    x: number;
    y: number;
    color: string;
}) {
    return (
        <svg
            className="a-abs"
            data-audit-label={Object.entries(SYMBOL).find(([, path]) => path === props.path)?.[0]}
            height={props.size}
            style={{ left: props.x, top: props.y }}
            viewBox="0 0 24 24"
            width={props.size}
        >
            <path d={props.path} fill={props.color} />
        </svg>
    );
}

/**
 * Device pixels Chromium sets a style's glyphs higher in the same line box
 * than Compose does (`RnLineHeightStyle`: centred in the line, trim none),
 * measured against the references. Chromium rounds the font's ascent and
 * descent where Android floors and ceils them, so it depends on the size and
 * the line; the words are moved down by it.
 */
const LIFT: Record<string, number> = {
    "22/28/400": 4,
    "18/24/500": 3,
    "17/22/400": 2,
    "16/24/400": 1,
    "16/25/400": 0,
    "15/20/500": 0,
    "14/20/400": 2,
    "14/20/500": 2,
    "12/16/400": 0,
    "11/14/400": 2,
    "mono 14/20/400": 2,
    "mono 13/20/400": 4,
    "mono 12/20/400": 0,
    [`mono 12/${49 / 3}/400`]: 3,
};

/** A line of text: [size] sp on a [line] sp line, its box's top at [y]. */
function Words(props: {
    x: number;
    y: number;
    size: number;
    line: number;
    color: string;
    weight?: 400 | 500;
    tracking?: number;
    mono?: boolean;
    width?: number;
    tabular?: boolean;
    children: ReactNode;
}) {
    const lift =
        LIFT[`${props.mono ? "mono " : ""}${props.size}/${props.line}/${props.weight ?? 400}`] ?? 0;
    return (
        <span
            className={props.mono ? "a-words a-words--mono" : "a-words"}
            style={{
                // A transform, not left and top: Chromium puts a line box's text on whole CSS
                // pixels, a transform places it on the device's thirds of one.
                transform: `translate(${props.x}px, ${props.y + lift / 3}px)`,
                fontSize: props.size,
                lineHeight: `${props.line}px`,
                color: props.color,
                fontWeight: props.weight ?? 400,
                letterSpacing: props.tracking ?? 0,
                width: props.width,
                whiteSpace: props.mono ? "pre" : props.width === undefined ? "nowrap" : "normal",
                fontVariantNumeric: props.tabular ? "tabular-nums" : undefined,
            }}
        >
            {props.children}
        </span>
    );
}

/** What the contrast audit measures a box as, where the DOM cannot say (`contrastCollect.ts`). */
type Audit = {
    readonly kind: "icon" | "control" | "panel" | "indicator" | "skip";
    readonly label?: string;
};

function Box(props: {
    x: number;
    y: number;
    w: number;
    h: number;
    style?: CSSProperties;
    audit?: Audit;
}) {
    return (
        <div
            className="a-abs"
            data-audit={props.audit?.kind}
            data-audit-label={props.audit?.label}
            style={{ left: props.x, top: props.y, width: props.w, height: props.h, ...props.style }}
        />
    );
}

// ── Home ────────────────────────────────────────────────────────────────

/** Each bot's and task's placeholder, picked by its ID (`AvatarPlaceholder.index`). */
const HOME_ROWS = [
    { title: "Chief of Staff", picture: avatar168 },
    { title: "Release bot", picture: avatar057 },
    { title: "Theme preview harness", picture: avatar099 },
    { title: "Fix login redirect", picture: avatar011 },
    { title: "Weekly notes", picture: avatar200, unread: true },
    { title: "Design review", picture: avatar176 },
    { title: "Quarterly planning", picture: avatar048 },
] as const;

/** `AgentHomeSpec`/`HomeCardSpec`: 48 rows, cards 16 in and 26 round, marks 30 at 16, titles 17/22 from 58 + 16. */
const ROW = 48;
const CARD_X = 16;
const CARD_W = 379;
const MARK_X = CARD_X + 16;
const TITLE_X = MARK_X + 30 + 12;

function Home() {
    const cards = [
        { top: 96, rows: [{ title: "Artifacts", place: true }] },
        { top: 204, title: "Bots", rows: HOME_ROWS.slice(0, 2) },
        { top: 360, title: "Recent", add: true, rows: HOME_ROWS.slice(2) },
    ];
    return (
        <div className="a-ground" data-audit="floor" style={{ background: "var(--a-surface)" }}>
            {/* The bar: the account's avatar, its name, search and settings, 16 further in than a plain bar. */}
            <img
                alt=""
                className="a-abs a-round"
                src={avatar064}
                style={{ left: 32, top: 16, width: 32, height: 32 }}
            />
            <Words color="var(--a-text)" line={24} size={18} weight={500} x={80} y={20}>
                Studio
            </Words>
            <Glyph code={ION.searchOutline} color="var(--a-text)" size={24} x={307} y={20} />
            <Glyph code={ION.settingsOutline} color="var(--a-text)" size={24} x={355} y={20} />
            {cards.map((card) => (
                <div key={card.top}>
                    {card.title ? (
                        <Words
                            color="var(--a-textSecondary)"
                            line={20}
                            size={15}
                            weight={500}
                            x={32}
                            y={card.top - 31}
                        >
                            {card.title}
                        </Words>
                    ) : null}
                    {card.add ? (
                        <Glyph
                            code={ION.add}
                            color="var(--a-textSecondary)"
                            size={20}
                            x={367}
                            y={card.top - 31}
                        />
                    ) : null}
                    <Box
                        audit={{ kind: "panel", label: `${card.title ?? "Artifacts"} card` }}
                        h={card.rows.length * ROW}
                        style={{ background: "var(--a-surfaceHigh)", borderRadius: 26 }}
                        w={CARD_W}
                        x={CARD_X}
                        y={card.top}
                    />
                    {card.rows.map((row, index) => {
                        const top = card.top + index * ROW;
                        return (
                            <div key={row.title}>
                                {"place" in row ? (
                                    <>
                                        <Box
                                            audit={{ kind: "skip" }}
                                            h={30}
                                            style={{
                                                background: "var(--a-purpleFill)",
                                                borderRadius: 8,
                                            }}
                                            w={30}
                                            x={MARK_X}
                                            y={top + 9}
                                        />
                                        <Glyph
                                            code={ION.documentTextOutline}
                                            color="var(--a-purpleInk)"
                                            size={18}
                                            x={MARK_X + 6}
                                            y={top + 15}
                                        />
                                    </>
                                ) : (
                                    <img
                                        alt=""
                                        className="a-abs"
                                        src={row.picture}
                                        style={{
                                            left: MARK_X,
                                            top: top + 9,
                                            width: 30,
                                            height: 30,
                                            borderRadius: 8,
                                        }}
                                    />
                                )}
                                <Words
                                    color="var(--a-text)"
                                    line={22}
                                    size={17}
                                    x={TITLE_X}
                                    y={top + 13 - 4 / 3}
                                >
                                    {row.title}
                                </Words>
                                {"unread" in row ? (
                                    <Box
                                        audit={{ kind: "icon", label: "unread dot" }}
                                        h={10}
                                        style={{
                                            background: "var(--a-unreadDot)",
                                            borderRadius: 5,
                                        }}
                                        w={10}
                                        x={367}
                                        y={top + 19}
                                    />
                                ) : null}
                                {index < card.rows.length - 1 ? (
                                    <Box
                                        h={1 / 3}
                                        style={{ background: "var(--a-divider)" }}
                                        w={CARD_X + CARD_W - TITLE_X}
                                        x={TITLE_X}
                                        y={top + ROW - 1 / 3}
                                    />
                                ) : null}
                            </div>
                        );
                    })}
                </div>
            ))}
            {/* Compose: Material's FAB, 56 and 16 round in the theme's `fab-*` or on the highest surface, 16 from the corner. */}
            <Box
                audit={{ kind: "control", label: "compose button" }}
                h={56}
                style={{
                    background: "var(--a-composeFill)",
                    borderRadius: 16,
                    boxShadow: "0 3px 5px rgb(0 0 0 / 0.12), 0 1px 3px rgb(0 0 0 / 0.1)",
                }}
                w={56}
                x={339}
                y={819}
            />
            <Glyph
                code={ION.createOutline}
                color="var(--a-composeIcon)"
                size={24}
                x={355}
                y={835}
            />
        </div>
    );
}

// ── Conversation ────────────────────────────────────────────────────────

function Conversation() {
    return (
        <div className="a-ground" data-audit="floor" style={{ background: "var(--a-surface)" }}>
            <MaterialSymbol color="var(--a-text)" path={SYMBOL.arrowBack} size={24} x={16} y={20} />
            <Words color="var(--a-text)" line={28} size={22} x={56} y={10}>
                Theme preview harness
            </Words>
            <Box
                audit={{ kind: "icon", label: "online dot" }}
                h={6}
                style={{ background: "var(--a-statusConnected)", borderRadius: 3 }}
                w={6}
                x={56}
                y={43}
            />
            <Words color="var(--a-textSecondary)" line={16} size={12} tracking={0.4} x={68} y={38}>
                online
            </Words>
            <Glyph code={ION.createOutline} color="var(--a-text)" size={24} x={371} y={20} />

            {/* The reader's own bubble (`PeerSpec`): 16 round, 11 in, 16/24, its time and checks at its foot. */}
            <Box
                audit={{ kind: "panel", label: "your message's bubble" }}
                h={59}
                style={{
                    background: "var(--a-ownBubble)",
                    borderRadius: 16,
                    boxShadow: "0 1px 0 var(--a-ownBubbleDepth)",
                }}
                w={267.67}
                x={131.33}
                y={507.67}
            />
            <Words
                color="var(--a-ownBubbleText)"
                line={24}
                size={16}
                width={250}
                x={142.33}
                y={513.33}
            >
                Make me a theme and put it on my phone.
            </Words>
            <Words color="var(--a-ownBubbleMeta)" line={14} size={11} tabular x={330.67} y={544}>
                3:04 AM
            </Words>
            <svg
                className="a-abs"
                data-audit-label="delivery ticks"
                height={15}
                style={{ left: 372, top: 543 }}
                viewBox="0 0 18 15"
                width={18}
            >
                <g
                    fill="none"
                    stroke="var(--a-ownBubbleMeta)"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={0.99}
                >
                    <path d="M2,8 L4.95,10.95 L5.05,10.95 L11.5,4" />
                    <path d="M8.5,11 L15,4" />
                </g>
            </svg>

            {/* The answer: Markdown text 16/25, 8 above; a code block 16 padded and 8 round on the highest surface. */}
            <Words
                color="var(--a-agentMessageText)"
                line={25}
                size={16}
                width={379}
                x={16}
                y={584.67}
            >
                Saved the theme and switched to it. See the{" "}
                <span className="a-link">contrast report</span>.
            </Words>
            <Box
                audit={{ kind: "panel", label: "code block" }}
                h={96.33}
                style={{ background: "var(--a-surfaceHighest)", borderRadius: 8 }}
                w={379}
                x={16}
                y={652.67}
            />
            <Words color="var(--a-textSecondary)" line={49 / 3} mono size={12} x={32} y={660.67}>
                ts
            </Words>
            <Glyph
                code={ION.copyOutline}
                color="var(--a-textSecondary)"
                size={14}
                x={370}
                y={663.67}
            />
            <Words color="var(--a-syntaxDefault)" line={20} mono size={14} x={32} y={693}>
                <span style={{ color: "var(--a-syntaxKeyword)", fontWeight: 700 }}>const</span>{" "}
                accent <span style={{ color: "var(--a-syntaxKeyword)" }}>=</span> theme.colors
                <span style={{ color: "var(--a-syntaxBracket1)" }}>[</span>
                <span style={{ color: "var(--a-syntaxString)" }}>"text-link"</span>
                <span style={{ color: "var(--a-syntaxBracket1)" }}>]</span>
                {"\n"}
                <span style={{ color: "var(--a-syntaxComment)" }}>
                    {"// falls back to the base"}
                </span>
            </Words>
            <Glyph code={ION.copyOutline} color="var(--a-text)" size={16} x={16} y={759} />

            {/* The edit's line: its glyph, verb, file and counts. */}
            <Glyph
                code={ION.documentOutline}
                color="var(--a-textSecondary)"
                size={12}
                x={17}
                y={797}
            />
            <Words color="var(--a-textSecondary)" line={20} size={14} weight={500} x={36} y={793}>
                Edit
            </Words>
            <Words color="var(--a-textSecondary)" line={20} mono size={13} x={66.33} y={793}>
                theme.ts
            </Words>
            <Words color="var(--a-gitAdded)" line={20} mono size={12} x={133.67} y={793}>
                +2
            </Words>
            <Words color="var(--a-gitRemoved)" line={20} mono size={12} x={154.33} y={793}>
                −1
            </Words>

            <ChatComposer />
        </div>
    );
}

/** A channel among people, with no reference capture: `ChannelThread` under the app's bar. */
function Channel(props: { theme: Theme }) {
    return (
        <div className="a-ground" data-audit="floor" style={{ background: "var(--a-surface)" }}>
            <ChannelThread
                style={{ fontFamily: '"android Roboto"', paddingBottom: 64 }}
                theme={props.theme}
            />
            <MaterialSymbol color="var(--a-text)" path={SYMBOL.arrowBack} size={24} x={16} y={20} />
            <Words color="var(--a-text)" line={28} size={22} x={56} y={10}>
                Design
            </Words>
            <Words color="var(--a-textSecondary)" line={16} size={12} tracking={0.4} x={56} y={38}>
                3 people and Happy
            </Words>
            <ChatComposer />
        </div>
    );
}

function ChatComposer() {
    return (
        <>
            {/* The composer: a 48 glass pill 12 in, "+", the placeholder, and Send waiting (text-secondary at 45%). */}
            <Box
                audit={{ kind: "control", label: "message field" }}
                h={48}
                style={{
                    background:
                        "linear-gradient(var(--a-glassTint), var(--a-glassTint)), var(--a-surface)",
                    borderRadius: 24,
                    boxShadow: "inset 0 0 0 0.55px var(--a-glassEdge)",
                }}
                w={387}
                x={12}
                y={835}
            />
            <MaterialSymbol color="var(--a-text)" path={SYMBOL.add} size={24} x={24} y={847} />
            <Words color="var(--a-textSecondary)" line={24} size={16} tracking={0.5} x={60} y={847}>
                Type a message ...
            </Words>
            <Box
                audit={{ kind: "control", label: "send button" }}
                h={36}
                style={{
                    background:
                        "linear-gradient(color-mix(in srgb, var(--a-textSecondary) 45%, transparent), color-mix(in srgb, var(--a-textSecondary) 45%, transparent)), linear-gradient(var(--a-glassTint), var(--a-glassTint)), var(--a-surface)",
                    borderRadius: 18,
                }}
                w={36}
                x={357}
                y={841}
            />
            <MaterialSymbol
                color="var(--a-surface)"
                path={SYMBOL.arrowUpward}
                size={20}
                x={365}
                y={849}
            />
        </>
    );
}

// ── Appearance ──────────────────────────────────────────────────────────

type Swatch = { name: string; floor: string; surface: string; accent: string };

function swatchOf(theme: Theme, map: ThemeMap): Swatch {
    const palette = androidPalette(theme, map);
    return {
        name: theme.name,
        floor: palette.groupedBackground,
        surface: palette.surface,
        accent: palette.textLink,
    };
}

/**
 * The fixture's saved themes (`ThemePreviewShots.appearance`): the shown
 * theme when it is a library one (else Gruvbox Dark), then Solarized Light
 * and Paper with no colours of their own.
 */
function savedThemes(theme: Theme, choice: string, map: ThemeMap): Swatch[] {
    const first = choice.startsWith("custom:") ? theme : (gruvbox as Theme);
    const plain = themeBuiltIn("light");
    return [
        swatchOf(first, map),
        { ...swatchOf(plain, map), name: "Solarized Light" },
        { ...swatchOf(plain, map), name: "Paper" },
    ];
}

/** `ItemGroup`: 16 in (4 + 12), 26 round (`HomeCardSpec`), the raised surface home's cards use. */
function Card(props: { y: number; h: number }) {
    return (
        <Box
            audit={{ kind: "panel", label: "settings card" }}
            h={props.h}
            style={{
                background: "var(--a-surfaceHigh)",
                borderRadius: 26,
            }}
            w={379}
            x={16}
            y={props.y}
        />
    );
}

/** `HappySwitch`: a 34 × 14 track, a 20 thumb 10 off its centre, in a 48 box. */
function Switch(props: { x: number; y: number; on: boolean }) {
    return (
        <>
            <Box
                audit={{ kind: "control", label: "switch" }}
                h={14}
                style={{
                    background: props.on
                        ? "var(--a-switchTrackActive)"
                        : "var(--a-switchTrackInactive)",
                    borderRadius: 7,
                }}
                w={34}
                x={props.x + 7}
                y={props.y + 17}
            />
            <Box
                audit={{ kind: "indicator", label: "switch thumb" }}
                h={20}
                style={{
                    background: "var(--a-switchThumbActive)",
                    borderRadius: 10,
                    boxShadow: "0 1px 2px rgb(0 0 0 / 0.3)",
                }}
                w={20}
                x={props.x + 14 + (props.on ? 10 : -10)}
                y={props.y + 14}
            />
        </>
    );
}

function Appearance(props: { theme: Theme; choice: string; map: ThemeMap }) {
    const saved = savedThemes(props.theme, props.choice, props.map);
    const custom = props.choice.startsWith("custom:");
    const checked = custom ? 3 : props.theme.base === "dark" ? 2 : 1;
    const rowTop = (index: number) => 104 + (index < 3 ? index * 56 : 168 + (index - 3) * 64);
    const footer = "var(--a-groupedSectionTitle)";
    return (
        <div className="a-ground" data-audit="floor" style={{ background: "var(--a-surface)" }}>
            <Glyph code={ION.arrowBack} color="var(--a-text)" size={24} x={16} y={20} />
            <Words color="var(--a-text)" line={28} size={22} x={56} y={18}>
                Appearance
            </Words>

            <Card h={360} y={104} />
            {["Adaptive", "Light", "Dark"].map((title, index) => (
                <Words
                    color="var(--a-text)"
                    key={title}
                    line={24}
                    size={16}
                    tracking={0.15}
                    x={32}
                    y={rowTop(index) + 16}
                >
                    {title}
                </Words>
            ))}
            {saved.map((swatch, index) => {
                const top = rowTop(index + 3);
                return (
                    <div key={swatch.name}>
                        <Box
                            audit={{ kind: "skip" }}
                            h={28}
                            style={{
                                background: swatch.floor,
                                borderRadius: 7,
                                boxShadow: "inset 0 0 0 0.5px var(--a-divider)",
                            }}
                            w={28}
                            x={34}
                            y={top + 18}
                        />
                        <Box
                            audit={{ kind: "skip" }}
                            h={16}
                            style={{ background: swatch.surface, borderRadius: 8 }}
                            w={16}
                            x={40}
                            y={top + 24}
                        />
                        <Box
                            audit={{ kind: "skip" }}
                            h={8}
                            style={{ background: swatch.accent, borderRadius: 4 }}
                            w={8}
                            x={44}
                            y={top + 28}
                        />
                        <Words
                            color="var(--a-text)"
                            line={24}
                            size={16}
                            tracking={0.15}
                            x={76}
                            y={top + 20}
                        >
                            {swatch.name}
                        </Words>
                    </div>
                );
            })}
            <Glyph
                code={ION.checkmark}
                color="var(--a-textLink)"
                size={22}
                x={356.67}
                y={rowTop(checked) + (checked < 3 ? 17 : 21)}
            />

            <Card h={80} y={480} />
            <Words color="var(--a-text)" line={24} size={16} tracking={0.15} x={32} y={508}>
                Only on this device
            </Words>
            <Switch on={false} x={331} y={496} />

            <Card h={80} y={576} />
            <Box
                h={30}
                style={{ background: "var(--a-tileOrange)", borderRadius: 8 }}
                w={30}
                x={33}
                y={601}
            />
            <Glyph code={ION.folderOutline} color="#ffffff" size={20} x={38} y={606} />
            <Words color="var(--a-text)" line={24} size={16} tracking={0.15} x={76} y={604}>
                Hide projects
            </Words>
            <Switch on={false} x={331} y={592} />
            <Words color={footer} line={20} size={14} width={355} x={28} y={664}>
                Home leaves your projects out, here and in Happy Desktop.
            </Words>

            <Card h={80} y={736} />
            <Box
                h={30}
                style={{ background: "var(--a-tilePurple)", borderRadius: 8 }}
                w={30}
                x={33}
                y={761}
            />
            <Glyph code={ION.layersOutline} color="#ffffff" size={20} x={38} y={766} />
            <Words color="var(--a-text)" line={24} size={16} tracking={0.15} x={76} y={764}>
                Group tool calls
            </Words>
            <Switch on x={331} y={752} />
            <Words color={footer} line={20} size={14} width={355} x={28} y={824}>
                A run of tool calls shows as one line: the call under way while it runs, then what
                it did and how long it took.
            </Words>
        </div>
    );
}
