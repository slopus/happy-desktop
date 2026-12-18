import type { CSSProperties, ReactNode } from "react";
import { Icon, type IconName } from "happy-desktop-ui/src/Icon";
import { mockupColors, type MockupPlatform, type ThemeMap } from "../core/themeMap";
import type { Theme } from "../core/themeValidate";

/**
 * A phone app's main screens as HTML: the sidebar list, a conversation with its
 * composer, and settings. Every colour is an element variable (`--el-<name>`)
 * resolved through the app's own role → token map, so the mockup paints what
 * that app would.
 */
export function PhonePanel(props: { platform: MockupPlatform; theme: Theme; map: ThemeMap }) {
    const colors = mockupColors(props.theme, props.map);
    const style: Record<string, string> = { colorScheme: props.theme.base };
    for (const [element, color] of Object.entries(colors)) style[`--el-${element}`] = color.color;
    return (
        <div
            className={`phone-set phone-set--${props.platform}`}
            data-panel={props.platform}
            style={style as CSSProperties}
        >
            <Device platform={props.platform}>
                <SidebarScreen platform={props.platform} />
            </Device>
            <Device platform={props.platform}>
                <ConversationScreen platform={props.platform} themeName={props.theme.name} />
            </Device>
            <Device platform={props.platform}>
                <SettingsScreen platform={props.platform} themeName={props.theme.name} />
            </Device>
        </div>
    );
}

function Device(props: { platform: MockupPlatform; children: ReactNode }) {
    return (
        <div className={`device device--${props.platform}`}>
            <div className="device__screen">
                <div className="device__status">
                    <span>9:41</span>
                    {props.platform === "ios" ? (
                        <span className="device__island" />
                    ) : (
                        <span className="device__camera" />
                    )}
                    <span className="device__status-icons">
                        <span className="device__signal" />
                        <span className="device__battery" />
                    </span>
                </div>
                {props.children}
                <div className="device__home" />
            </div>
        </div>
    );
}

function Glyph(props: { name: IconName; size?: 12 | 14 | 16 | 18 | 20 | 24 }) {
    return <Icon name={props.name} size={props.size ?? 18} />;
}

const BOTS = [
    { label: "Chief of Staff", icon: "chat" as const },
    { label: "Release bot", icon: "package" as const, working: true },
];
const CONVERSATIONS = [
    { label: "Theme preview harness", icon: "chat" as const, active: true },
    { label: "Fix login redirect", icon: "branch" as const, stats: true },
    { label: "Weekly notes", icon: "doc" as const, unread: true },
    { label: "Design review", icon: "image" as const },
    { label: "Quarterly planning", icon: "calendar" as const },
];

function SidebarScreen(props: { platform: MockupPlatform }) {
    return (
        <div className="screen screen--floor">
            <div className="list-header">
                <span className="list-header__title">Happy</span>
                <span className="list-header__action">
                    <Glyph name="compose" />
                </span>
            </div>
            <div className="search">
                <Glyph name="search" size={14} />
                <span>Search</span>
            </div>
            <div className="sidebar-section">Bots</div>
            {BOTS.map((row) => (
                <div className="sidebar-row" key={row.label}>
                    <span className="sidebar-row__mark">
                        <Glyph name={row.icon} size={18} />
                    </span>
                    <span className="sidebar-row__label">{row.label}</span>
                    {row.working ? <span className="sidebar-row__status" /> : null}
                </div>
            ))}
            <div className="sidebar-section">Conversations</div>
            {CONVERSATIONS.map((row) => (
                <div
                    className="sidebar-row"
                    data-active={row.active ? "" : undefined}
                    key={row.label}
                >
                    <span className="sidebar-row__mark">
                        <Glyph name={row.icon} size={18} />
                    </span>
                    <span className="sidebar-row__label">{row.label}</span>
                    {row.stats ? (
                        <span className="sidebar-row__stats">
                            <span className="sidebar-row__added">+42</span>{" "}
                            <span className="sidebar-row__removed">−7</span>
                        </span>
                    ) : null}
                    {row.unread ? <span className="sidebar-row__unread" /> : null}
                </div>
            ))}
            {props.platform === "android" ? (
                <span className="fab">
                    <Glyph name="plus" size={24} />
                </span>
            ) : null}
        </div>
    );
}

function ConversationScreen(props: { platform: MockupPlatform; themeName: string }) {
    return (
        <div className="screen screen--chat">
            <div className="chat-header">
                <span className="chat-header__back">
                    <Glyph
                        name={props.platform === "ios" ? "chevron-left" : "arrow-left"}
                        size={20}
                    />
                </span>
                <span className="chat-header__titles">
                    <span className="chat-header__title">Theme preview harness</span>
                    <span className="chat-header__subtitle">
                        <span className="chat-header__dot" /> online
                    </span>
                </span>
            </div>
            <div className="chat">
                <div className="bubble">Make me a theme and put it on my phone.</div>
                <div className="agent">
                    Saved <b>{props.themeName}</b> and switched to it. See the{" "}
                    <span className="link">contrast report</span>.
                </div>
                <pre className="code">
                    <span className="syntax-keyword">const</span> accent = theme.colors[
                    <span className="syntax-string">"text-link"</span>]{"\n"}
                    <span className="syntax-comment">{"// falls back to the base"}</span>
                </pre>
                <div className="event">
                    <Glyph name="file-diff" size={12} /> Edited src/theme.ts
                </div>
                <div className="diff">
                    <div className="diff__line diff__line--context">{'  base: "dark",'}</div>
                    <div className="diff__line diff__line--removed">{'- surface: "#212121",'}</div>
                    <div className="diff__line diff__line--added">{'+ surface: "#282828",'}</div>
                    <div className="diff__line diff__line--added">
                        {'+ "text-link": "#d79921",'}
                    </div>
                </div>
            </div>
            <div className="composer">
                <span className="composer__plus">
                    <Glyph name="plus" size={18} />
                </span>
                <span className="composer__field">Message Happy…</span>
                <span className="composer__send">
                    <Glyph name="arrow-up" size={16} />
                </span>
            </div>
        </div>
    );
}

function SettingsScreen(props: { platform: MockupPlatform; themeName: string }) {
    return (
        <div className="screen screen--settings">
            <div className="list-header">
                <span className="list-header__title">Settings</span>
            </div>
            <div className="settings-group">
                <div className="settings-row settings-row--profile">
                    <span className="settings-avatar">S</span>
                    <span className="settings-row__titles">
                        <span className="settings-row__title">Steve</span>
                        <span className="settings-row__detail">steve@happy.engineering</span>
                    </span>
                </div>
            </div>
            <div className="settings-caption">Appearance</div>
            <div className="settings-group">
                <div className="settings-row">
                    <span className="settings-row__title">Theme</span>
                    <span className="settings-row__value">{props.themeName}</span>
                    <span className="settings-row__chevron">
                        <Glyph name="chevron-right" size={14} />
                    </span>
                </div>
                <div className="settings-row">
                    <span className="settings-row__title">Notifications</span>
                    <span className="switch" data-on="" />
                </div>
                <div className="settings-row">
                    <span className="settings-row__title">Compact sidebar</span>
                    <span className="switch" />
                </div>
            </div>
            <div className="settings-group">
                <div className="settings-row">
                    <span className="settings-row__title settings-row__title--destructive">
                        Sign out
                    </span>
                </div>
            </div>
            <div className="primary-button">Save theme</div>
        </div>
    );
}
