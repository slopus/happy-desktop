import type { CSSProperties } from "react";
import { Avatar } from "../../Avatar";
import { Button } from "../../Button";
import type { EntityIconTile } from "../../EntityIconImage";
import { EmptyState } from "../../EmptyState";
import { PanelHeader } from "../../PanelHeader";
import { PersonOpenButton } from "../../PersonOpen";
import { t } from "happy-desktop-i18n";

/** A project on a Happy Cloud server, as its page draws it. */
export interface HappyAgentServerProjectView {
    readonly name: string;
    /** Its picture, or its icon's rendition with `imageTile`; absent without one. */
    readonly imageUrl?: string;
    /** The tile an icon is drawn on, for an `imageUrl` that is an entity icon. */
    readonly imageTile?: EntityIconTile;
    /** Who owns it, as the team roster names them; absent until known. */
    readonly owner?: { readonly userId: string; readonly name: string };
}

export interface HappyAgentServerProjectPageProps {
    /** The project, or absent when the server has none by this address. */
    project?: HappyAgentServerProjectView;
    /** True before the first answer, so nothing is claimed early. */
    loading?: boolean;
    /**
     * Opens the picker of its name and icon where the header's Edit button
     * stands; absent for anyone but its owner, who sees no button.
     */
    onEdit?: (at: { readonly x: number; readonly y: number }) => void;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

/**
 * HappyAgentServerProjectPage — one project on a Happy Cloud server, which
 * agents make. Its header band carries its face, its name and who owns it;
 * the body is empty for now and says so.
 */
export function HappyAgentServerProjectPage(props: HappyAgentServerProjectPageProps) {
    const words = t().app.serverProjects;
    const project = props.project;
    // The owner's name reads around the button, wherever the language puts it.
    const [ownerBefore, ownerAfter = ""] = words.ownedBy({ name: "\u0000" }).split("\u0000");
    return (
        <div
            className={["happy-server-project", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="happy-server-project"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <PanelHeader
                className="happy-server-project__header"
                title={
                    project ? (
                        <div className="happy-server-project__lead">
                            <Avatar
                                aria-hidden="true"
                                className="happy-server-project__avatar"
                                {...(project.imageUrl ? { imageUrl: project.imageUrl } : {})}
                                {...(project.imageTile ? { imageTile: project.imageTile } : {})}
                                {...(project.imageUrl || project.imageTile
                                    ? {}
                                    : { icon: "folder" as const })}
                                initials=""
                                size="xs"
                                type="agent"
                            />
                            <h1 className="happy-server-project__title">{project.name}</h1>
                            {project.owner ? (
                                <>
                                    <span
                                        aria-hidden="true"
                                        className="happy-server-project__dot"
                                    />
                                    <span className="happy-server-project__owner">
                                        {ownerBefore}
                                        <PersonOpenButton
                                            name={project.owner.name}
                                            userId={project.owner.userId}
                                            variant="text"
                                        >
                                            {project.owner.name}
                                        </PersonOpenButton>
                                        {ownerAfter}
                                    </span>
                                </>
                            ) : null}
                        </div>
                    ) : (
                        <div className="happy-server-project__lead" />
                    )
                }
                trailing={
                    project && props.onEdit ? (
                        <Button
                            aria-label={t().app.menu.edit}
                            data-testid="happy-server-project-edit"
                            icon="edit"
                            iconOnly
                            onClick={(event) => {
                                const box = event.currentTarget.getBoundingClientRect();
                                props.onEdit?.({ x: box.left, y: box.bottom + 4 });
                            }}
                            size="small"
                            title={t().app.menu.edit}
                            variant="ghost"
                        />
                    ) : undefined
                }
            />
            <div className="happy-server-project__body">
                {props.loading ? null : project ? (
                    <EmptyState
                        description={words.emptyDescription}
                        icon="folder-open"
                        size="panel"
                        title={words.emptyTitle}
                    />
                ) : (
                    <EmptyState
                        description={words.missingDescription}
                        icon="folder"
                        size="panel"
                        title={words.missingTitle}
                    />
                )}
            </div>
        </div>
    );
}
