import { ChannelThread } from "../ChannelThread";
import type { CSSProperties, ReactNode } from "react";
import { Ionicon, type IoniconName } from "happy-desktop-ui/src/vectorIcons/VectorIcon";
import type { ThemeMap } from "../../core/themeMap";
import type { Theme } from "../../core/themeValidate";
import { IOS_TOKENS, iosColors, type IosToken } from "./iosColors";
import { IOS_APPEARANCE, IOS_CHAT, IOS_COMPUTER, IOS_HOME, type IosHomeRow } from "./iosFixture";
import computer from "./assets/computer.png";
import crash from "./assets/crash.png";
import happy from "./assets/happy.png";
import landing from "./assets/landing.png";
import onboarding from "./assets/onboarding.png";
import release from "./assets/release.png";
import report from "./assets/report.png";
import research from "./assets/research.png";

/**
 * The iOS app's home, a conversation and Settings › Appearance, at an iPhone
 * 17 Pro's 402 × 874 points (one CSS pixel per point). Every frame and
 * baseline is the app's own, read from its layout code (happy
 * `packages/happy-ios/Sources/HappyLayout`) and from the view dumps captured
 * with the references (`references/ios/views/`). Every colour is an app token
 * (`--ios-<token>`), resolved through the role → token map as the app resolves
 * it (`iosColors`).
 */
export type IosScreenName = "home" | "chat" | "channel" | "appearance";
export const IOS_SCREENS: readonly IosScreenName[] = ["home", "chat", "channel", "appearance"];

export const tokenVar = (token: IosToken) => `--ios-${token.replace(/^[A-Za-z]+\./u, "")}`;
const ink = (token: IosToken) => `var(${tokenVar(token)})`;

function iosStyle(theme: Theme, map: ThemeMap): CSSProperties {
    const color = iosColors(theme, map);
    const style: Record<string, string> = { colorScheme: theme.base };
    for (const token of IOS_TOKENS) style[tokenVar(token)] = color(token);
    return style as CSSProperties;
}

const AVATARS: Readonly<Record<string, string>> = {
    happy,
    research,
    release,
    landing,
    crash,
    report,
    onboarding,
};

/** One screen at the device's size, with its status bar. */
export function IosScreen(props: { screen: IosScreenName; theme: Theme; map: ThemeMap }) {
    return (
        <div
            className={`ios ios--${props.screen}`}
            data-base={props.theme.base}
            data-ios-screen={props.screen}
            style={iosStyle(props.theme, props.map)}
        >
            {props.screen === "home" ? <Home /> : null}
            {props.screen === "chat" ? <Chat /> : null}
            {props.screen === "channel" ? <Channel theme={props.theme} /> : null}
            {props.screen === "appearance" ? <Appearance theme={props.theme} /> : null}
            <StatusBar />
        </div>
    );
}

// MARK: Primitives

/**
 * `left`/`top` at whole points and the rest as a translation: Chromium snaps
 * a box's layout position to whole CSS pixels, while iOS places it on any
 * third of a point (a device pixel at 3x).
 */
function at(x: number, y: number): CSSProperties {
    const left = Math.floor(x + 1e-6);
    const top = Math.floor(y + 1e-6);
    const dx = x - left;
    const dy = y - top;
    return {
        left,
        top,
        transform:
            dx > 1e-6 || dy > 1e-6
                ? `translate(${dx.toFixed(4)}px, ${dy.toFixed(4)}px)`
                : undefined,
    };
}

type Face = "figtree" | "plex" | "plexMono" | "system";

/** Ascender and descender per em, as Core Text reports them (the view dumps). */
const FACE: Readonly<Record<Face, { family: string; ascent: number; descent: number }>> = {
    figtree: { family: '"happy Figtree"', ascent: 0.95, descent: 0.25 },
    plex: { family: '"ios Plex Sans"', ascent: 1.025, descent: 0.275 },
    plexMono: { family: '"ios Plex Mono"', ascent: 1.025, descent: 0.275 },
    // SF Pro, which only iOS may draw; `compare` masks what it sets.
    system: { family: "system-ui, sans-serif", ascent: 0.952, descent: 0.241 },
};

/**
 * One line of text whose baseline sits at `base`, its start at `x`, as Core
 * Text places it: the line box is exactly the face's ascent + descent, so the
 * baseline is its top plus the ascent.
 */
function T(props: {
    x: number;
    base: number;
    size: number;
    face?: Face;
    weight?: number;
    color: IosToken;
    kern?: number;
    width?: number;
    align?: "center";
    /** On glass in a dark base: UIKit's vibrancy lifts the ink by the glass's own lift. */
    vibrant?: boolean;
    children: ReactNode;
}) {
    const face = FACE[props.face ?? "figtree"];
    const style: CSSProperties = {
        color: ink(props.color),
        fontFamily: face.family,
        fontSize: props.size,
        fontWeight: props.weight ?? 400,
        letterSpacing: props.kern,
        lineHeight: face.ascent + face.descent,
        ...at(props.x, props.base - face.ascent * props.size),
    };
    if (props.vibrant) (style as Record<string, string>)["--ios-t-ink"] = ink(props.color);
    if (props.width !== undefined) style.width = props.width;
    if (props.align) style.textAlign = props.align;
    return (
        <span className={props.vibrant ? "ios-t ios-t--vibrant" : "ios-t"} style={style}>
            {props.children}
        </span>
    );
}

/** The contrast audit's names for a box: its kind, a label, and the mark it is part of. */
type Audit = {
    readonly kind?: "icon" | "control" | "panel" | "indicator" | "skip";
    readonly label?: string;
    readonly group?: string;
};

function auditProps(audit: Audit | undefined): Record<string, string | undefined> {
    return {
        "data-audit": audit?.kind,
        "data-audit-label": audit?.label,
        "data-audit-group": audit?.group,
    };
}

/** A box at a frame, in points. */
function B(props: {
    x: number;
    y: number;
    w: number;
    h: number;
    className?: string;
    fill?: IosToken;
    radius?: number;
    style?: CSSProperties;
    /** What the contrast audit measures it as, where the DOM cannot say (`contrastCollect.ts`). */
    audit?: Audit;
    children?: ReactNode;
}) {
    const place = at(props.x, props.y);
    // A hairline is a whole CSS pixel scaled down: a box under one pixel tall
    // would be snapped up to one.
    const hairline = props.h < 1;
    if (hairline) place.transform = `${place.transform ?? ""} scaleY(${props.h.toFixed(4)})`.trim();
    return (
        <span
            className={["ios-b", props.className].filter(Boolean).join(" ")}
            {...auditProps(props.audit)}
            style={{
                background: props.fill ? ink(props.fill) : undefined,
                borderRadius: props.radius,
                height: hairline ? 1 : props.h,
                transformOrigin: hairline ? "0 0" : undefined,
                width: props.w,
                ...place,
                ...props.style,
            }}
        >
            {props.children}
        </span>
    );
}

/** An Ionicons glyph centred at (`cx`, `cy`), `size` points, as the app's icon images are. */
function G(props: { name: IoniconName; size: number; cx: number; cy: number; color: IosToken }) {
    return (
        <span
            className="ios-g"
            style={{
                color: ink(props.color),
                height: props.size,
                width: props.size,
                ...at(props.cx - props.size / 2, props.cy - props.size / 2),
            }}
        >
            <Ionicon name={props.name} size={props.size} />
        </span>
    );
}

/** iOS draws the time and its own icons in SF Pro; `compare` masks them. */
function StatusBar() {
    return (
        <div className="ios-status" data-audit-label="status bar">
            <T base={36.5} color="Palette.text" face="system" size={17} weight={600} x={51}>
                9:41
            </T>
            <span className="ios-status__icons" data-audit="skip">
                <span className="ios-status__bars">
                    <i />
                    <i />
                    <i />
                    <i />
                </span>
                <span className="ios-status__battery" />
            </span>
        </div>
    );
}

/** One of the bar's round glass buttons (iOS 26's `UIBarButtonItem`). */
function GlassButton(props: {
    x: number;
    y: number;
    size: number;
    label: string;
    children?: ReactNode;
}) {
    return (
        <B
            audit={{ kind: "control", label: props.label }}
            className="ios-glass"
            h={props.size}
            radius={props.size / 2}
            w={props.size}
            x={props.x}
            y={props.y}
        >
            {props.children}
        </B>
    );
}

// MARK: Home (GroupedSidebarLayout over GroupedSidebarMetrics and Metrics)

/** Where each section's heading and card fall: the list's top is 128 + contentTop 8. */
const HOME_TOP = 136;
const ROW = 48;
const HEADING = 36;
const HEADING_GAP = 14;

function Home() {
    let y = HOME_TOP;
    const sections = IOS_HOME.map((section, index) => {
        if (index > 0) y += HEADING_GAP;
        const heading = y;
        y += HEADING;
        const card = y;
        y += section.rows.length * ROW;
        return { section, heading, card };
    });
    return (
        <>
            {sections.map(({ section, heading, card }) => (
                <div key={section.title}>
                    {/* The heading's title: Figtree-Medium 13 on its 18 line, 7 over the card. */}
                    <T
                        base={heading + 12 + 12.35 + 2 / 3}
                        color="Palette.settingsSecondary"
                        kern={0.26}
                        size={13}
                        weight={500}
                        x={32}
                    >
                        {section.title.toUpperCase()}
                    </T>
                    {section.add ? (
                        <G
                            color="Palette.settingsSecondary"
                            cx={355.17}
                            cy={heading + 20.17}
                            name="add"
                            size={18}
                        />
                    ) : null}
                    <B
                        audit={{ kind: "panel", label: `${section.title} card` }}
                        fill="Palette.groupedCard"
                        h={section.rows.length * ROW}
                        radius={26}
                        w={370}
                        x={16}
                        y={card}
                    />
                    {section.rows.map((row, index) => (
                        <HomeRow
                            key={row.label}
                            last={index === section.rows.length - 1}
                            row={row}
                            y={card + index * ROW}
                        />
                    ))}
                </div>
            ))}
            <B audit={{ kind: "skip" }} className="ios-dock-fade" h={126} w={402} x={0} y={748} />
            <B
                audit={{ kind: "control", label: "search field" }}
                className="ios-glass ios-glass--dock ios-dock-search"
                h={48}
                radius={24}
                w={226}
                x={28}
                y={798}
            >
                <span className="ios-dock-glow" data-audit="skip" />
            </B>
            <G color="UIKit.dockGlyph" cx={50.33} cy={821.67} name="search" size={22} />
            <T base={828.2} color="UIKit.placeholder" face="system" size={17} x={68.67}>
                Search
            </T>
            <B
                audit={{ kind: "control", label: "voice button" }}
                className="ios-glass ios-glass--dock"
                h={48}
                radius={24}
                w={48}
                x={266}
                y={798}
            />
            <G color="UIKit.dockGlyph" cx={290} cy={822} name="mic" size={22} />
            <B
                audit={{ kind: "control", label: "compose button" }}
                fill="Palette.composeFill"
                h={48}
                radius={24}
                w={48}
                x={326}
                y={798}
                className="ios-dock-compose"
            />
            <G color="Palette.composeInk" cx={350} cy={822} name="create-outline" size={22} />
            <GlassButton label="menu button" size={44} x={16} y={62}>
                <span className="ios-menu-glyph" data-audit="icon" data-audit-label="menu" />
            </GlassButton>
            <B
                audit={{ kind: "control", label: "server picker" }}
                className="ios-glass"
                h={44}
                radius={22}
                w={241}
                x={80.33}
                y={62}
            />
            <img
                alt=""
                className="ios-b"
                src={computer}
                style={{ borderRadius: 14, height: 28, width: 28, ...at(88.33, 70) }}
            />
            <T base={90.33} color="Palette.headerTint" face="plex" size={16} weight={600} x={124}>
                {IOS_COMPUTER}
            </T>
            <G color="Palette.textSecondary" cx={300.5} cy={83.83} name="chevron-down" size={15} />
            <GlassButton label="call button" size={44} x={342} y={62} />
            <G color="UIKit.barGlyph" cx={364} cy={84} name="call" size={22} />
        </>
    );
}

function HomeRow(props: { row: IosHomeRow; y: number; last: boolean }) {
    const { row, y } = props;
    // SidebarTypography.baseline: the row's middle plus half Figtree's x-height, on a pixel.
    const base = y + Math.round((24 + 4.25) * 3) / 3;
    return (
        <>
            {row.avatar === "project" ? (
                <B className="ios-project" h={30} radius={8} w={30} x={32} y={y + 9}>
                    h
                </B>
            ) : row.avatar ? (
                <img
                    alt=""
                    className="ios-b"
                    src={AVATARS[row.avatar]}
                    style={{ borderRadius: 8, height: 30, left: 32, top: y + 9, width: 30 }}
                />
            ) : null}
            <T
                base={base}
                color={row.unread ? "Palette.rowTextActive" : "Palette.rowText"}
                size={17}
                weight={row.unread ? 700 : 500}
                x={74}
            >
                {row.label}
            </T>
            {row.working ? <Braille x={359} y={y + 17} /> : null}
            {row.question ? (
                <G color="Palette.rowText" cx={363} cy={y + 24.13} name="help-circle" size={16} />
            ) : null}
            {props.last ? null : (
                <B fill="Palette.groupedSeparator" h={1 / 3} w={312} x={74} y={y + 47 + 2 / 3} />
            )}
        </>
    );
}

/**
 * The working signal held still (`-shimmerPhase 0`): Braille.swift's 2 × 4
 * cell, 8 × 14, each dot a 2-point stamp on the screen's pixels, the top of
 * the right column dimmed.
 */
function Braille(props: { x: number; y: number }) {
    const rows = [0, 11 / 3, 23 / 3, 34 / 3];
    return (
        <>
            {[0, 1].flatMap((column) =>
                rows.map((top, index) => (
                    <B
                        audit={{
                            group: `braille-${props.y}`,
                            label: "working signal (braille)",
                        }}
                        className="ios-braille-dot"
                        fill="Palette.rowText"
                        h={2}
                        key={`${column}-${index}`}
                        radius={1}
                        style={column === 1 && index === 0 ? { opacity: 0.2 } : undefined}
                        w={2}
                        x={props.x + 1 + column * 4}
                        y={props.y + 1 + top}
                    />
                )),
            )}
        </>
    );
}

// MARK: Chat (the chat plan's frames, ChatTokens)

function Chat() {
    return (
        <>
            {/* The person's message: ChatBox 16, the bubble's depth a 1-point shadow. */}
            <B
                audit={{ kind: "panel", label: "your message's bubble" }}
                className="ios-bubble"
                fill="Palette.ownBubble"
                h={52.33}
                radius={16}
                w={323}
                x={67}
                y={369}
            />
            <T base={391.81} color="Palette.ownBubbleText" size={16} x={77.67}>
                {IOS_CHAT.user}
            </T>
            <T base={408.14} color="Palette.ownBubbleMeta" face="system" size={11} x={323}>
                {IOS_CHAT.userTime}
            </T>
            <span
                className="ios-ticks"
                data-audit="icon"
                data-audit-label="delivery ticks"
                style={{ left: 368, top: 399.67 }}
            />
            <T base={446.21} color="Palette.textSecondary" face="plexMono" size={11} x={16}>
                Hide traces
            </T>
            <B
                audit={{ kind: "icon", label: "traces dot" }}
                fill="Palette.inputPlaceholder"
                h={2}
                radius={1}
                w={2}
                x={95}
                y={440.33}
            />
            <T base={446.21} color="Palette.textSecondary" face="plexMono" size={11} x={103}>
                1 tool
            </T>
            <T base={476.46} color="Palette.text" size={16} x={16}>
                Saved <b>Gruvbox Dark</b> and switched to it. The
            </T>
            <T base={500.46} color="Palette.text" size={16} x={16}>
                <u className="ios-link">contrast report</u> passes.
            </T>
            <B
                audit={{ kind: "panel", label: "code block" }}
                fill="Palette.surfaceHighest"
                h={96}
                radius={8}
                w={370}
                x={16}
                y={513.33}
            />
            <T base={533.97} color="Palette.textSecondary" face="plexMono" size={12} x={32}>
                ts
            </T>
            <B
                audit={{ kind: "control", label: "copy button" }}
                fill="Palette.surfaceHighest"
                h={24}
                radius={6}
                w={24}
                x={356}
                y={519.33}
            />
            <G color="Palette.textSecondary" cx={368} cy={531.33} name="copy-outline" size={16} />
            <T base={569.69} color="Palette.syntaxDefault" face="plexMono" size={14} x={32}>
                <b style={{ color: ink("Palette.syntaxKeyword"), fontWeight: 600 }}>const</b> accent{" "}
                <span style={{ color: ink("Palette.syntaxKeyword") }}>=</span> theme.colors
                <span style={{ color: ink("Palette.syntaxBracket1") }}>[</span>
                <span style={{ color: ink("Palette.syntaxString") }}>"text-link"</span>
                <span style={{ color: ink("Palette.syntaxBracket1") }}>]</span>
            </T>
            <T base={589.69} color="Palette.syntaxComment" face="plexMono" size={14} x={32}>
                {IOS_CHAT.code[1]}
            </T>
            <G
                color="Palette.textSecondary"
                cx={23}
                cy={633.33}
                name="document-outline"
                size={12}
            />
            <T base={640.69} color="Palette.textSecondary" size={14} weight={500} x={36}>
                Edit
            </T>
            <T base={640.31} color="Palette.textSecondary" face="plexMono" size={13} x={68}>
                {IOS_CHAT.toolFile}
            </T>
            <T base={639.27} color="Palette.gitAddedText" face="plexMono" size={12} x={137}>
                +2
            </T>
            <T base={639.27} color="Palette.gitRemovedText" face="plexMono" size={12} x={158}>
                −1
            </T>
            <T base={676.46} color="Palette.text" size={16} x={16}>
                {IOS_CHAT.done}
            </T>
            <G color="Palette.textSecondary" cx={24} cy={705.33} name="copy-outline" size={16} />
            <T base={712.46} color="Palette.textSecondary" size={16} x={41.67}>
                {IOS_CHAT.completed}
            </T>
            <ChatChrome
                agent
                placeholder={IOS_CHAT.placeholder}
                subtitle={IOS_CHAT.subtitle}
                title={IOS_CHAT.title}
            />
        </>
    );
}

/** A channel among people, with no reference capture: `ChannelThread` under the chat's own glass. */
function Channel(props: { theme: Theme }) {
    return (
        <>
            <ChannelThread
                style={{ fontFamily: '"happy Figtree"', paddingBottom: 158 }}
                theme={props.theme}
            />
            <ChatChrome placeholder="Message Design" subtitle="3 people and Happy" title="Design" />
        </>
    );
}

/** The composer and the bar over a transcript. */
function ChatChrome(props: {
    title: string;
    subtitle: string;
    placeholder: string;
    /** An agent's conversation, whose composer names the model. */
    agent?: boolean;
}) {
    return (
        <>
            {/* AgentInputCardView: the frosted card, 30 round, a hairline rim. */}
            <B
                audit={{ kind: "control", label: "message field" }}
                className="ios-glass"
                h={102.67}
                radius={30}
                w={386}
                x={8}
                y={729.33}
            />
            <T base={766.67} color="Palette.inputPlaceholder" face="plex" size={16} x={26.33}>
                {props.placeholder}
            </T>
            <G color="Palette.text" cx={39.33} cy={802.67} name="add" size={26} />
            {props.agent ? (
                <>
                    <T base={808.25} color="Palette.text" face="plex" size={14} x={227.33}>
                        {IOS_CHAT.model}
                    </T>
                    <T base={808.41} color="Palette.textSecondary" face="plex" size={14} x={274}>
                        ·
                    </T>
                    <T base={808.25} color="Palette.text" face="plex" size={14} x={280.67}>
                        {IOS_CHAT.effort}
                    </T>
                </>
            ) : null}
            {/* On glass the microphone is a bare glyph, with no disc behind it. */}
            <G color="Palette.text" cx={362.67} cy={802.67} name="mic-outline" size={16} />
            <GlassButton label="back button" size={44} x={16} y={62}>
                <span className="ios-back-glyph" data-audit="icon" data-audit-label="back" />
            </GlassButton>
            <B
                audit={{ kind: "control", label: "title" }}
                className="ios-glass ios-glass--capsule"
                h={44}
                radius={22}
                w={178}
                x={112}
                y={62}
            />
            <T
                vibrant
                align="center"
                base={82.71}
                color="Palette.headerTint"
                face="plex"
                size={17}
                weight={600}
                width={147}
                x={128}
            >
                {props.title}
            </T>
            <T
                vibrant
                align="center"
                base={100.88}
                color="Palette.textSecondary"
                face="plex"
                size={13}
                width={142}
                x={130}
            >
                {props.subtitle}
            </T>
            <GlassButton label="new chat button" size={44} x={342} y={62} />
            <G color="UIKit.barGlyph" cx={364} cy={84} name="create-outline" size={22} />
        </>
    );
}

// MARK: Settings › Appearance (SettingsLayout.Metrics, SettingsViews)

function Appearance(props: { theme: Theme }) {
    const builtIn = props.theme.id === "light" || props.theme.id === "dark";
    const choices = builtIn
        ? ["Adaptive", "Light", "Dark"]
        : ["Adaptive", "Light", "Dark", props.theme.name];
    const chosen = builtIn ? "Adaptive" : props.theme.name;
    // The first card, then each toggle's card with its footer.
    let y = 124 + choices.length * 52 + 24;
    const toggles = IOS_APPEARANCE.map((toggle) => {
        const top = y;
        y += 52;
        const lines = toggle.footer ?? [];
        const height = Math.ceil(lines.length * 15.6);
        const footer =
            lines.length > 0
                ? { top: y + 8, inset: (height - lines.length * 15.6) / 2, lines }
                : undefined;
        if (footer) y += 8 + height;
        y += 24;
        return { toggle, top, footer };
    });
    return (
        <>
            <B
                audit={{ kind: "panel", label: "appearance card" }}
                fill="Palette.groupedCard"
                h={choices.length * 52}
                radius={26}
                w={370}
                x={16}
                y={124}
            />
            {choices.map((choice, index) => {
                const top = 124 + index * 52;
                return (
                    <div key={choice}>
                        {/* A UILabel 22 tall, 15 down the row: Figtree 17 centred in it. */}
                        <T
                            base={top + 15 + 0.8 + 16.15}
                            color="Palette.settingsText"
                            size={17}
                            x={32}
                        >
                            {choice}
                        </T>
                        {choice === chosen ? (
                            <T
                                base={top + 15 + 0.8 + 16.15}
                                color="Palette.settingsSecondary"
                                size={17}
                                x={357}
                            >
                                ✓
                            </T>
                        ) : null}
                        {index < choices.length - 1 ? (
                            <B
                                fill="Palette.groupedSeparator"
                                h={1 / 3}
                                w={354}
                                x={32}
                                y={top + 51 + 2 / 3}
                            />
                        ) : null}
                    </div>
                );
            })}
            {toggles.map(({ toggle, top, footer }) => (
                <div key={toggle.title}>
                    <B
                        audit={{ kind: "panel", label: `${toggle.title} card` }}
                        fill="Palette.groupedCard"
                        h={52}
                        radius={26}
                        w={370}
                        x={16}
                        y={top}
                    />
                    <B fill={toggle.tile} h={30} radius={8} w={30} x={32} y={top + 11} />
                    <G
                        color="Palette.settingsGlyph"
                        cx={47}
                        cy={top + 26}
                        name={toggle.glyph}
                        size={20}
                    />
                    <T base={top + 15 + 0.8 + 16.15} color="Palette.settingsText" size={17} x={78}>
                        {toggle.title}
                    </T>
                    <B
                        audit={{ kind: "control", label: `${toggle.title} switch` }}
                        fill={toggle.on ? "UIKit.switchOn" : "UIKit.switchOff"}
                        h={28}
                        radius={14}
                        w={63}
                        x={307}
                        y={top + 12}
                    />
                    <B
                        audit={{ kind: "indicator", label: `${toggle.title} switch thumb` }}
                        className="ios-switch-thumb"
                        fill="UIKit.switchThumb"
                        h={24}
                        radius={12}
                        w={37}
                        x={toggle.on ? 331 : 309}
                        y={top + 14}
                    />
                    {footer
                        ? footer.lines.map((line, index) => (
                              // A footer UILabel: its lines of 15.6 centred in whole points.
                              <T
                                  base={footer.top + footer.inset + 12.35 + index * 15.6}
                                  color="Palette.settingsSecondary"
                                  key={line}
                                  size={13}
                                  x={32}
                              >
                                  {line}
                              </T>
                          ))
                        : null}
                </div>
            ))}
            <GlassButton label="back button" size={44} x={16} y={62}>
                <span className="ios-back-glyph" data-audit="icon" data-audit-label="back" />
            </GlassButton>
            <T
                base={90.71}
                color="Palette.headerTint"
                face="plex"
                size={17}
                weight={600}
                x={153.33}
            >
                Appearance
            </T>
        </>
    );
}
