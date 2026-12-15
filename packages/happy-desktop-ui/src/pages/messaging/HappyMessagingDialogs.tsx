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
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { EmptyState } from "../../EmptyState";
import { Icon } from "../../Icon";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { SegmentedControl } from "../../SegmentedControl";
import { TextField } from "../../TextField";
import { SearchField } from "../../TitleBar";
import { HappyMessagingPeoplePicker } from "./HappyMessagingPeoplePicker";

/** The tallest view a channel dialog shows: its form, or its full picker. */
const DIALOG_ANCHOR_HEIGHT = 560;

/** What each visibility means, said under the switch that picks it. */
export const HAPPY_MESSAGING_VISIBILITY_NOTE: Record<HappyMessagingVisibility, string> = {
    public: "Anyone on the server can find it and join.",
    private: "Only the people in it can see it. Add people to let them in.",
};

export const HAPPY_MESSAGING_VISIBILITY_SEGMENTS = [
    { value: "public", label: "Public", icon: "hash" as const },
    { value: "private", label: "Private", icon: "lock" as const },
];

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
                        Create
                    </Button>
                }
                frame="anchored"
                icon="hash"
                onClose={props.onClose}
                size="medium"
                title="New channel"
            >
                <div className="happy-messaging-form" data-happy-desktop-ui="messaging-form">
                    {props.error ? (
                        <Banner title="Not created" tone="danger">
                            {props.error}
                        </Banner>
                    ) : null}
                    <TextField
                        autoFocus
                        hint="Lowercase letters, numbers, - and _."
                        label="Name"
                        leadingIcon={visibility === "private" ? "lock" : "hash"}
                        onSubmit={submit}
                        onValueChange={(value) =>
                            setName(happyMessagingChannelNameNormalize(value))
                        }
                        placeholder="plan-the-launch"
                        value={name}
                    />
                    <TextField
                        label="Topic"
                        onSubmit={submit}
                        onValueChange={(value) =>
                            setTopic(value.slice(0, HAPPY_MESSAGING_TOPIC_LIMIT))
                        }
                        placeholder="What it's about (optional)"
                        value={topic}
                    />
                    <div className="happy-messaging-form__field">
                        <SegmentedControl
                            aria-label="Who can find it"
                            fullWidth
                            onChange={(value) => setVisibility(value as HappyMessagingVisibility)}
                            segments={HAPPY_MESSAGING_VISIBILITY_SEGMENTS}
                            size="small"
                            value={visibility}
                        />
                        <p className="happy-messaging-form__note">
                            {HAPPY_MESSAGING_VISIBILITY_NOTE[visibility]}
                        </p>
                    </div>
                    <div className="happy-messaging-form__field">
                        <span className="happy-messaging-form__label">Add people</span>
                        <HappyMessagingPeoplePicker
                            disabled={props.saving}
                            none="Nobody else is on this server yet."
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
                        Message
                    </Button>
                }
                frame="anchored"
                icon="compose"
                onClose={props.onClose}
                size="medium"
                title="New message"
            >
                <div className="happy-messaging-form" data-happy-desktop-ui="messaging-form">
                    {props.error ? (
                        <Banner title="Not started" tone="danger">
                            {props.error}
                        </Banner>
                    ) : null}
                    <p className="happy-messaging-form__note">
                        {`Pick up to ${String(limit)} people. With the same people, the same conversation opens again.`}
                    </p>
                    <HappyMessagingPeoplePicker
                        disabled={props.saving}
                        full={selected.length >= limit}
                        none="Nobody else is on this server yet."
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
    return count === 1 ? "1 member" : `${String(count)} members`;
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
                            placeholder="Search channels"
                            shortcutHint={false}
                            value={query}
                        />
                    </div>
                }
                title="Browse channels"
            >
                <div className="happy-messaging-form" data-happy-desktop-ui="messaging-form">
                    {props.error ? (
                        <Banner title="Not joined" tone="danger">
                            {props.error}
                        </Banner>
                    ) : null}
                    {props.status === "loading" ? null : shown.length === 0 ? (
                        <EmptyState
                            description={
                                props.channels.length + hidden.length === 0
                                    ? "You're in every public channel here. Make a new one from the sidebar."
                                    : `No channel matches “${query.trim()}”.`
                            }
                            icon="hash"
                            size="panel"
                            title="No channels to join"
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
                                                : `${happyMessagingMemberCountText(channel.memberCount)} · ${channel.topic}`}
                                        </span>
                                    </span>
                                    {hiddenIds.has(channel.id) ? (
                                        <Button
                                            onClick={() => props.onShow?.(channel.id)}
                                            size="small"
                                            variant="secondary"
                                        >
                                            Show
                                        </Button>
                                    ) : (
                                        <Button
                                            loading={props.joining.includes(channel.id)}
                                            onClick={() => props.onJoin(channel.id)}
                                            size="small"
                                            variant="secondary"
                                        >
                                            Join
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
