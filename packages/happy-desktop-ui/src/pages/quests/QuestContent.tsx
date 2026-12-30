import type { QuestAttachment, QuestAuthor, QuestNeeds, QuestNodeName } from "happy-desktop-state";
import { formatBytes, t } from "happy-desktop-i18n";
import type { ReactNode } from "react";
import { FileAttachment } from "../../FileAttachment";
import { Icon } from "../../Icon";
import { localAgoTime, localMoment } from "../../localTime";
import { renderMessageMarkdown } from "../../MessageMarkdown";
import { PersonOpenButton } from "../../PersonOpen";
import { thumbhashDataUrl } from "../../thumbhashDataUrl";
import { Ionicon } from "../../vectorIcons/VectorIcon";
import {
    questAuthorName,
    QuestFace,
    questNodeTitle,
    questPeopleNames,
    type QuestHost,
} from "./questPresentation";

/** What someone wrote, as Markdown, with its links opening as they do in a conversation. */
export function QuestMarkdown(props: { host: QuestHost; text: string }) {
    const { host } = props;
    if (props.text.trim() === "") return null;
    return (
        <div className="happy-quest-markdown happy-message__body--markdown">
            {renderMessageMarkdown(
                props.text,
                undefined,
                undefined,
                undefined,
                host.onLinkOpen,
                undefined,
                host.references,
                host.onFileLinkOpen,
            )}
        </div>
    );
}

/** The height every picture is shown at, and how wide or narrow one may be. */
const TILE_HEIGHT = 160;
const TILE_WIDTH_MOST = 320;
const TILE_WIDTH_LEAST = 72;

/** A tile's width from the picture's own shape, so its box is there before its bytes. */
function tileWidth(attachment: QuestAttachment): number {
    const { height, width } = attachment;
    if (width === undefined || height === undefined || width === 0 || height === 0)
        return (TILE_HEIGHT * 4) / 3;
    return Math.round(
        Math.min(TILE_WIDTH_MOST, Math.max(TILE_WIDTH_LEAST, (width / height) * TILE_HEIGHT)),
    );
}

/** Pictures and videos as themselves, and every other file by its name. */
export function QuestAttachments(props: {
    host: QuestHost;
    attachments: readonly QuestAttachment[];
}) {
    const { attachments, host } = props;
    if (attachments.length === 0) return null;
    const media = attachments.filter((one) => one.kind !== "file");
    const files = attachments.filter((one) => one.kind === "file");
    return (
        <div className="happy-quest-attachments">
            {media.map((one) => {
                const hash =
                    one.thumbhash === undefined ? undefined : thumbhashDataUrl(one.thumbhash);
                return (
                    <button
                        aria-label={one.name}
                        className="happy-quest-attachments__tile"
                        key={one.id}
                        onClick={() => host.onAttachmentOpen(one, media)}
                        style={{
                            width: tileWidth(one),
                            height: TILE_HEIGHT,
                            ...(hash === undefined ? {} : { backgroundImage: `url("${hash}")` }),
                        }}
                        title={one.name}
                        type="button"
                    >
                        {one.kind === "image" ? (
                            <img
                                alt=""
                                className="happy-quest-attachments__media"
                                draggable={false}
                                loading="lazy"
                                src={host.attachmentUrl(one.id)}
                            />
                        ) : (
                            <>
                                <video
                                    className="happy-quest-attachments__media"
                                    muted
                                    playsInline
                                    preload="metadata"
                                    src={host.attachmentUrl(one.id)}
                                    tabIndex={-1}
                                />
                                <span className="happy-quest-attachments__play">
                                    <Ionicon name="play" size={18} />
                                </span>
                            </>
                        )}
                    </button>
                );
            })}
            {files.map((one) => (
                <FileAttachment
                    key={one.id}
                    name={one.name}
                    onOpen={() => host.onAttachmentSave(one)}
                    size={formatBytes(one.size)}
                />
            ))}
        </div>
    );
}

/** Who wrote something: a person's name opens them, an agent's its conversation. */
export function QuestAuthorLine(props: { host: QuestHost; author: QuestAuthor }) {
    const { author, host } = props;
    const name = questAuthorName(host, author);
    if (author.hidden)
        return (
            <span className="happy-quest-author" data-hidden="">
                {name}
            </span>
        );
    if (author.kind === "user")
        return (
            <span className="happy-quest-author">
                <PersonOpenButton name={name} userId={author.id} variant="text">
                    {name}
                </PersonOpenButton>
            </span>
        );
    return (
        <span className="happy-quest-author">
            {host.onAgentOpen ? (
                <button
                    className="happy-quest-author__open"
                    onClick={() => host.onAgentOpen?.(author.id)}
                    title={t().quests.workers.open({ name })}
                    type="button"
                >
                    {name}
                </button>
            ) : (
                name
            )}
        </span>
    );
}

export function QuestAuthorFace(props: { host: QuestHost; author: QuestAuthor }) {
    return props.author.hidden ? (
        <span className="happy-quest-author__hidden">
            <Icon name="lock" size={12} />
        </span>
    ) : (
        <QuestFace actor={props.author} host={props.host} />
    );
}

/** How long ago, with the exact time under the pointer. */
export function QuestTime(props: { host: QuestHost; at: number }) {
    const { host, at } = props;
    return (
        <time
            className="happy-quest-time"
            dateTime={new Date(at).toISOString()}
            title={localMoment(at, host.now, host.zone)}
        >
            {localAgoTime(at, host.now, host.zone)}
        </time>
    );
}

/** The node something is about, where that is not the one shown. */
export function QuestNodeLink(props: {
    node: QuestNodeName;
    onOpen: (node: QuestNodeName) => void;
    children?: ReactNode;
}) {
    const title = questNodeTitle(props.node);
    return (
        <button
            className="happy-quest-link"
            onClick={() => props.onOpen(props.node)}
            title={title}
            type="button"
        >
            {props.children ?? title}
        </button>
    );
}

/** Whom a question asks, in words. */
export function questNeedsText(host: QuestHost, needs: QuestNeeds): string {
    const words = t().quests.needs;
    if (needs.kind === "human") return words.asksAnyone;
    return host.viewerId !== null && needs.userIds.includes(host.viewerId)
        ? words.asksYou
        : words.asks({ names: questPeopleNames(host, needs.userIds) });
}

/** Whether a question is one the reader may answer. */
export const questNeedsMe = (host: QuestHost, needs: QuestNeeds): boolean =>
    needs.kind === "human" || (host.viewerId !== null && needs.userIds.includes(host.viewerId));

/** A question's state: open and for the reader, open for others, or answered. */
export function QuestNeedsBadge(props: {
    host: QuestHost;
    needs: QuestNeeds | null;
    resolvedAt: number | null;
    resolvedBy: QuestAuthor | null;
}) {
    const { host, needs, resolvedAt, resolvedBy } = props;
    if (!needs) return null;
    const words = t().quests.needs;
    if (resolvedAt !== null)
        return (
            <span className="happy-quest-needs" data-state="answered">
                <Icon name="check" size={12} />
                {resolvedBy
                    ? words.answeredBy({ name: questAuthorName(host, resolvedBy) })
                    : words.answered}
            </span>
        );
    return (
        <span
            className="happy-quest-needs"
            data-state={questNeedsMe(host, needs) ? "mine" : "open"}
        >
            <Icon name="question" size={12} />
            {questNeedsText(host, needs)}
        </span>
    );
}
