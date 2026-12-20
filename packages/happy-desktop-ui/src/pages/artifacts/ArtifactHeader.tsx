import type { ReactNode } from "react";
import { t } from "happy-desktop-i18n";
import { SegmentedControl, type SegmentedControlSegment } from "../../SegmentedControl";
import { PanelHeader } from "../../PanelHeader";
import { paneHeaderScrollWatch } from "../../PaneControls";

export interface ArtifactHeaderProps {
    /** Names the band for the shell's header lane rules. */
    className: string;
    title: string;
    /** What stands for the surface beside its title, such as an artifact's picture. */
    mark?: ReactNode;
    /** A short line beside the title: what the surface holds. */
    subtitle?: string;
    /** Controls at the trailing edge. */
    trailing?: ReactNode;
    /**
     * A slim toolbar for a surface drawn as a tab's content, under a strip
     * that is already the window's header row there.
     */
    compact?: boolean;
    /** The two collections kept together on servers with Spaces. */
    collection?: { value: "library" | "spaces"; onSwitch(): void };
    /** Two views of the same surface, switched where `collection` is: Activity's "For you" and "Everything". */
    views?: {
        readonly label: string;
        readonly value: string;
        readonly segments: readonly SegmentedControlSegment[];
        onChange(value: string): void;
    };
}

/**
 * The header band of an artifacts surface: its name centred across the band and
 * its controls at the far trailing edge. There is no Back here; the window's own
 * back and forward controls are always on screen.
 *
 * It is the window's shared header band (`PanelHeader`) rather than a surface
 * toolbar of its own, so it is exactly as tall as a chat's header — 56px, and
 * the 40px window-chrome row where the window draws its own title bar — it is
 * the row the window is dragged by, and its controls are carved out of that
 * row the same way every other header's are.
 *
 * Compact, it is a 36px toolbar instead: under a tab strip the strip is that
 * row, and a second band as tall as it would only push the artifact down. As
 * a pane header's bar under a strip does, it draws no line while the artifact
 * is at its top, and a hairline under it once the artifact is scrolled.
 */
export function ArtifactHeader(props: ArtifactHeaderProps) {
    const words = t().content.artifactHeader;
    const heading = (
        <div className="happy-agent-artifact-header__heading">
            {props.mark ? (
                <span className="happy-agent-artifact-header__mark-slot">{props.mark}</span>
            ) : null}
            <h1 className="happy-agent-artifact-header__title">{props.title}</h1>
            {props.subtitle ? (
                <span className="happy-agent-artifact-header__subtitle">{props.subtitle}</span>
            ) : null}
        </div>
    );
    const trailing = props.trailing ? (
        <div className="happy-agent-artifact-header__trailing">{props.trailing}</div>
    ) : null;
    if (props.compact)
        return (
            <div
                className={["happy-agent-artifact-header--compact", props.className].join(" ")}
                data-happy-desktop-ui="artifact-header-compact"
                ref={paneHeaderScrollWatch}
            >
                <div className="happy-panel-header__start" />
                <div className="happy-panel-header__title">{heading}</div>
                <div className="happy-panel-header__end">{trailing}</div>
            </div>
        );
    return (
        <PanelHeader className={props.className} title={heading} trailing={trailing}>
            {props.collection && (
                <SegmentedControl
                    aria-label={words.collection}
                    size="small"
                    segments={[
                        { value: "library", label: words.library },
                        { value: "spaces", label: words.spaces },
                    ]}
                    value={props.collection.value}
                    onChange={(value) => {
                        if (props.collection && value !== props.collection.value)
                            props.collection.onSwitch();
                    }}
                />
            )}
            {props.views && (
                <SegmentedControl
                    aria-label={props.views.label}
                    size="small"
                    segments={[...props.views.segments]}
                    value={props.views.value}
                    onChange={(value) => {
                        if (props.views && value !== props.views.value) props.views.onChange(value);
                    }}
                />
            )}
        </PanelHeader>
    );
}
