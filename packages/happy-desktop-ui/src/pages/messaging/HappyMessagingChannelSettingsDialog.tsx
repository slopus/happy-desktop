import { useState } from "react";
import {
    happyMessagingChannelNameNormalize,
    HAPPY_MESSAGING_TOPIC_LIMIT,
    type HappyMessagingChannel,
    type HappyMessagingMember,
    type HappyMessagingPerson,
    type HappyMessagingSettingsView,
    type HappyMessagingVisibility,
} from "happy-desktop-state";
import { Avatar } from "../../Avatar";
import { Badge } from "../../Badge";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { SegmentedControl } from "../../SegmentedControl";
import { TextField } from "../../TextField";
import { initialsOf } from "../surfaces/surfacePresentation";
import {
    happyMessagingVisibilityNote,
    happyMessagingVisibilitySegments,
} from "./HappyMessagingDialogs";
import { HappyMessagingPeoplePicker } from "./HappyMessagingPeoplePicker";
import { compareText, t } from "happy-desktop-i18n";

/** The tallest view the settings show: the full member list or picker. */
const SETTINGS_ANCHOR_HEIGHT = 600;

/** What the About view saves: each field the reader changed. */
export interface HappyMessagingChannelSettingsChange {
    readonly name?: string;
    readonly topic?: string;
    readonly visibility?: HappyMessagingVisibility;
}

export interface HappyMessagingChannelSettingsDialogProps {
    readonly channel: HappyMessagingChannel;
    readonly members: readonly HappyMessagingMember[];
    readonly people: ReadonlyMap<string, HappyMessagingPerson>;
    readonly viewerId?: string;
    /** Whether the reader may rename, change, and archive it, and take people out. */
    readonly admin: boolean;
    readonly view: HappyMessagingSettingsView;
    /** A change is on its way to the server. */
    readonly saving: boolean;
    readonly error?: string;
    onViewChange: (view: HappyMessagingSettingsView) => void;
    onSave: (change: HappyMessagingChannelSettingsChange) => void;
    onArchive: () => void;
    onMembersAdd: (userIds: readonly string[]) => void;
    onMemberRemove: (userId: string) => void;
    /** Opens a member's profile from their row; absent, rows open nothing. */
    onMemberOpen?: (userId: string) => void;
    onClose: () => void;
}

/**
 * One channel's settings in one card: About (its name, topic, and who can
 * find it, and archiving it) and Members (who is in it, taking people out,
 * and adding people, which opens in the same card with a way back). Only a
 * channel's admins change About; anyone in it may add people.
 */
export function HappyMessagingChannelSettingsDialog(
    props: HappyMessagingChannelSettingsDialogProps,
) {
    const channel = props.channel;
    // Only what the reader changed is held here. Every other field follows the
    // channel, so saving one never puts back what someone else changed meanwhile.
    const [draft, setDraft] = useState<HappyMessagingChannelSettingsChange>({});
    const name = draft.name ?? channel.name ?? "";
    const topic = draft.topic ?? channel.topic;
    const visibility = draft.visibility ?? channel.visibility;
    const edit = (change: HappyMessagingChannelSettingsChange) =>
        setDraft((held) => ({ ...held, ...change }));
    const [archiving, setArchiving] = useState(false);
    const [query, setQuery] = useState("");
    const [selected, setSelected] = useState<readonly string[]>([]);
    const change: HappyMessagingChannelSettingsChange = {
        ...(name.replace(/-+$/u, "") !== (channel.name ?? "") ? { name } : {}),
        ...(topic.trim() !== channel.topic ? { topic } : {}),
        ...(visibility !== channel.visibility ? { visibility } : {}),
    };
    const changed = Object.keys(change).length > 0;
    const inChannel = new Set(props.members.map((member) => member.userId));
    const candidates = [...props.people.values()]
        .filter((person) => !inChannel.has(person.id))
        .sort((left, right) => compareText(left.name, right.name));
    const title = `#${channel.name ?? ""}`;
    const words = t().surfaces.messaging.form;
    const settingsWords = t().surfaces.messaging.settings;
    const footer = () => {
        if (props.view === "add")
            return (
                <Button
                    disabled={selected.length === 0}
                    loading={props.saving}
                    onClick={() => props.onMembersAdd(selected)}
                >
                    {selected.length === 0
                        ? t().common.action.add
                        : settingsWords.addCount({ count: selected.length })}
                </Button>
            );
        if (props.view === "about" && archiving)
            return (
                <Button loading={props.saving} onClick={props.onArchive} variant="danger">
                    {settingsWords.archive}
                </Button>
            );
        if (props.view === "about" && props.admin)
            return (
                <Button
                    disabled={!changed || name.replace(/-+$/u, "") === ""}
                    loading={props.saving}
                    onClick={() => props.onSave(change)}
                >
                    {t().common.action.save}
                </Button>
            );
        return undefined;
    };
    const about = () =>
        archiving ? (
            <p className="happy-messaging-form__note">
                {settingsWords.archiveNote({ channel: channel.name ?? "" })}
            </p>
        ) : (
            <>
                <TextField
                    disabled={!props.admin || props.saving}
                    hint={words.nameHint}
                    label={t().common.word.name}
                    leadingIcon={visibility === "private" ? "lock" : "hash"}
                    onValueChange={(value) =>
                        edit({ name: happyMessagingChannelNameNormalize(value) })
                    }
                    value={name}
                />
                <TextField
                    disabled={!props.admin || props.saving}
                    label={words.topic}
                    onValueChange={(value) =>
                        edit({ topic: value.slice(0, HAPPY_MESSAGING_TOPIC_LIMIT) })
                    }
                    placeholder={words.topicPlaceholder}
                    value={topic}
                />
                <div className="happy-messaging-form__field">
                    <SegmentedControl
                        aria-label={words.whoCanFind}
                        disabled={!props.admin || props.saving}
                        fullWidth
                        onChange={(value) =>
                            edit({ visibility: value as HappyMessagingVisibility })
                        }
                        segments={happyMessagingVisibilitySegments()}
                        size="small"
                        value={visibility}
                    />
                    <p className="happy-messaging-form__note">
                        {happyMessagingVisibilityNote(visibility)}
                    </p>
                </div>
                {props.admin ? (
                    <div className="happy-messaging-form__group">
                        <span className="happy-messaging-form__label">
                            {settingsWords.archiveChannel}
                        </span>
                        <p className="happy-messaging-form__note">{settingsWords.archiveHint}</p>
                        <div className="happy-messaging-form__row">
                            <Button
                                disabled={props.saving}
                                icon="archive"
                                onClick={() => setArchiving(true)}
                                size="small"
                                variant="secondary"
                            >
                                {settingsWords.archiveChannel}
                            </Button>
                        </div>
                    </div>
                ) : (
                    <p className="happy-messaging-form__note">{settingsWords.adminsOnly}</p>
                )}
            </>
        );
    const members = () => (
        <>
            <div className="happy-messaging-form__row">
                <Button
                    icon="plus"
                    onClick={() => {
                        setQuery("");
                        setSelected([]);
                        props.onViewChange("add");
                    }}
                    size="small"
                    variant="secondary"
                >
                    {words.addPeople}
                </Button>
            </div>
            <div className="happy-messaging-members" data-happy-desktop-ui="messaging-members">
                {props.members.map((member) => {
                    const person = props.people.get(member.userId);
                    const personName = person?.name ?? t().surfaces.messaging.someone;
                    const self = member.userId === props.viewerId;
                    return (
                        <div
                            className="happy-messaging-members__row"
                            data-happy-desktop-ui="messaging-member"
                            key={member.userId}
                        >
                            {((identity) =>
                                props.onMemberOpen ? (
                                    <button
                                        aria-label={settingsWords.viewProfile({ name: personName })}
                                        className="happy-messaging-members__person"
                                        data-happy-desktop-ui="messaging-member-person"
                                        onClick={() => props.onMemberOpen?.(member.userId)}
                                        type="button"
                                    >
                                        {identity}
                                    </button>
                                ) : (
                                    identity
                                ))(
                                <>
                                    <Avatar
                                        initials={initialsOf(personName)}
                                        placeholderSeed={member.userId}
                                        size="sm"
                                        {...(person?.imageUrl ? { imageUrl: person.imageUrl } : {})}
                                    />
                                    <span className="happy-messaging-members__name">
                                        {self
                                            ? settingsWords.you({ name: personName })
                                            : personName}
                                    </span>
                                </>,
                            )}
                            {member.role === "admin" ? (
                                <Badge label={settingsWords.admin} variant="outline" />
                            ) : null}
                            {props.admin && !self ? (
                                <Button
                                    aria-label={settingsWords.remove({
                                        name: personName,
                                        channel: channel.name ?? "",
                                    })}
                                    disabled={props.saving}
                                    icon="close"
                                    iconOnly
                                    onClick={() => props.onMemberRemove(member.userId)}
                                    size="small"
                                    variant="ghost"
                                />
                            ) : null}
                        </div>
                    );
                })}
            </div>
        </>
    );
    const back =
        props.view === "add"
            ? () => props.onViewChange("members")
            : archiving
              ? () => setArchiving(false)
              : undefined;
    const content = footer();
    return (
        <ModalOverlay onDismiss={props.saving ? undefined : props.onClose}>
            <Modal
                anchorHeight={SETTINGS_ANCHOR_HEIGHT}
                busy={props.saving}
                data-testid="happy-messaging-channel-settings"
                {...(content === undefined ? {} : { footer: content })}
                frame="anchored"
                icon={channel.visibility === "private" ? "lock" : "hash"}
                {...(back === undefined ? {} : { onBack: back, backLabel: t().common.action.back })}
                onClose={props.onClose}
                size="medium"
                title={
                    props.view === "add"
                        ? settingsWords.addTitle({ channel: channel.name ?? "" })
                        : title
                }
            >
                <div className="happy-messaging-form" data-happy-desktop-ui="messaging-form">
                    {props.view === "add" || archiving ? null : (
                        <SegmentedControl
                            aria-label={t().common.word.settings}
                            fullWidth
                            onChange={(value) =>
                                props.onViewChange(value as HappyMessagingSettingsView)
                            }
                            segments={[
                                { value: "about", label: settingsWords.about },
                                {
                                    value: "members",
                                    label: settingsWords.membersTab({
                                        count: props.members.length,
                                    }),
                                },
                            ]}
                            size="small"
                            value={props.view}
                        />
                    )}
                    {props.error ? (
                        <Banner title={t().common.state.notSaved} tone="danger">
                            {props.error}
                        </Banner>
                    ) : null}
                    {props.view === "about" ? about() : null}
                    {props.view === "members" ? members() : null}
                    {props.view === "add" ? (
                        <HappyMessagingPeoplePicker
                            disabled={props.saving}
                            none={settingsWords.everyoneIn}
                            onQueryChange={setQuery}
                            onToggle={(userId) =>
                                setSelected(
                                    selected.includes(userId)
                                        ? selected.filter((id) => id !== userId)
                                        : [...selected, userId],
                                )
                            }
                            people={candidates}
                            query={query}
                            selected={selected}
                        />
                    ) : null}
                </div>
            </Modal>
        </ModalOverlay>
    );
}
