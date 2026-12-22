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
