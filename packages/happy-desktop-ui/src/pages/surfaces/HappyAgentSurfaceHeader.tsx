import { PersonOpenButton } from "../../PersonOpen";
import type { ReactNode } from "react";
import { Badge } from "../../Badge";
import { Button } from "../../Button";
import { PanelHeader } from "../../PanelHeader";
import { SurfaceMemberStack, type HappyAgentSurfaceView } from "./surfacePresentation";
import { t } from "happy-desktop-i18n";

export interface HappyAgentSurfaceHeaderProps {
    surface: HappyAgentSurfaceView;
    /** The picture that stands before the name, where the page shows one. */
    mark?: ReactNode;
    /** What the Surface's own page offers in its header, before the faces. */
    actions?: ReactNode;
    /** The Surface's shared chat, opened beside it; absent for a type that has none. */
    chat?: HappyAgentSurfaceChatToggle;
    /** Whether the page is centred or across the whole pane; absent for a type that is neither. */
    width?: HappyAgentSurfaceWidthToggle;
    /** A word after the name for what is special about this Surface, such as the team's default vault. */
    marker?: string;
    /**
     * Who else is looking at the Surface, as a `ViewerStack`. It keeps one
     * width whoever is there, so the band lays out the same with nobody.
     */
    viewers?: ReactNode;
}

/**
 * Whether a Surface's page is centred on its reading column or laid across
 * the whole pane, and how to switch.
 */
export interface HappyAgentSurfaceWidthToggle {
    readonly expanded: boolean;
    readonly onToggle: () => void;
}

/** Whether a Surface's shared chat is open beside it, and how to open or close it. */
export interface HappyAgentSurfaceChatToggle {
    readonly open: boolean;
    readonly onToggle: () => void;
    /**
     * The chat's agent is working, whether or not the chat is open, so the
     * reader sees the work they asked for go on from the Surface itself.
     */
    readonly working?: boolean;
}

/**
 * The header band of one Surface, whatever its type: one line with its name,
 * who made it when that is known, and the faces of who is in it. Joining and
 * leaving belong to its row in the sidebar.
 *
 * Its name is centred in the band and its controls end on the band's far edge.
 *
 * It is the window's shared header band (`PanelHeader`), so it is a chat
 * header's height and the row the window is dragged by. Who made it is
 * secondary text, dropped first when the band is narrow.
 */
export function HappyAgentSurfaceHeader(props: HappyAgentSurfaceHeaderProps) {
    const creator = props.surface.creator;
    // An artifact, bot, or task was made elsewhere; who kept it here only added it.
    const kind = props.surface.type.kind;
    const words = t().surfaces.surface.header;
    // The credit reads around the creator's name, wherever the language puts it.
    const [creditBefore, creditAfter = ""] = (
        kind === "artifact" || kind === "bot" || kind === "task" ? words.addedBy : words.createdBy
    )({ name: "\u0000" }).split("\u0000");
    // A chat Surface is itself a chat among people, so the one with its agent
    // is named for the agent rather than as a second chat.
    const agentChat = kind === "chat";
    return (
        <PanelHeader
            className="happy-agent-surface-header"
            title={
                <div className="happy-agent-surface-header__lead">
                    {props.mark}
                    <h1 className="happy-agent-surface-header__title">{props.surface.name}</h1>
                    {props.marker ? (
                        <Badge
                            className="happy-agent-surface-header__marker"
                            label={props.marker}
                            variant="outline"
                        />
                    ) : null}
                    {creator ? (
                        <>
                            <span aria-hidden="true" className="happy-agent-surface-header__dot" />
                            <span className="happy-agent-surface-header__creator">
                                {creditBefore}
                                <PersonOpenButton
                                    name={creator.name}
                                    userId={creator.userId}
                                    variant="text"
                                >
                                    {creator.name}
                                </PersonOpenButton>
                                {creditAfter}
                            </span>
                        </>
                    ) : null}
                </div>
            }
            trailing={
                <>
                    {props.actions === undefined ? null : (
                        <div className="happy-agent-surface-header__actions">{props.actions}</div>
                    )}
                    {props.width ? (
                        <Button
                            aria-label={props.width.expanded ? words.centerPage : words.fullWidth}
                            aria-pressed={props.width.expanded}
                            className="happy-agent-surface-header__width"
                            data-testid="happy-agent-surface-width-toggle"
                            icon={props.width.expanded ? "width-center" : "width-expand"}
                            iconOnly
                            onClick={props.width.onToggle}
                            size="small"
                            title={props.width.expanded ? words.centerPage : words.fullWidth}
                            variant="ghost"
                        />
                    ) : null}
                    {props.viewers}
                    <SurfaceMemberStack members={props.surface.members} />
                    {/* At the edge the chat opens from. */}
                    {props.chat ? (
                        <Button
                            aria-pressed={props.chat.open}
                            className="happy-agent-surface-header__chat"
                            data-testid="happy-agent-surface-chat-toggle"
                            icon={agentChat ? "spark" : "chat"}
                            onClick={props.chat.onToggle}
                            size="small"
                            working={props.chat.working === true}
                            title={
                                props.chat.open
                                    ? words.closeChat
                                    : agentChat
                                      ? words.openAgentChat
                                      : words.openChat
                            }
                            variant="ghost"
                        >
                            {agentChat ? words.agent : words.chat}
                        </Button>
                    ) : null}
                </>
            }
        />
    );
}
