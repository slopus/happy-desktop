import type { CSSProperties } from "react";
import { t } from "happy-desktop-i18n";
import { Avatar } from "../../Avatar";
import type { EntityIconTile } from "../../EntityIconImage";
import { PersonOpenButton } from "../../PersonOpen";

/** A quest on a Happy Cloud server, as it is drawn wherever it stands. */
export interface HappyAgentQuestView {
    readonly name: string;
    /** Its picture, or its icon's rendition with `imageTile`; absent without one. */
    readonly imageUrl?: string;
    /** The tile an icon is drawn on, for an `imageUrl` that is an entity icon. */
    readonly imageTile?: EntityIconTile;
    /** Who owns it, as the team roster names them; absent until known, and for one nobody owns. */
    readonly owner?: { readonly userId: string; readonly name: string };
}

export interface HappyAgentQuestCardProps {
    readonly quest: HappyAgentQuestView;
    /** The name is a placeholder, standing in until it has one. */
    readonly namePlaceholder?: boolean;
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
}

/**
 * HappyAgentQuestCard — what a quest shows in the centre of its tab: its
 * picture, its name and who owns it, in the middle of the room it is given.
 * Its name and picture are changed in the tab's header, as any task's are.
 */
export function HappyAgentQuestCard(props: HappyAgentQuestCardProps) {
    const { quest } = props;
    // The owner's name reads around the button, wherever the language puts it.
    const [before, after = ""] = t().app.quests.ownedBy({ name: "\u0000" }).split("\u0000");
    return (
        <div
            className={["happy-quest-card", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="happy-quest-card"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <div className="happy-quest-card__body">
                <Avatar
                    aria-hidden="true"
                    {...(quest.imageUrl ? { imageUrl: quest.imageUrl } : {})}
                    {...(quest.imageTile ? { imageTile: quest.imageTile } : {})}
                    {...(quest.imageUrl || quest.imageTile ? {} : { icon: "folder" as const })}
                    initials=""
                    size="lg"
                    type="agent"
                />
                <h2
                    className="happy-quest-card__name"
                    data-placeholder={props.namePlaceholder ? "" : undefined}
                >
                    {quest.name}
                </h2>
                {/* Held at its height until the owner is known. */}
                <p className="happy-quest-card__owner">
                    {quest.owner ? (
                        <>
                            {before}
                            <PersonOpenButton
                                name={quest.owner.name}
                                userId={quest.owner.userId}
                                variant="text"
                            >
                                {quest.owner.name}
                            </PersonOpenButton>
                            {after}
                        </>
                    ) : null}
                </p>
            </div>
        </div>
    );
}
