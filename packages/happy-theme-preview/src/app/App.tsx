import { useState } from "react";
import type { ContrastSummaryView } from "../core/audit";
import { paletteResolve } from "../core/palette";
import type { PanelInput, PreviewInput } from "../core/previewInput";
import { mockupRolesWithoutToken } from "../core/themeMap";
import type { Theme } from "../core/themeValidate";
import { AndroidPanel } from "./android/AndroidPanel";
import { DesktopPanel } from "./DesktopPanel";
import { IosPanel } from "./ios/IosPanel";
import { PastePanel } from "./PastePanel";

/** The frame `shot` captures: Desktop, iPhone and Android side by side, and the contrast summary. */
export function App(props: {
    input: PreviewInput;
    standalone: boolean;
    contrast?: ContrastSummaryView;
}) {
    const [input, setInput] = useState(props.input);
    return (
        <div className="preview">
            {props.standalone ? <PastePanel maps={input.maps} onInput={setInput} /> : null}
            <div className="preview__frame" data-preview-frame="">
                <div className="preview__row">
                    <section className="preview__panel">
                        <PanelLabel
                            input={input.panels.desktop}
                            platform="Desktop"
                            detail="happy-desktop-ui components"
                        />
                        <DesktopPanel theme={input.panels.desktop.theme} />
                    </section>
                    <div className="preview__side">
                        <ContrastSummary contrast={props.contrast} notes={input.notes} />
                        <KeyRoles
                            themes={Object.values(input.panels).map((panel) => panel.theme)}
                        />
                    </div>
                </div>
                <div className="preview__row">
                    <section className="preview__panel">
                        <PanelLabel
                            input={input.panels.ios}
                            platform="iPhone"
                            detail={mapDetail(input.maps.ios)}
                        />
                        <IosPanel map={input.maps.ios} theme={input.panels.ios.theme} />
                    </section>
                    <section className="preview__panel">
                        <PanelLabel
                            input={input.panels.android}
                            platform="Android"
                            detail={mapDetail(input.maps.android)}
                        />
                        <AndroidPanel input={input.panels.android} map={input.maps.android} />
                    </section>
                </div>
            </div>
        </div>
    );
}

function mapDetail(map: PreviewInput["maps"]["ios"]): string {
    const untokened = mockupRolesWithoutToken(map);
    return (
        `map ${map.source}` +
        (untokened.length > 0 ? ` · from the role, no app token yet: ${untokened.join(", ")}` : "")
    );
}

function PanelLabel(props: { platform: string; input: PanelInput; detail: string }) {
    const theme = props.input.theme;
    return (
        <div className="panel-label">
            <span className="panel-label__platform">{props.platform}</span>
            <span className="panel-label__theme">
                {theme.name}
                <span className="panel-label__quiet">
                    {" "}
                    {props.input.choice} · base {theme.base} · {Object.keys(theme.colors).length}{" "}
                    roles set
                </span>
            </span>
            <span className="panel-label__level">set by {props.input.level}</span>
            <span className="panel-label__quiet">{props.detail}</span>
        </div>
    );
}

/**
 * The contrast audit's summary, which `shot` measures before it takes the
 * picture: each screen's failures at the level, and the worst few.
 */
function ContrastSummary(props: {
    contrast: ContrastSummaryView | undefined;
    notes: readonly string[];
}) {
    const contrast = props.contrast;
    return (
        <aside className="contrast">
            <div className="contrast__title">
                Contrast ({contrast ? contrast.level : "not measured"})
            </div>
            {contrast ? null : (
                <div className="contrast__note">
                    Run <code>contrast</code> or <code>shot</code> to measure every screen.
                </div>
            )}
            {contrast?.screens.map((screen) => (
                <div className="contrast__panel" key={`${screen.platform}-${screen.screen}`}>
                    <div
                        className="contrast__panel-title"
                        data-pass={screen.themeFailures === 0 ? "" : undefined}
                    >
                        {screen.platform} {screen.screen}:{" "}
                        {screen.themeFailures === 0
                            ? `passes ${contrast.level}`
                            : `${screen.themeFailures} below ${contrast.level}`}
                        <span className="contrast__base">
                            {" "}
                            · AAA {screen.aaaFailures}
                            {screen.baseFailures > 0
                                ? ` · ${screen.baseFailures} in the base defaults`
                                : ""}
                        </span>
                    </div>
                    {screen.worst.map((failure) => (
                        <div className="contrast__failure" key={failure.number}>
                            <span
                                className="contrast__swatch"
                                style={{
                                    background: failure.background,
                                    color: failure.foreground,
                                }}
                            >
                                {failure.check === "text" ? "Aa" : "◼"}
                            </span>
                            <span className="contrast__failure-text">
                                {failure.number}. {failure.label} <b>{failure.ratio.toFixed(2)}</b>{" "}
                                &lt; {failure.minimum}
                            </span>
                        </div>
                    ))}
                </div>
            ))}
            {props.notes.length > 0 ? (
                <div className="contrast__notes">
                    <div className="contrast__panel-title">Notes</div>
                    {props.notes.slice(0, 8).map((note) => (
                        <div className="contrast__note" key={note}>
                            {note}
                        </div>
                    ))}
                    {props.notes.length > 8 ? (
                        <div className="contrast__note">…and {props.notes.length - 8} more</div>
                    ) : null}
                </div>
            ) : null}
        </aside>
    );
}

const KEY_ROLES = [
    "groupped-background",
    "surface",
    "surface-high",
    "surface-selected",
    "divider",
    "header-background",
    "text",
    "text-secondary",
    "text-link",
    "input-background",
    "user-message-background",
    "button-primary-background",
    "button-primary-tint",
    "composer-send-background",
    "diff-added-bg",
    "diff-removed-bg",
];

/** The roles that shape the look, for each distinct theme shown: set by the theme, or the base's default. */
function KeyRoles(props: { themes: readonly Theme[] }) {
    const themes = props.themes.filter(
        (theme, index) =>
            props.themes.findIndex(
                (other) => other.id === theme.id && other.name === theme.name,
            ) === index,
    );
    return (
        <aside className="roles">
            {themes.map((theme) => {
                const palette = paletteResolve(theme);
                return (
                    <div className="roles__theme" key={`${theme.id}:${theme.name}`}>
                        <div className="roles__title">
                            {theme.name}{" "}
                            <span className="roles__quiet">· solid ring = set by the theme</span>
                        </div>
                        <div className="roles__grid">
                            {KEY_ROLES.map((role) => (
                                <div className="roles__role" key={role}>
                                    <span
                                        className="roles__swatch"
                                        data-set={theme.colors[role] ? "" : undefined}
                                        style={{ background: palette[role] }}
                                    />
                                    <span className="roles__name">
                                        {role}
                                        <br />
                                        <span className="roles__quiet">{palette[role]}</span>
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                );
            })}
        </aside>
    );
}
