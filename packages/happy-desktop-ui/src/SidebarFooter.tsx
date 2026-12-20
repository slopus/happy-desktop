import { t } from "happy-desktop-i18n";
import { type CSSProperties, type ReactNode } from "react";
import { Avatar } from "./Avatar";
import { Box } from "./Box";
import { Button } from "./Button";
import { SidebarKeepAwakeMenu, type SidebarKeepAwakeMode } from "./SidebarKeepAwakeMenu";
import { MenuButton } from "./MenuButton";

export type SidebarFooterProps = {
    /**
     * Display name beside the avatar; the identity this surface is rendered for.
     * Omit it on a machine-owned surface that has no identity to show — the row
     * then carries only its controls.
     */
    name?: string;
    /** Avatar initials fallback when no image is available. */
    initials?: string;
    /** Durable avatar image, when the identity has one. */
    imageUrl?: string;
    /** Shows the presence dot on the avatar. */
    online?: boolean;
    /**
     * Opens the identity's profile. Omit it on a surface with no profile to
     * open — the identity then renders as a plain, non-interactive row rather
     * than a button wired to nothing.
     */
    onProfileOpen?: () => void;
    /**
     * Opens administration. Omit it wherever no administration exists or is
     * reachable; the control is then genuinely absent, not disabled.
     */
    onAdminOpen?: () => void;
    /** Overrides the administration control's label. */
    adminLabel?: string;
    /** Opens this surface's settings. Omit it when the surface has none. */
    onSettingsOpen?: () => void;
    /** Overrides the settings control's label. */
    settingsLabel?: string;
    /** Development-only branch and Blueprint control, pinned beside the footer actions. */
    devMenu?: ReactNode;
    /** The bug report control, just before the theme menu. */
    bugReport?: ReactNode;
    /** The theme menu; omit it to leave the control out of the status bar. */
    theme?: {
        readonly mode: SidebarThemeMode;
        /** The appearance on screen; picks the sun or moon glyph. */
        readonly appearance: "dark" | "light";
        readonly supportedModes?: readonly SidebarThemeMode[];
        /** The person's saved themes, listed by name after the built-in ones. */
        readonly themes?: readonly SidebarThemeOption[];
        readonly onModeSelect: (mode: SidebarThemeMode) => void;
    };
    /** The keep-awake menu; omit it where hidden or where the host cannot hold the machine awake. */
    keepAwake?: {
        readonly mode: SidebarKeepAwakeMode;
        readonly active: boolean;
        readonly onModeSelect: (mode: SidebarKeepAwakeMode) => void;
    };
    /** Temporary connection and update marks at the left of the status bar. */
    actions?: ReactNode;
    /** Window voice control, after the update offer. */
    voice?: ReactNode;
    /**
     * The window's voice call while one is connecting, live, or kept ended: it
     * leads the status bar and takes its free space, so everything after it
     * holds its place.
     */
    call?: ReactNode;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

export type SidebarThemeMode = "system" | "dark" | "light" | "midnight" | `custom:${string}`;
export interface SidebarThemeOption {
    readonly mode: SidebarThemeMode;
    readonly label: string;
}

/** Built-in theme choices, in the order the status bar menu and Settings both show them. */
function builtInThemeOptions(): readonly SidebarThemeOption[] {
    const words = t().shell.theme;
    return [
        { mode: "system", label: words.system },
        { mode: "dark", label: words.dark },
        { mode: "light", label: words.light },
        { mode: "midnight", label: words.midnight },
    ];
}

/** The built-in choices a host supports, then the person's saved themes. */
export function sidebarThemeOptions(
    supportedModes: readonly SidebarThemeMode[] | undefined,
    themes: readonly SidebarThemeOption[] | undefined,
): readonly SidebarThemeOption[] {
    return [
        ...builtInThemeOptions().filter((option) => supportedModes?.includes(option.mode) ?? true),
        ...(themes ?? []),
    ];
}

/**
 * SidebarFooter — the identity strip pinned to the bottom of a navigation
 * column: who the surface is rendered for, then the status bar in a fixed
 * order — a call in progress and temporary marks at the left, then the phone,
 * bug report, theme, keep awake and Settings.
 *
 * Every affordance is optional, because the surfaces that use this differ in
 * what genuinely exists. A workspace with an account has a profile to open and may
 * have administration; a local machine-owned workspace has no account at all, so
 * it shows no identity either and its controls sit alone on the row. An absent
 * handler removes its control entirely instead of rendering a disabled one, so
 * there is no mode flag here and no control wired to nothing.
 *
 * The row is also the anchor for a panel one of its controls opens upward. A
 * 28px glyph in the middle of the row is far too narrow to hang a readable card
 * from — measured against the glyph, the card leaves the window — so
 * `.happy-sidebar-footer` is positioned and such a panel measures itself against
 * the footer's own gutters instead.
 */
export function SidebarFooter(props: SidebarFooterProps) {
    const name = props.name;
    const identity =
        name === undefined ? undefined : (
            <>
                <Avatar
                    aria-label={props.online ? t().shell.sidebarFooter.online({ name }) : name}
                    imageUrl={props.imageUrl}
                    initials={props.initials ?? ""}
                    online={props.online}
                    size="sm"
                    tone="brand"
                />
                <span className="happy-sidebar__profile-name">{name}</span>
            </>
        );
    return (
        <Box
            className={["happy-sidebar-footer", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="sidebar-footer"
            data-testid={props["data-testid"]}
            style={{
                display: "flex",
                alignItems: "center",
                gap: "4px",
                width: "100%",
                ...props.style,
            }}
        >
            {identity !== undefined ? (
                props.onProfileOpen ? (
                    <button
                        aria-label={t().shell.sidebarFooter.openProfile}
                        className="happy-sidebar__profile"
                        data-happy-desktop-ui="sidebar-profile"
                        onClick={props.onProfileOpen}
                        type="button"
                    >
                        {identity}
                    </button>
                ) : (
                    <span
                        className="happy-sidebar__profile happy-sidebar__profile--static"
                        data-happy-desktop-ui="sidebar-profile"
                    >
                        {identity}
                    </span>
                )
            ) : null}
            {props.call !== undefined ? (
                <span className="happy-sidebar__call" data-happy-desktop-ui="sidebar-call">
                    {props.call}
                </span>
            ) : null}
            {props.actions}
            {props.devMenu !== undefined ? (
                <span
                    className="happy-sidebar__dev-build"
                    data-happy-desktop-ui="sidebar-dev-build"
                >
                    {props.devMenu}
                </span>
            ) : null}
            {identity === undefined && props.devMenu === undefined ? (
                <span className="happy-sidebar__spacer" />
            ) : null}
            {props.voice}
            {props.bugReport}
            {props.theme ? (
                <span className="happy-sidebar-theme" data-happy-desktop-ui="sidebar-theme-menu">
                    <MenuButton
                        align="end"
                        icon={props.theme.appearance === "dark" ? "moon" : "sun"}
                        items={sidebarThemeOptions(
                            props.theme.supportedModes,
                            props.theme.themes,
                        ).map((option) => ({
                            kind: "item" as const,
                            id: option.mode,
                            label: option.label,
                            ...(option.mode === props.theme?.mode
                                ? { icon: "check" as const }
                                : {}),
                        }))}
                        label={t().shell.theme.title}
                        menuLabel={t().shell.theme.title}
                        menuWidth={160}
                        onSelect={(id) => {
                            const option = sidebarThemeOptions(
                                props.theme?.supportedModes,
                                props.theme?.themes,
                            ).find((entry) => entry.mode === id);
                            if (option) props.theme?.onModeSelect(option.mode);
                        }}
                        overlay
                        placement="above"
                    />
                </span>
            ) : null}
            {props.keepAwake ? (
                <SidebarKeepAwakeMenu
                    active={props.keepAwake.active}
                    mode={props.keepAwake.mode}
                    onModeSelect={props.keepAwake.onModeSelect}
                />
            ) : null}
            {props.onAdminOpen ? (
                <Button
                    aria-label={props.adminLabel ?? t().shell.sidebarFooter.administration}
                    icon="settings"
                    iconOnly
                    onClick={props.onAdminOpen}
                    size="small"
                    variant="ghost"
                />
            ) : null}
            {props.onSettingsOpen ? (
                <Button
                    aria-label={props.settingsLabel ?? t().common.word.settings}
                    icon="settings"
                    iconOnly
                    onClick={props.onSettingsOpen}
                    size="small"
                    variant="ghost"
                />
            ) : null}
        </Box>
    );
}
