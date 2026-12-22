import { useState } from "react";
import {
    happyMessagingChannelNameNormalize,
    HAPPY_MESSAGING_DM_PEOPLE_LIMIT,
    HAPPY_MESSAGING_TOPIC_LIMIT,
    type HappyMessagingChannel,
    type HappyMessagingChannelDraft,
    type HappyMessagingChannelId,
    type HappyMessagingPerson,
    type HappyMessagingVisibility,
} from "happy-desktop-state";
import { Avatar } from "../../Avatar";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { Checkbox } from "../../Checkbox";
import { EmptyState } from "../../EmptyState";
import { Icon } from "../../Icon";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { SegmentedControl } from "../../SegmentedControl";
import { TextField } from "../../TextField";
import { SearchField } from "../../TitleBar";
import { initialsOf } from "../surfaces/surfacePresentation";
import { HappyMessagingPeoplePicker } from "./HappyMessagingPeoplePicker";
import { t } from "happy-desktop-i18n";

/** The tallest view a channel dialog shows: its form, or its full picker. */
const DIALOG_ANCHOR_HEIGHT = 560;

/** What each visibility means, said under the switch that picks it. */
export function happyMessagingVisibilityNote(visibility: HappyMessagingVisibility): string {
    const words = t().surfaces.messaging.visibility;
    return visibility === "private" ? words.privateNote : words.publicNote;
}

export function happyMessagingVisibilitySegments() {
    const words = t().surfaces.messaging.visibility;
    return [
        { value: "public", label: words.public, icon: "hash" as const },
        { value: "private", label: words.private, icon: "lock" as const },
    ];
}

export interface HappyMessagingChannelCreateDialogProps {
    /** Everyone who may be put in it at once: the people on the server but the reader. */
    readonly people: readonly HappyMessagingPerson[];
    /** The channel is being made. */
    readonly saving: boolean;
    /** Why the last try was refused, in the server's words. */
    readonly error?: string;
    onSubmit: (draft: HappyMessagingChannelDraft) => void;
    onClose: () => void;
}

/**
 * Makes a channel: its name, kept to `[a-z0-9_-]` as it is typed, an
 * optional topic, whether anyone may find it, and the people put in it at
 * once. The form is the dialog's own until it is submitted; the owner holds
 * whether it is being made and why it was refused.
 */
export function HappyMessagingChannelCreateDialog(props: HappyMessagingChannelCreateDialogProps) {
    const [name, setName] = useState("");
    const [topic, setTopic] = useState("");
    const [visibility, setVisibility] = useState<HappyMessagingVisibility>("public");
    const [query, setQuery] = useState("");
    const [selected, setSelected] = useState<readonly string[]>([]);
    const ready = name.replace(/-+$/u, "") !== "";
    const words = t().surfaces.messaging.form;
    const submit = () => {
        if (!ready || props.saving) return;
        props.onSubmit({ name, topic, visibility, userIds: selected });
    };
    return (
        <ModalOverlay onDismiss={props.saving ? undefined : props.onClose}>
            <Modal
                anchorHeight={DIALOG_ANCHOR_HEIGHT}
                busy={props.saving}
                data-testid="happy-messaging-channel-create"
                footer={
                    <Button disabled={!ready} loading={props.saving} onClick={submit}>
                        {t().common.action.create}
                    </Button>
                }
                frame="anchored"
                icon="hash"
                onClose={props.onClose}
                size="medium"
                title={words.newChannel}
            >
                <div className="happy-messaging-form" data-happy-desktop-ui="messaging-form">
                    {props.error ? (
                        <Banner title={words.notCreated} tone="danger">
                            {props.error}
                        </Banner>
                    ) : null}
                    <TextField
                        autoFocus
                        hint={words.nameHint}
                        label={t().common.word.name}
                        leadingIcon={visibility === "private" ? "lock" : "hash"}
                        onSubmit={submit}
                        onValueChange={(value) =>
                            setName(happyMessagingChannelNameNormalize(value))
                        }
                        placeholder={words.namePlaceholder}
                        value={name}
                    />
                    <TextField
                        label={words.topic}
                        onSubmit={submit}
                        onValueChange={(value) =>
                            setTopic(value.slice(0, HAPPY_MESSAGING_TOPIC_LIMIT))
                        }
                        placeholder={words.topicPlaceholderOptional}
                        value={topic}
                    />
                    <div className="happy-messaging-form__field">
                        <SegmentedControl
                            aria-label={words.whoCanFind}
                            fullWidth
                            onChange={(value) => setVisibility(value as HappyMessagingVisibility)}
                            segments={happyMessagingVisibilitySegments()}
                            size="small"
                            value={visibility}
                        />
                        <p className="happy-messaging-form__note">
                            {happyMessagingVisibilityNote(visibility)}
                        </p>
                    </div>
                    <div className="happy-messaging-form__field">
                        <span className="happy-messaging-form__label">{words.addPeople}</span>
                        <HappyMessagingPeoplePicker
                            disabled={props.saving}
                            none={words.nobodyElse}
                            onQueryChange={setQuery}
                            onToggle={(userId) =>
                                setSelected(
                                    selected.includes(userId)
                                        ? selected.filter((id) => id !== userId)
                                        : [...selected, userId],
                                )
                            }
                            people={props.people}
                            query={query}
                            selected={selected}
                        />
                    </div>
                </div>
            </Modal>
        </ModalOverlay>
    );
}

export interface HappyMessagingDmCreateDialogProps {
    /** Who the reader may message: the people on the server but themselves. */
    readonly people: readonly HappyMessagingPerson[];
    /** The conversation is being found or started. */
    readonly saving: boolean;
    readonly error?: string;
    onSubmit: (userIds: readonly string[]) => void;
    onClose: () => void;
}

/**
 * Starts a direct message, or opens the one already there with exactly the
 * people picked: one to eight others besides the reader.
 */
export function HappyMessagingDmCreateDialog(props: HappyMessagingDmCreateDialogProps) {
    const [query, setQuery] = useState("");
    const [selected, setSelected] = useState<readonly string[]>([]);
    const limit = HAPPY_MESSAGING_DM_PEOPLE_LIMIT - 1;
    const words = t().surfaces.messaging.form;
    const submit = () => {
        if (selected.length === 0 || props.saving) return;
        props.onSubmit(selected);
    };
    return (
        <ModalOverlay onDismiss={props.saving ? undefined : props.onClose}>
            <Modal
                anchorHeight={DIALOG_ANCHOR_HEIGHT}
                busy={props.saving}
                data-testid="happy-messaging-dm-create"
                footer={
                    <Button
                        disabled={selected.length === 0}
                        loading={props.saving}
                        onClick={submit}
                    >
                        {words.message}
                    </Button>
                }
                frame="anchored"
                icon="compose"
                onClose={props.onClose}
                size="medium"
                title={words.newMessage}
            >
                <div className="happy-messaging-form" data-happy-desktop-ui="messaging-form">
                    {props.error ? (
                        <Banner title={words.notStarted} tone="danger">
                            {props.error}
                        </Banner>
                    ) : null}
                    <p className="happy-messaging-form__note">{words.dmNote({ count: limit })}</p>
                    <HappyMessagingPeoplePicker
                        disabled={props.saving}
                        full={selected.length >= limit}
                        none={words.nobodyElse}
                        onQueryChange={setQuery}
                        onToggle={(userId) =>
                            setSelected(
                                selected.includes(userId)
                                    ? selected.filter((id) => id !== userId)
                                    : [...selected, userId],
                            )
                        }
                        people={props.people}
                        query={query}
                        selected={selected}
                    />
                </div>
            </Modal>
        </ModalOverlay>
    );
}

export interface HappyMessagingBrowseDialogProps {
    /** `loading` until the public channels have been read once. */
    readonly status: "loading" | "ready";
    /** Public channels the reader is not in. */
    readonly channels: readonly HappyMessagingChannel[];
    /** Channels the reader is in and hid from the sidebar, listed first to show again. */
    readonly hidden?: readonly HappyMessagingChannel[];
    /** Joins asked for and not answered yet. */
    readonly joining: readonly HappyMessagingChannelId[];
    readonly error?: string;
    onJoin: (channelId: HappyMessagingChannelId) => void;
    /** Puts a hidden channel back in the sidebar. */
    onShow?: (channelId: HappyMessagingChannelId) => void;
    onClose: () => void;
}

/** How many people a channel holds, in words. */
export function happyMessagingMemberCountText(count: number): string {
    return t().surfaces.messaging.members({ count });
}

/**
 * The public channels the reader is not in yet, to find one by name or
 * topic and join it. A joined channel leaves the list and opens. Channels
 * the reader hid from the sidebar lead the list, to show again.
 */
export function HappyMessagingBrowseDialog(props: HappyMessagingBrowseDialogProps) {
    const [query, setQuery] = useState("");
    const needle = query.trim().toLowerCase();
    const hidden = props.hidden ?? [];
    const hiddenIds = new Set(hidden.map((channel) => channel.id));
    const words = t().surfaces.messaging.browse;
    const shown = [...hidden, ...props.channels].filter(
        (channel) =>
            needle === "" ||
            (channel.name ?? "").includes(needle) ||
            channel.topic.toLowerCase().includes(needle),
    );
    return (
        <ModalOverlay onDismiss={props.onClose}>
            <Modal
                anchorHeight={DIALOG_ANCHOR_HEIGHT}
                data-testid="happy-messaging-browse"
                frame="anchored"
                icon="hash"
                onClose={props.onClose}
                size="medium"
                subheader={
                    <div className="happy-messaging-picker__search">
                        <SearchField
                            onChange={setQuery}
                            placeholder={words.search}
                            shortcutHint={false}
                            value={query}
                        />
                    </div>
                }
                title={words.title}
            >
                <div className="happy-messaging-form" data-happy-desktop-ui="messaging-form">
                    {props.error ? (
                        <Banner title={words.notJoined} tone="danger">
                            {props.error}
                        </Banner>
                    ) : null}
                    {props.status === "loading" ? null : shown.length === 0 ? (
                        <EmptyState
                            description={
                                props.channels.length + hidden.length === 0
                                    ? words.allJoined
                                    : words.noMatch({ query: query.trim() })
                            }
                            icon="hash"
                            size="panel"
                            title={words.emptyTitle}
                        />
                    ) : (
                        <div className="happy-messaging-browse__rows">
                            {shown.map((channel) => (
                                <div
                                    className="happy-messaging-browse__row"
                                    data-happy-desktop-ui="messaging-browse-row"
                                    key={channel.id}
                                >
                                    <span className="happy-messaging-browse__mark">
                                        <Icon
                                            name={
                                                channel.visibility === "private" ? "lock" : "hash"
                                            }
                                            size={16}
                                        />
                                    </span>
                                    <span className="happy-messaging-browse__text">
                                        <span className="happy-messaging-browse__name">
                                            {channel.name}
                                        </span>
                                        <span className="happy-messaging-browse__meta">
                                            {channel.topic === ""
                                                ? happyMessagingMemberCountText(channel.memberCount)
                                                : words.membersAndTopic({
                                                      members: happyMessagingMemberCountText(
                                                          channel.memberCount,
                                                      ),
                                                      topic: channel.topic,
                                                  })}
                                        </span>
                                    </span>
                                    {hiddenIds.has(channel.id) ? (
                                        <Button
                                            onClick={() => props.onShow?.(channel.id)}
                                            size="small"
                                            variant="secondary"
                                        >
                                            {words.show}
                                        </Button>
                                    ) : (
                                        <Button
                                            loading={props.joining.includes(channel.id)}
                                            onClick={() => props.onJoin(channel.id)}
                                            size="small"
                                            variant="secondary"
                                        >
                                            {words.join}
                                        </Button>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </Modal>
        </ModalOverlay>
    );
}

/** A chat a message can be forwarded to, as the picker lists it. */
export interface HappyMessagingForwardChat {
    readonly id: HappyMessagingChannelId;
    /** A channel's name without its `#`, or the people in a direct message. */
    readonly title: string;
    readonly kind: "channel" | "private" | "dm";
    /** A channel's own icon, or the face of the one other person. */
    readonly imageUrl?: string;
}

export interface HappyMessagingForwardDialogProps {
    /** Every chat the reader may write in, in the order to list them. */
    readonly chats: readonly HappyMessagingForwardChat[];
    /** `sent` for the moment between the last chat having it and the dialog closing. */
    readonly status: "picking" | "sending" | "sent";
    /** Chats that have it already, after a try that reached only some. */
    readonly sent: readonly HappyMessagingChannelId[];
    /** The comment went out with an earlier try, and no longer changes. */
    readonly commentHeld: boolean;
    /** Which chats the last try did not reach, and why. */
    readonly error?: string;
    onSubmit: (channelIds: readonly HappyMessagingChannelId[], comment: string) => void;
    onClose: () => void;
}

/**
 * Picks the chats a message is forwarded to, any number of them, with a
 * message of the reader's own to go before it. Chats a try did not reach stay
 * picked to send again; those that have it stay ticked and locked.
 */
export function HappyMessagingForwardDialog(props: HappyMessagingForwardDialogProps) {
    const [query, setQuery] = useState("");
    const [comment, setComment] = useState("");
    const [selected, setSelected] = useState<readonly HappyMessagingChannelId[]>([]);
    const words = t().surfaces.messaging.forward;
    const needle = query.trim().replace(/^#/u, "").toLowerCase();
    const shown = props.chats.filter((chat) => chat.title.toLowerCase().includes(needle));
    const picking = props.status === "picking";
    const waiting = selected.filter((id) => !props.sent.includes(id));
    const submit = () => {
        if (waiting.length === 0 || !picking) return;
        props.onSubmit(waiting, comment);
    };
    const toggle = (id: HappyMessagingChannelId) =>
        setSelected(
            selected.includes(id) ? selected.filter((held) => held !== id) : [...selected, id],
        );
    return (
        <ModalOverlay onDismiss={props.status === "sending" ? undefined : props.onClose}>
            <Modal
                anchorHeight={DIALOG_ANCHOR_HEIGHT}
                busy={props.status === "sending"}
                data-testid="happy-messaging-forward"
                footer={
                    <>
                        {props.status === "sent" ? (
                            <span className="happy-messaging-forward__sent" role="status">
                                <Icon name="check" size={16} />
                                {words.sent}
                            </span>
                        ) : null}
                        <Button
                            disabled={waiting.length === 0 || props.status === "sent"}
                            loading={props.status === "sending"}
                            onClick={submit}
                        >
                            {words.submit}
                        </Button>
                    </>
                }
                frame="anchored"
                icon="forward"
                onClose={props.onClose}
                size="medium"
                subheader={
                    <div className="happy-messaging-forward__top">
                        <TextField
                            aria-label={words.comment}
                            disabled={!picking || props.commentHeld}
                            fullWidth
                            onSubmit={submit}
                            onValueChange={setComment}
                            placeholder={words.comment}
                            value={comment}
                        />
                        <div className="happy-messaging-picker__search">
                            <SearchField
                                autoFocus
                                onChange={setQuery}
                                placeholder={words.search}
                                shortcutHint={false}
                                value={query}
                            />
                        </div>
                    </div>
                }
                title={words.title}
            >
                <div className="happy-messaging-form" data-happy-desktop-ui="messaging-form">
                    {props.error ? <Banner tone="danger">{props.error}</Banner> : null}
                    {shown.length === 0 ? (
                        <div className="happy-messaging-picker__none">
                            {props.chats.length === 0
                                ? words.none
                                : words.noMatch({ query: query.trim() })}
                        </div>
                    ) : (
                        <div className="happy-messaging-picker__rows">
                            {shown.map((chat) => {
                                const sent = props.sent.includes(chat.id);
                                const picked = sent || selected.includes(chat.id);
                                const locked = sent || !picking;
                                return (
                                    <div
                                        className="happy-messaging-picker__row"
                                        data-happy-desktop-ui="messaging-forward-row"
                                        data-picked={picked ? "" : undefined}
                                        key={chat.id}
                                    >
                                        <Checkbox
                                            aria-label={chat.title}
                                            checked={picked}
                                            disabled={locked}
                                            onChange={() => toggle(chat.id)}
                                        />
                                        <button
                                            className="happy-messaging-picker__label"
                                            disabled={locked}
                                            onClick={() => toggle(chat.id)}
                                            tabIndex={-1}
                                            type="button"
                                        >
                                            {chat.kind === "dm" || chat.imageUrl ? (
                                                <Avatar
                                                    initials={initialsOf(chat.title)}
                                                    placeholderSeed={chat.id}
                                                    size="sm"
                                                    {...(chat.imageUrl
                                                        ? { imageUrl: chat.imageUrl }
                                                        : {})}
                                                />
                                            ) : (
                                                <span className="happy-messaging-forward__mark">
                                                    <Icon
                                                        name={
                                                            chat.kind === "private"
                                                                ? "lock"
                                                                : "hash"
                                                        }
                                                        size={16}
                                                    />
                                                </span>
                                            )}
                                            <span className="happy-messaging-picker__name">
                                                {chat.title}
                                            </span>
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </Modal>
        </ModalOverlay>
    );
}
