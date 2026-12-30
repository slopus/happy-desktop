import type { CSSProperties } from "react";
import { Avatar } from "../../Avatar";
import { Button } from "../../Button";
import type { EntityIconTile } from "../../EntityIconImage";
import { EmptyState } from "../../EmptyState";
import { PanelHeader } from "../../PanelHeader";
import { PersonOpenButton } from "../../PersonOpen";
import { t } from "happy-desktop-i18n";

/** A quest on a Happy Cloud server, as its page draws it. */
export interface HappyAgentQuestView {
    readonly name: string;
    /** Its picture, or its icon's rendition with `imageTile`; absent without one. */
    readonly imageUrl?: string;
    /** The tile an icon is drawn on, for an `imageUrl` that is an entity icon. */
    readonly imageTile?: EntityIconTile;
    /** Who owns it, as the team roster names them; absent until known. */
    readonly owner?: { readonly userId: string; readonly name: string };
}

export interface HappyAgentQuestPageProps {
    /** The quest, or absent when the server has none by this address. */
    quest?: HappyAgentQuestView;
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
 * HappyAgentQuestPage — one quest on a Happy Cloud server, which
 * agents make. Its header band carries its face, its name and who owns it;
 * the body is empty for now and says so.
 */
export function HappyAgentQuestPage(props: HappyAgentQuestPageProps) {
    const words = t().app.quests;
    const quest = props.quest;
    // The owner's name reads around the button, wherever the language puts it.
    const [ownerBefore, ownerAfter = ""] = words.ownedBy({ name: "\u0000" }).split("\u0000");
    return (
        <div
            className={["happy-quest", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="happy-quest"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <PanelHeader
                className="happy-quest__header"
                title={
                    quest ? (
                        <div className="happy-quest__lead">
                            <Avatar
                                aria-hidden="true"
                                className="happy-quest__avatar"
                                {...(quest.imageUrl ? { imageUrl: quest.imageUrl } : {})}
                                {...(quest.imageTile ? { imageTile: quest.imageTile } : {})}
                                {...(quest.imageUrl || quest.imageTile
                                    ? {}
                                    : { icon: "folder" as const })}
                                initials=""
                                size="xs"
                                type="agent"
                            />
                            <h1 className="happy-quest__title">{quest.name}</h1>
                            {quest.owner ? (
                                <>
                                    <span aria-hidden="true" className="happy-quest__dot" />
                                    <span className="happy-quest__owner">
                                        {ownerBefore}
                                        <PersonOpenButton
                                            name={quest.owner.name}
                                            userId={quest.owner.userId}
                                            variant="text"
                                        >
                                            {quest.owner.name}
                                        </PersonOpenButton>
                                        {ownerAfter}
                                    </span>
                                </>
                            ) : null}
                        </div>
                    ) : (
                        <div className="happy-quest__lead" />
                    )
                }
                trailing={
                    quest && props.onEdit ? (
                        <Button
                            aria-label={t().app.menu.edit}
                            data-testid="happy-quest-edit"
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
            <div className="happy-quest__body">
                {props.loading ? null : quest ? (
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
