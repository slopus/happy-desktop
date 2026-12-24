import type { EntityIconTile } from "../../EntityIconImage";
import { compareText, t } from "happy-desktop-i18n";
import { useState } from "react";
import { Avatar } from "../../Avatar";
import { Badge, CountBadge } from "../../Badge";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { CopyButton } from "../../CopyButton";
import { Icon } from "../../Icon";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { Spinner } from "../../Spinner";
import { TextField } from "../../TextField";
import { useGlide } from "../../useGlide";
import { HappyAgentSettingsGroup } from "./HappyAgentSettingsShell";
import {
    HappyAgentTeamsChoiceFields,
    type HappyAgentTeamChoiceRow,
} from "./HappyAgentTeamsSettings";

export interface HappyAgentMemberRow {
    readonly id: string;
    /** Their user, whose profile the row opens; absent before they sign in. */
    readonly userId?: string;
    readonly name: string;
    /** Their photo; without one the avatar wears the placeholder their ID picks. */
    readonly imageUrl?: string;
    /** The custom teams they are directly in. */
    readonly teams: readonly string[];
    readonly owner: boolean;
    /** Why the reader can't change their owner flag, such as being the last owner. */
    readonly ownerLocked?: string;
    /** When they joined, already worded. */
    readonly joined: string;
    readonly self: boolean;
    readonly saving: boolean;
    /** Why the last change or removal of this member was refused. */
    readonly refusal?: string;
}

/** A shared bot, in the server's Shared Bots team for as long as it is shared. */
export interface HappyAgentMemberBotRow {
    readonly id: string;
    readonly name: string;
    /** Its handle, without the `@`. */
    readonly username?: string;
    readonly imageUrl?: string;
    /** Says `imageUrl` is an icon, art or an emoji, drawn on its tile. */
    readonly imageTile?: EntityIconTile;
    /** Who made it, already worded. */
    readonly createdBy?: string;
}

/** Someone mirrored in from elsewhere, such as Slack or another Happy server, by a plugin. */
export interface HappyAgentExternalUserRow {
    readonly id: string;
    readonly name: string;
    /** Their handle where they come from, without the `@`. */
    readonly handle?: string;
    /** Where they come from, as the server names it: `slack`, `telegram`, `happy`… */
    readonly system: string;
    readonly imageUrl?: string;
    /** A disabled one is listed, dimmed, but in no team. */
    readonly disabled: boolean;
    /** A removal asked for and not yet answered. */
    readonly saving: boolean;
    /** Why the last removal was refused. */
    readonly refusal?: string;
}

const EXTERNAL_SYSTEM_LABELS: Readonly<Record<string, string>> = {
    slack: "Slack",
    telegram: "Telegram",
    discord: "Discord",
    happy: "Happy",
};

/** "Slack", "Telegram", "Discord" or "Happy"; any other system in its own words. */
export function happyAgentExternalSystemLabel(system: string): string {
    return EXTERNAL_SYSTEM_LABELS[system] ?? system;
}

/** What an invite gives whoever joins with it. */
export interface HappyAgentInviteGrantView {
    readonly teams: readonly string[];
    readonly owner: boolean;
}

/** Where an invite stands; only a pending one can be resent or revoked. */
export type HappyAgentInviteStatus = "pending" | "accepted" | "expired" | "revoked" | "exhausted";

export interface HappyAgentInviteRow {
    readonly id: string;
    /** The address an email invite went to; absent for a link. */
    readonly email?: string;
    readonly status: HappyAgentInviteStatus;
    /** How its last email went; absent for a link. */
    readonly delivery?: "sending" | "sent" | "failed";
    /** Its teams, sends, uses, acceptance and expiry, already worded. */
    readonly detail: string;
    /** A pending email invite sent too recently to send again yet. */
    readonly resendWaiting: boolean;
    readonly saving: boolean;
}

/**
 * What the invites dialog says about the last invite change: a link just
 * made, shown this once; an email just made and whether it went; or why a
 * create, resend or revoke was refused.
 */
export type HappyAgentInviteNoticeView =
    | {
          readonly type: "link";
          readonly link: string;
          /** Its teams and expiry, already worded. */
          readonly detail: string;
      }
    | {
          readonly type: "email";
          readonly id: string;
          readonly email: string;
          readonly delivery: "sent" | "failed";
          /** Its teams and expiry, already worded. */
          readonly detail: string;
          /** A resend asked for and not yet answered. */
          readonly saving: boolean;
      }
    | { readonly type: "refused"; readonly message: string };

/*
 * Wide enough for each label with the spinner beside it, so a button keeps its
 * box while it works and nothing next to it moves.
 */
const INVITE_SEND_BUTTON_WIDTH = 112;
const INVITE_LINK_BUTTON_WIDTH = 108;
const RESEND_BUTTON_WIDTH = 92;

/** The tallest view the invites dialog shows, so its top holds while it changes. */
const INVITES_ANCHOR_HEIGHT = 640;
/** The tallest view the member dialog shows: someone's teams on a server with several. */
const MEMBER_ANCHOR_HEIGHT = 560;

function inviteStatusLabels(): Record<HappyAgentInviteStatus, string> {
    const words = t().settingsGeneral.members;
    return {
        pending: words.pending,
        accepted: words.accepted,
        expired: words.expired,
        revoked: words.revoked,
        exhausted: words.usedUp,
    };
}

export interface HappyAgentMembersSettingsProps {
    readonly loading: boolean;
    readonly error?: string;
    /** The server's name, which leaving it names. */
    readonly serverName: string;
    readonly members: readonly HappyAgentMemberRow[];
    /** The server's shared bots; their section shows only when there are some. */
    readonly bots: readonly HappyAgentMemberBotRow[];
    /** The people mirrored in from elsewhere; their section shows only when there are some. */
    readonly externalUsers: readonly HappyAgentExternalUserRow[];
    /** The server's own teams, each locked where the reader may not give or take it. */
    readonly teams: readonly HappyAgentTeamChoiceRow[];
    readonly invites: readonly HappyAgentInviteRow[];
    /** Whether the reader may invite and remove people. */
    readonly manage: boolean;
    /** Whether the reader may put people in teams. */
    readonly manageTeams: boolean;
    /** Whether the reader is an owner, who alone may make another owner. */
    readonly owner: boolean;
    /** The address typed for the next email invite. */
    readonly inviteEmail: string;
    /** Which kind of invite is being made. */
    readonly inviteCreating?: "link" | "email";
    readonly inviteNotice?: HappyAgentInviteNoticeView;
    /** Whether the invites dialog starts open; it starts shut otherwise. */
    readonly defaultInvitesOpen?: boolean;
    /** The member whose dialog starts open, by ID. */
    readonly defaultMemberOpen?: string;
    /** Opens a member's profile; absent where there are no profiles. */
    onProfileOpen?: (userId: string) => void;
    /** Sets someone's custom teams and owner flag, as their dialog saved them. */
    onTeamsChange: (memberId: string, teams: readonly string[], owner: boolean) => void;
    onRemove: (memberId: string) => void;
    /** Opens a shared bot; absent where it can't be opened from here. */
    onBotOpen?: (botId: string) => void;
    /** Removes someone mirrored in from elsewhere; offered with `manage` only. */
    onExternalUserRemove: (externalUserId: string) => void;
    onInviteEmailChange: (value: string) => void;
    /** Emails an invite giving `grant` to the address typed in. */
    onInviteEmailCreate: (grant: HappyAgentInviteGrantView) => void;
    onInviteLinkCreate: (grant: HappyAgentInviteGrantView) => void;
    onInviteNoticeDismiss: () => void;
    onInviteResend: (inviteId: string) => void;
    onInviteRevoke: (inviteId: string) => void;
    /** Leaves the server; rejects with the reason to show. */
    onLeave: () => Promise<void>;
}

/** "Owner · Design, Finance", "Design", or "Member" for someone in no team of the server's own. */
function standingText(
    teams: readonly HappyAgentTeamChoiceRow[],
    grant: HappyAgentInviteGrantView,
): string {
    const words = t().settingsGeneral.members;
    const names = grant.teams.map((id) => teams.find((team) => team.id === id)?.name ?? id);
    return [
        ...(grant.owner ? [words.owner] : []),
        ...(names.length > 0
            ? [names.join(t().settingsGeneral.list.separator)]
            : grant.owner
              ? []
              : [words.member]),
    ].join(" · ");
}

/** By name, whatever its case; people who haven't signed in yet go last. */
function membersSorted(members: readonly HappyAgentMemberRow[]): HappyAgentMemberRow[] {
    return [...members].sort(
        (left, right) =>
            Number(left.userId === undefined) - Number(right.userId === undefined) ||
            compareText(left.name, right.name, { sensitivity: "base" }) ||
            left.id.localeCompare(right.id),
    );
}

/** By name, whatever its case; disabled ones go last. */
function externalUsersSorted(
    users: readonly HappyAgentExternalUserRow[],
): HappyAgentExternalUserRow[] {
    return [...users].sort(
        (left, right) =>
            Number(left.disabled) - Number(right.disabled) ||
            compareText(left.name, right.name, { sensitivity: "base" }) ||
            left.id.localeCompare(right.id),
    );
}

function initialOf(name: string): string {
    return name.slice(0, 1).toUpperCase();
}

const GRANT_MEMBER: HappyAgentInviteGrantView = { teams: [], owner: false };

/**
 * Settings › Members on a Happy Cloud server: who is on it, as a list of
 * people with their avatar, name and role, then its shared bots and the
 * people mirrored in from elsewhere, each in a section of its own that shows
 * only when it has someone. A person's teams and owner flag, and removing
 * them, open from their row in a dialog; invites live behind the Invites
 * button in a dialog of their own. Leaving the server sits under the lists.
 * Deleting it lives on Settings › Danger.
 */
export function HappyAgentMembersSettings(props: HappyAgentMembersSettingsProps) {
    const [inviteGrant, setInviteGrant] = useState(GRANT_MEMBER);
    const [invitesOpen, setInvitesOpen] = useState(props.defaultInvitesOpen ?? false);
    const [memberOpen, setMemberOpen] = useState(props.defaultMemberOpen);
    const [leaving, setLeaving] = useState(false);
    const [externalRemoving, setExternalRemoving] = useState<string | undefined>();
    const members = membersSorted(props.members);
    const externalUsers = externalUsersSorted(props.externalUsers);
    // What rows are on the page; when it changes, everything that moved glides.
    const rootRef = useGlide(
        [
            ...members.map((member) => member.id),
            ...props.bots.map((bot) => `bot:${bot.id}`),
            ...externalUsers.map((user) => `external:${user.id}`),
        ].join(),
    );
    const words = t().settingsGeneral.members;
    if (props.error)
        return (
            <Banner tone="danger" title={words.unavailable}>
                {props.error}
            </Banner>
        );
    if (props.loading)
        return (
            <Box className="happy-agent-settings__pending">
                <Spinner size={16} />
                <span>{words.reading}</span>
            </Box>
        );
    // Teams change with `teams.manage`, the owner flag only for an owner, and
    // removing someone with `members.manage`.
    const changeable = props.manage || props.manageTeams || props.owner;
    const pending = props.invites.filter((invite) => invite.status === "pending").length;
    const opened = members.find((member) => member.id === memberOpen);
    // Someone who left, or was removed, while their dialog was open: it closes.
    if (memberOpen !== undefined && opened === undefined) setMemberOpen(undefined);
    // What the next invite gives, kept to what the reader may still give.
    const grant: HappyAgentInviteGrantView = {
        owner: props.owner && inviteGrant.owner,
        teams: inviteGrant.teams.filter((id) =>
            props.teams.some((team) => team.id === id && team.locked === undefined),
        ),
    };
    const count = words.people({ count: members.length });
    const removing = props.manage
        ? externalUsers.find((user) => user.id === externalRemoving)
        : undefined;
    // Someone removed elsewhere while their removal was being confirmed: it closes.
    if (externalRemoving !== undefined && removing === undefined) setExternalRemoving(undefined);
    return (
        <div className="happy-agent-members" ref={rootRef}>
            <section className="happy-agent-settings__section">
                <Box className="happy-agent-members__heading">
                    {/* The window's header already says Members; the list's own heading counts them. */}
                    <Box className="happy-agent-settings__section-heading happy-agent-members__title">
                        <h2 className="happy-agent-settings__section-title">{count}</h2>
                    </Box>
                    {props.manage ? (
                        <Button
                            aria-label={
                                pending === 0
                                    ? words.invites
                                    : words.invitesPending({ count: pending })
                            }
                            className="happy-agent-members__invites"
                            data-happy-desktop-ui="happy-agent-members-invites"
                            onClick={() => setInvitesOpen(true)}
                            size="small"
                            variant="secondary"
                        >
                            {words.invites}
                            {pending === 0 ? null : <CountBadge count={pending} tone="neutral" />}
                        </Button>
                    ) : null}
                </Box>
                <HappyAgentSettingsGroup>
                    <Box
                        className="happy-agent-members__list"
                        data-happy-desktop-ui="happy-agent-members-list"
                    >
                        {members.map((member) => {
                            const manageable = changeable && !member.self;
                            const profile =
                                member.userId !== undefined && props.onProfileOpen
                                    ? member.userId
                                    : undefined;
                            return (
                                <HappyAgentMemberItem
                                    key={member.id}
                                    member={member}
                                    standing={standingText(props.teams, member)}
                                    {...(manageable
                                        ? { onOpen: () => setMemberOpen(member.id) }
                                        : profile !== undefined
                                          ? { onOpen: () => props.onProfileOpen?.(profile) }
                                          : {})}
                                />
                            );
                        })}
                    </Box>
                </HappyAgentSettingsGroup>
            </section>
            {props.bots.length === 0 ? null : (
                <section className="happy-agent-settings__section" data-glide-key="bots">
                    <Box className="happy-agent-settings__section-heading">
                        <h2 className="happy-agent-settings__section-title">
                            {words.sharedBots({ count: props.bots.length })}
                        </h2>
                    </Box>
                    <HappyAgentSettingsGroup>
                        <Box
                            className="happy-agent-members__list"
                            data-happy-desktop-ui="happy-agent-members-bots"
                        >
                            {props.bots.map((bot) => (
                                <HappyAgentMemberBotItem
                                    bot={bot}
                                    key={bot.id}
                                    {...(props.onBotOpen
                                        ? { onOpen: () => props.onBotOpen?.(bot.id) }
                                        : {})}
                                />
                            ))}
                        </Box>
                    </HappyAgentSettingsGroup>
                </section>
            )}
            {externalUsers.length === 0 ? null : (
                <section className="happy-agent-settings__section" data-glide-key="external-users">
                    <Box className="happy-agent-settings__section-heading">
                        <h2 className="happy-agent-settings__section-title">
                            {words.externalUsers({ count: externalUsers.length })}
                        </h2>
                    </Box>
                    <HappyAgentSettingsGroup>
                        <Box
                            className="happy-agent-members__list"
                            data-happy-desktop-ui="happy-agent-members-external-users"
                        >
                            {externalUsers.map((user) => (
                                <HappyAgentExternalUserItem
                                    key={user.id}
                                    user={user}
                                    {...(props.manage
                                        ? { onRemove: () => setExternalRemoving(user.id) }
                                        : {})}
                                />
                            ))}
                        </Box>
                    </HappyAgentSettingsGroup>
                </section>
            )}
            <Box className="happy-agent-members__leave" data-glide-key="leave">
                <Button onClick={() => setLeaving(true)} size="small" variant="ghost">
                    {words.leave}
                </Button>
            </Box>
            {opened ? (
                <HappyAgentMemberDialog
                    key={opened.id}
                    member={opened}
                    onClose={() => setMemberOpen(undefined)}
                    {...(opened.userId !== undefined && props.onProfileOpen
                        ? {
                              onProfileOpen: () => {
                                  setMemberOpen(undefined);
                                  props.onProfileOpen?.(opened.userId!);
                              },
                          }
                        : {})}
                    onRemove={() => props.onRemove(opened.id)}
                    onSave={(teams, owner) => props.onTeamsChange(opened.id, teams, owner)}
                    {...(props.owner
                        ? opened.ownerLocked === undefined
                            ? {}
                            : { ownerLocked: opened.ownerLocked }
                        : { ownerLocked: words.ownerOnlyFlag })}
                    removable={props.manage && (props.owner || !opened.owner)}
                    standing={standingText(props.teams, opened)}
                    teams={
                        props.manageTeams
                            ? props.teams
                            : props.teams.map((team) => ({
                                  ...team,
                                  locked: words.teamsLocked,
                              }))
                    }
                />
            ) : null}
            {invitesOpen && props.manage ? (
                <HappyAgentInvitesDialog
                    grant={grant}
                    inviteEmail={props.inviteEmail}
                    {...(props.inviteCreating ? { inviteCreating: props.inviteCreating } : {})}
                    {...(props.inviteNotice ? { inviteNotice: props.inviteNotice } : {})}
                    invites={props.invites}
                    onClose={() => setInvitesOpen(false)}
                    onGrantChange={setInviteGrant}
                    onInviteEmailChange={props.onInviteEmailChange}
                    onInviteEmailCreate={props.onInviteEmailCreate}
                    onInviteLinkCreate={props.onInviteLinkCreate}
                    onInviteNoticeDismiss={props.onInviteNoticeDismiss}
                    onInviteResend={props.onInviteResend}
                    onInviteRevoke={props.onInviteRevoke}
                    {...(props.owner ? {} : { ownerLocked: words.ownerOnlyInvite })}
                    teams={props.teams}
                />
            ) : null}
            {removing ? (
                <HappyAgentExternalUserRemoveDialog
                    onClose={() => setExternalRemoving(undefined)}
                    onRemove={() => {
                        setExternalRemoving(undefined);
                        props.onExternalUserRemove(removing.id);
                    }}
                    user={removing}
                />
            ) : null}
            {leaving ? (
                <HappyAgentMembersLeaveDialog
                    onClose={() => setLeaving(false)}
                    onLeave={props.onLeave}
                    serverName={props.serverName}
                />
            ) : null}
        </div>
    );
}

/**
 * One person: avatar, name and role. The whole row is the control when it
 * opens something, with a chevron saying so; a change on its way takes the
 * chevron's place, and a refusal takes the role's line, so nothing moves.
 */
function HappyAgentMemberItem(props: {
    readonly member: HappyAgentMemberRow;
    readonly standing: string;
    onOpen?: () => void;
}) {
    const member = props.member;
    const content = (
        <>
            <Avatar
                initials={initialOf(member.name)}
                placeholderSeed={member.id}
                size="md"
                {...(member.imageUrl ? { imageUrl: member.imageUrl } : {})}
            />
            <span className="happy-agent-members__text">
                <span className="happy-agent-members__name">
                    {member.self
                        ? t().settingsGeneral.members.you({ name: member.name })
                        : member.name}
                </span>
                {member.refusal === undefined ? (
                    <span className="happy-agent-members__meta" title={props.standing}>
                        {props.standing}
                    </span>
                ) : (
                    <span
                        className="happy-agent-members__meta"
                        data-tone="danger"
                        title={member.refusal}
                    >
                        {member.refusal}
                    </span>
                )}
            </span>
            <span aria-hidden="true" className="happy-agent-members__trailing">
                {member.saving ? (
                    <Spinner size={16} />
                ) : props.onOpen ? (
                    <Icon name="chevron-right" size={16} />
                ) : null}
            </span>
        </>
    );
    return props.onOpen ? (
        <button
            className="happy-agent-members__row"
            data-glide-key={`member:${member.id}`}
            data-happy-desktop-ui="happy-agent-member"
            onClick={props.onOpen}
            type="button"
        >
            {content}
        </button>
    ) : (
        <Box
            className="happy-agent-members__row"
            data-glide-key={`member:${member.id}`}
            data-happy-desktop-ui="happy-agent-member"
        >
            {content}
        </Box>
    );
}

/**
 * One shared bot: avatar, name, handle and who made it. The whole row opens
 * the bot when it can be opened from here.
 */
function HappyAgentMemberBotItem(props: {
    readonly bot: HappyAgentMemberBotRow;
    onOpen?: () => void;
}) {
    const bot = props.bot;
    const meta = [
        ...(bot.username ? [`@${bot.username}`] : []),
        ...(bot.createdBy ? [t().settingsGeneral.members.madeBy({ name: bot.createdBy })] : []),
    ].join(" · ");
    const content = (
        <>
            <Avatar
                initials={initialOf(bot.name)}
                placeholderSeed={bot.id}
                size="md"
                {...(bot.imageUrl ? { imageUrl: bot.imageUrl } : {})}
                {...(bot.imageTile ? { imageTile: bot.imageTile } : {})}
            />
            <span className="happy-agent-members__text">
                <span className="happy-agent-members__name">{bot.name}</span>
                {meta === "" ? null : (
                    <span className="happy-agent-members__meta" title={meta}>
                        {meta}
                    </span>
                )}
            </span>
            <span aria-hidden="true" className="happy-agent-members__trailing">
                {props.onOpen ? <Icon name="chevron-right" size={16} /> : null}
            </span>
        </>
    );
    return props.onOpen ? (
        <button
            className="happy-agent-members__row"
            data-glide-key={`bot:${bot.id}`}
            data-happy-desktop-ui="happy-agent-member-bot"
            onClick={props.onOpen}
            type="button"
        >
            {content}
        </button>
    ) : (
        <Box
            className="happy-agent-members__row"
            data-glide-key={`bot:${bot.id}`}
            data-happy-desktop-ui="happy-agent-member-bot"
        >
            {content}
        </Box>
    );
}

/**
 * Someone mirrored in from elsewhere: avatar, name, handle and where they
 * come from, dimmed while disabled, with Remove for whoever manages members.
 * A refusal takes the handle's line, so nothing moves.
 */
function HappyAgentExternalUserItem(props: {
    readonly user: HappyAgentExternalUserRow;
    onRemove?: () => void;
}) {
    const user = props.user;
    const words = t().settingsGeneral.members;
    const meta = [
        ...(user.handle ? [`@${user.handle}`] : []),
        ...(user.disabled ? [words.disabled] : []),
    ].join(" · ");
    return (
        <Box
            className="happy-agent-members__row"
            data-disabled={user.disabled ? "" : undefined}
            data-glide-key={`external:${user.id}`}
            data-happy-desktop-ui="happy-agent-member-external-user"
        >
            <Avatar
                initials={initialOf(user.name)}
                placeholderSeed={user.id}
                size="md"
                {...(user.imageUrl ? { imageUrl: user.imageUrl } : {})}
            />
            <span className="happy-agent-members__text">
                <span className="happy-agent-members__name">{user.name}</span>
                {user.refusal !== undefined ? (
                    <span
                        className="happy-agent-members__meta"
                        data-tone="danger"
                        title={user.refusal}
                    >
                        {user.refusal}
                    </span>
                ) : meta === "" ? null : (
                    <span className="happy-agent-members__meta" title={meta}>
                        {meta}
                    </span>
                )}
            </span>
            <Badge label={happyAgentExternalSystemLabel(user.system)} variant="outline" />
            {props.onRemove ? (
                <Button
                    aria-label={words.removeNamed({ name: user.name })}
                    loading={user.saving}
                    onClick={props.onRemove}
                    size="small"
                    variant="ghost"
                >
                    {t().common.action.remove}
                </Button>
            ) : null}
        </Box>
    );
}

function HappyAgentExternalUserRemoveDialog(props: {
    readonly user: HappyAgentExternalUserRow;
    onClose: () => void;
    onRemove: () => void;
}) {
    const words = t().settingsGeneral.members;
    return (
        <ModalOverlay onDismiss={props.onClose}>
            <Modal
                footer={
                    <>
                        <Button onClick={props.onClose} variant="ghost">
                            {t().common.action.cancel}
                        </Button>
                        <Button onClick={props.onRemove} variant="danger">
                            {t().common.action.remove}
                        </Button>
                    </>
                }
                onClose={props.onClose}
                size="small"
                title={words.removeTitle({ name: props.user.name })}
                tone="danger"
            >
                <Box className="happy-agent-members__confirm">
                    <p>
                        {words.mirrorLeaves({
                            system: happyAgentExternalSystemLabel(props.user.system),
                        })}
                    </p>
                </Box>
            </Modal>
        </ModalOverlay>
    );
}

export interface HappyAgentMemberDialogProps {
    readonly member: HappyAgentMemberRow;
    /** Their role, worded as their row words it: "Owner · Finance", "Design" or "Member". */
    readonly standing: string;
    readonly teams: readonly HappyAgentTeamChoiceRow[];
    /** Why the reader can't change their owner flag; absent when they can. */
    readonly ownerLocked?: string;
    /** Whether the reader may remove them from the server. */
    readonly removable: boolean;
    /** Sets their custom teams and owner flag as chosen. */
    onSave: (teams: readonly string[], owner: boolean) => void;
    onRemove: () => void;
    /** Opens their profile; absent before they sign in or where there are none. */
    onProfileOpen?: () => void;
    onClose: () => void;
    /** The step it opens on: their teams, or confirming their removal. */
    readonly initialStep?: "member" | "remove";
}

/**
 * One person on the server, opened from their row: their owner flag and
 * teams, saved together, and removing them from the server, confirmed on a
 * second step of the same dialog.
 */
export function HappyAgentMemberDialog(props: HappyAgentMemberDialogProps) {
    const member = props.member;
    // Only what the reader changed is theirs; everything else follows the
    // member as the server has them now, so a refresh never turns into a save.
    const [teamsChosen, setTeamsChosen] = useState<readonly string[] | undefined>();
    const [ownerChosen, setOwnerChosen] = useState<boolean | undefined>();
    const [removeAsked, setRemoving] = useState(props.initialStep === "remove");
    const chosen = teamsChosen ?? member.teams;
    const owner = props.ownerLocked === undefined ? (ownerChosen ?? member.owner) : member.owner;
    const teamsLocked = props.teams.every((team) => team.locked !== undefined);
    const editable = props.ownerLocked === undefined || !teamsLocked;
    const teamsEdited =
        chosen.length !== member.teams.length || chosen.some((id) => !member.teams.includes(id));
    const edited = owner !== member.owner || teamsEdited;
    // Confirming a removal the reader may no longer make goes back to the member.
    const removing = removeAsked && props.removable;
    const words = t().settingsGeneral.members;
    const avatar = (
        <Avatar
            initials={initialOf(member.name)}
            placeholderSeed={member.id}
            size="sm"
            {...(member.imageUrl ? { imageUrl: member.imageUrl } : {})}
        />
    );
    return (
        <ModalOverlay onDismiss={props.onClose}>
            <Modal
                anchorHeight={MEMBER_ANCHOR_HEIGHT}
                footer={
                    removing ? (
                        <Button
                            disabled={member.saving}
                            onClick={() => {
                                props.onRemove();
                                props.onClose();
                            }}
                            variant="danger"
                        >
                            {t().common.action.remove}
                        </Button>
                    ) : (
                        <>
                            {props.onProfileOpen ? (
                                <Button onClick={props.onProfileOpen} variant="secondary">
                                    {words.viewProfile}
                                </Button>
                            ) : null}
                            {editable ? (
                                <Button
                                    disabled={!edited || member.saving}
                                    onClick={() => {
                                        props.onSave(teamsEdited ? chosen : member.teams, owner);
                                        props.onClose();
                                    }}
                                >
                                    {t().common.action.save}
                                </Button>
                            ) : null}
                        </>
                    )
                }
                frame="anchored"
                onClose={props.onClose}
                size="medium"
                {...(removing
                    ? {
                          backLabel: words.backTo({ name: member.name }),
                          onBack: () => setRemoving(false),
                          title: words.removeTitle({ name: member.name }),
                          tone: "danger" as const,
                      }
                    : { leading: avatar, title: member.name })}
            >
                {removing ? (
                    <Box
                        className="happy-agent-members__confirm"
                        data-happy-desktop-ui="happy-agent-member-remove"
                    >
                        <p>{words.loseAccess}</p>
                    </Box>
                ) : (
                    <Box
                        className="happy-agent-members__dialog"
                        data-happy-desktop-ui="happy-agent-member-dialog"
                    >
                        <span className="happy-agent-members__meta">
                            {words.joinedDetail({
                                standing: props.standing,
                                joined: member.joined,
                            })}
                        </span>
                        {member.refusal ? (
                            <Banner tone="danger" title={t().common.state.notSaved}>
                                {member.refusal}
                            </Banner>
                        ) : null}
                        <HappyAgentTeamsChoiceFields
                            chosen={chosen}
                            disabled={member.saving}
                            onChosenChange={setTeamsChosen}
                            onOwnerChange={setOwnerChosen}
                            owner={owner}
                            {...(props.ownerLocked === undefined
                                ? {}
                                : { ownerLocked: props.ownerLocked })}
                            teams={props.teams}
                        />
                        {props.removable ? (
                            <Box className="happy-agent-teams__danger">
                                <span className="happy-agent-teams__text">
                                    <span className="happy-agent-teams__field-label">
                                        {words.removeFromServer}
                                    </span>
                                    <span className="happy-agent-teams__note">
                                        {words.removeFromServerNote}
                                    </span>
                                </span>
                                <Button
                                    disabled={member.saving}
                                    onClick={() => setRemoving(true)}
                                    size="small"
                                    variant="danger"
                                >
                                    {words.removeEllipsis}
                                </Button>
                            </Box>
                        ) : null}
                    </Box>
                )}
            </Modal>
        </ModalOverlay>
    );
}

export interface HappyAgentInvitesDialogProps {
    readonly invites: readonly HappyAgentInviteRow[];
    /** The server's own teams, each locked where the reader may not give it. */
    readonly teams: readonly HappyAgentTeamChoiceRow[];
    /** What the next invite gives. */
    readonly grant: HappyAgentInviteGrantView;
    /** Why the reader can't make an owner invitation; absent when they can. */
    readonly ownerLocked?: string;
    /** The address typed for the next email invite. */
    readonly inviteEmail: string;
    /** Which kind of invite is being made. */
    readonly inviteCreating?: "link" | "email";
    readonly inviteNotice?: HappyAgentInviteNoticeView;
    onGrantChange: (grant: HappyAgentInviteGrantView) => void;
    onInviteEmailChange: (value: string) => void;
    onInviteEmailCreate: (grant: HappyAgentInviteGrantView) => void;
    onInviteLinkCreate: (grant: HappyAgentInviteGrantView) => void;
    onInviteNoticeDismiss: () => void;
    onInviteResend: (inviteId: string) => void;
    onInviteRevoke: (inviteId: string) => void;
    onClose: () => void;
    /** The step it opens on; the invites otherwise. */
    readonly initialStep?: HappyAgentInvitesStep;
}

/** Which view the invites dialog shows: the invites, what the next one gives, or a revoke to confirm. */
export type HappyAgentInvitesStep =
    | { readonly kind: "list" }
    | {
          readonly kind: "teams";
          readonly chosen: readonly string[];
          readonly owner: boolean;
      }
    | { readonly kind: "revoke"; readonly inviteId: string };

/**
 * Everything about invites, in one dialog opened from Members: inviting
 * someone by email or making a link, with what they join as; then the
 * pending invites to resend or revoke, and the past ones with how each ended.
 * Choosing what the next invite gives and confirming a revoke are steps of
 * the same dialog.
 */
export function HappyAgentInvitesDialog(props: HappyAgentInvitesDialogProps) {
    const [chosenStep, setStep] = useState<HappyAgentInvitesStep>(
        props.initialStep ?? { kind: "list" },
    );
    // An invite revoked, accepted or expired elsewhere while its revoke was
    // being confirmed has nothing left to revoke: the dialog is back on its list.
    const step: HappyAgentInvitesStep =
        chosenStep.kind === "revoke" &&
        props.invites.find((invite) => invite.id === chosenStep.inviteId)?.status !== "pending"
            ? { kind: "list" }
            : chosenStep;
    // Oldest first, so a new invite lands at the end and no pending row moves.
    const pending = props.invites.filter((invite) => invite.status === "pending").reverse();
    const past = props.invites.filter((invite) => invite.status !== "pending");
    const revoking =
        step.kind === "revoke"
            ? props.invites.find((invite) => invite.id === step.inviteId)
            : undefined;
    const standing = standingText(props.teams, props.grant);
    const words = t().settingsGeneral.members;
    const [joinsBefore, joinsAfter] = words.joinsAs({ standing: "\u0000" }).split("\u0000");
    const footer =
        step.kind === "teams" ? (
            <Button
                onClick={() => {
                    props.onGrantChange({ teams: step.chosen, owner: step.owner });
                    setStep({ kind: "list" });
                }}
            >
                {words.useThese}
            </Button>
        ) : step.kind === "revoke" ? (
            <Button
                onClick={() => {
                    props.onInviteRevoke(step.inviteId);
                    setStep({ kind: "list" });
                }}
                variant="danger"
            >
                {words.revoke}
            </Button>
        ) : undefined;
    return (
        <ModalOverlay onDismiss={props.onClose}>
            <Modal
                anchorHeight={INVITES_ANCHOR_HEIGHT}
                {...(footer ? { footer } : {})}
                frame="anchored"
                onClose={props.onClose}
                size="medium"
                {...(step.kind === "teams"
                    ? {
                          backLabel: words.backToInvites,
                          onBack: () => setStep({ kind: "list" }),
                          title: words.inviteInto,
                      }
                    : step.kind === "revoke"
                      ? {
                            backLabel: words.backToInvites,
                            onBack: () => setStep({ kind: "list" }),
                            title: words.revokeTitle,
                            tone: "danger" as const,
                        }
                      : { icon: "users" as const, title: words.invites })}
            >
                {step.kind === "teams" ? (
                    <HappyAgentTeamsChoiceFields
                        chosen={step.chosen}
                        onChosenChange={(chosen) => setStep({ ...step, chosen })}
                        onOwnerChange={(owner) => setStep({ ...step, owner })}
                        owner={step.owner}
                        {...(props.ownerLocked === undefined
                            ? {}
                            : { ownerLocked: props.ownerLocked })}
                        teams={props.teams}
                    />
                ) : step.kind === "revoke" ? (
                    <Box
                        className="happy-agent-members__confirm"
                        data-happy-desktop-ui="happy-agent-invite-revoke"
                    >
                        <p>
                            {revoking?.email === undefined
                                ? words.revokeLinkNote
                                : words.revokeEmailNote({ email: revoking.email })}
                        </p>
                    </Box>
                ) : (
                    <Box
                        className="happy-agent-invites"
                        data-happy-desktop-ui="happy-agent-invites"
                    >
                        <Box className="happy-agent-invites__form">
                            <Box className="happy-agent-invites__send">
                                <Box className="happy-agent-members__email">
                                    <TextField
                                        aria-label={words.emailToInvite}
                                        autoComplete="off"
                                        disabled={props.inviteCreating !== undefined}
                                        fullWidth
                                        inputMode="email"
                                        onSubmit={() => {
                                            if (props.inviteEmail.trim() !== "")
                                                props.onInviteEmailCreate(props.grant);
                                        }}
                                        onValueChange={props.onInviteEmailChange}
                                        placeholder={words.emailPlaceholder}
                                        size="medium"
                                        type="email"
                                        value={props.inviteEmail}
                                    />
                                </Box>
                                <Button
                                    disabled={
                                        props.inviteEmail.trim() === "" ||
                                        props.inviteCreating === "link"
                                    }
                                    loading={props.inviteCreating === "email"}
                                    onClick={() => props.onInviteEmailCreate(props.grant)}
                                    width={INVITE_SEND_BUTTON_WIDTH}
                                >
                                    {words.sendInvite}
                                </Button>
                            </Box>
                            <Box className="happy-agent-invites__grant">
                                <span className="happy-agent-invites__joins" title={standing}>
                                    {joinsBefore}
                                    <strong>{standing}</strong>
                                    {joinsAfter}
                                </span>
                                <Button
                                    aria-label={words.changeGrant}
                                    onClick={() =>
                                        setStep({
                                            kind: "teams",
                                            chosen: props.grant.teams,
                                            owner: props.grant.owner,
                                        })
                                    }
                                    size="small"
                                    variant="ghost"
                                >
                                    {words.change}
                                </Button>
                                <Button
                                    disabled={props.inviteCreating === "email"}
                                    loading={props.inviteCreating === "link"}
                                    onClick={() => props.onInviteLinkCreate(props.grant)}
                                    size="small"
                                    variant="secondary"
                                    width={INVITE_LINK_BUTTON_WIDTH}
                                >
                                    {words.createLink}
                                </Button>
                            </Box>
                        </Box>
                        <HappyAgentInviteNotice
                            idle={words.linkIdle}
                            {...(props.inviteNotice ? { notice: props.inviteNotice } : {})}
                            onDismiss={props.onInviteNoticeDismiss}
                            onResend={props.onInviteResend}
                        />
                        <Box className="happy-agent-invites__section">
                            <h3 className="happy-agent-invites__heading">{words.pendingHeading}</h3>
                            {pending.length === 0 ? (
                                <span className="happy-agent-invites__none">{words.noPending}</span>
                            ) : (
                                <Box className="happy-agent-invites__rows">
                                    {pending.map((invite) => (
                                        <HappyAgentInviteRowView
                                            invite={invite}
                                            key={invite.id}
                                            onResend={props.onInviteResend}
                                            onRevoke={(inviteId) =>
                                                setStep({ kind: "revoke", inviteId })
                                            }
                                        />
                                    ))}
                                </Box>
                            )}
                        </Box>
                        {past.length === 0 ? null : (
                            <Box className="happy-agent-invites__section">
                                <h3 className="happy-agent-invites__heading">{words.past}</h3>
                                <Box className="happy-agent-invites__rows">
                                    {past.map((invite) => (
                                        <HappyAgentInviteRowView
                                            invite={invite}
                                            key={invite.id}
                                            onResend={props.onInviteResend}
                                            onRevoke={(inviteId) =>
                                                setStep({ kind: "revoke", inviteId })
                                            }
                                        />
                                    ))}
                                </Box>
                            </Box>
                        )}
                    </Box>
                )}
            </Modal>
        </ModalOverlay>
    );
}

/**
 * The invites dialog's one line of news, always in place at one height: a
 * hint while nothing has happened, then the link to copy, where an email
 * went, or why a change was refused. Whatever it says, nothing below it moves.
 */
function HappyAgentInviteNotice(props: {
    /** What it says while nothing has happened. */
    readonly idle: string;
    readonly notice?: HappyAgentInviteNoticeView;
    onDismiss: () => void;
    onResend: (inviteId: string) => void;
}) {
    const notice = props.notice;
    const words = t().settingsGeneral.members;
    return (
        <Box
            className="happy-agent-members__notice"
            data-happy-desktop-ui="happy-agent-invite-notice"
            data-kind={notice?.type ?? "idle"}
        >
            {notice === undefined ? (
                <Box className="happy-agent-members__text">
                    <span className="happy-agent-members__refused" title={props.idle}>
                        {props.idle}
                    </span>
                </Box>
            ) : notice.type === "link" ? (
                <Box className="happy-agent-members__email">
                    <TextField
                        aria-label={words.inviteLink}
                        fullWidth
                        readOnly
                        size="small"
                        value={notice.link}
                    />
                </Box>
            ) : notice.type === "refused" ? (
                <Box className="happy-agent-members__text">
                    {/* Up to two lines, so the notice keeps its height in a narrow window. */}
                    <span
                        className="happy-agent-members__refused"
                        data-tone="danger"
                        title={notice.message}
                    >
                        {notice.message}
                    </span>
                </Box>
            ) : (
                <Box className="happy-agent-members__text">
                    <span
                        className="happy-agent-members__name"
                        data-tone={notice.delivery === "failed" ? "danger" : undefined}
                    >
                        {notice.delivery === "sent"
                            ? words.sentTo({ email: notice.email })
                            : words.couldNotEmail({ email: notice.email })}
                    </span>
                    <span className="happy-agent-members__meta">
                        {notice.delivery === "failed" ? words.emailNotSent : notice.detail}
                    </span>
                </Box>
            )}
            {notice?.type === "link" ? (
                <CopyButton
                    caption={t().common.action.copyLink}
                    label={words.copyInviteLink}
                    text={notice.link}
                />
            ) : notice?.type === "email" && notice.delivery === "failed" ? (
                <Button
                    loading={notice.saving}
                    onClick={() => props.onResend(notice.id)}
                    size="small"
                    variant="secondary"
                    width={RESEND_BUTTON_WIDTH}
                >
                    {words.resend}
                </Button>
            ) : null}
            {notice === undefined ? null : (
                <Button onClick={props.onDismiss} size="small" variant="ghost">
                    {t().common.action.done}
                </Button>
            )}
        </Box>
    );
}

/** One invite, pending with its actions or done with how it ended. */
function HappyAgentInviteRowView(props: {
    readonly invite: HappyAgentInviteRow;
    onResend: (inviteId: string) => void;
    onRevoke: (inviteId: string) => void;
}) {
    const invite = props.invite;
    const pending = invite.status === "pending";
    const words = t().settingsGeneral.members;
    const delivery = !pending
        ? undefined
        : invite.delivery === "failed"
          ? words.emailFailed
          : invite.delivery === "sending"
            ? words.sending
            : undefined;
    return (
        <Box
            className="happy-agent-members__row"
            data-happy-desktop-ui="happy-agent-invite"
            data-status={invite.status}
        >
            <Box className="happy-agent-members__text">
                <span className="happy-agent-members__name">{invite.email ?? words.link}</span>
                {/* How its email went leads the line, so the row's end holds only its actions. */}
                <span
                    className="happy-agent-members__meta"
                    title={
                        delivery
                            ? words.deliveryDetail({ delivery, detail: invite.detail })
                            : invite.detail
                    }
                >
                    {delivery ? (
                        <span data-tone={invite.delivery === "failed" ? "danger" : undefined}>
                            {delivery} ·{" "}
                        </span>
                    ) : null}
                    {invite.detail}
                </span>
            </Box>
            {pending ? null : (
                <span className="happy-agent-members__role">
                    {inviteStatusLabels()[invite.status]}
                </span>
            )}
            {pending && invite.email !== undefined ? (
                <Button
                    disabled={invite.saving || invite.resendWaiting}
                    onClick={() => props.onResend(invite.id)}
                    size="small"
                    title={invite.resendWaiting ? words.resendWaiting : undefined}
                    variant="ghost"
                >
                    {words.resend}
                </Button>
            ) : null}
            {pending ? (
                <Button
                    aria-label={
                        invite.email
                            ? words.revokeInviteTo({ email: invite.email })
                            : words.revokeInviteLink
                    }
                    disabled={invite.saving}
                    onClick={() => props.onRevoke(invite.id)}
                    size="small"
                    variant="ghost"
                >
                    {words.revoke}
                </Button>
            ) : null}
        </Box>
    );
}

function HappyAgentMembersLeaveDialog(props: {
    readonly serverName: string;
    onClose: () => void;
    onLeave: () => Promise<void>;
}) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | undefined>();
    const submit = (): void => {
        if (busy) return;
        setBusy(true);
        setError(undefined);
        void props.onLeave().then(
            () => props.onClose(),
            (reason: unknown) => {
                setBusy(false);
                setError(reason instanceof Error ? reason.message : String(reason));
            },
        );
    };
    const words = t().settingsGeneral.members;
    return (
        <ModalOverlay
            onDismiss={() => {
                if (!busy) props.onClose();
            }}
        >
            <Modal
                footer={
                    <>
                        <Button disabled={busy} onClick={props.onClose} variant="ghost">
                            {t().common.action.cancel}
                        </Button>
                        <Button loading={busy} onClick={submit} variant="danger">
                            {words.leaveServer}
                        </Button>
                    </>
                }
                onClose={busy ? undefined : props.onClose}
                size="small"
                title={words.leaveTitle({ name: props.serverName })}
                tone="danger"
            >
                <Box className="happy-agent-members__confirm">
                    <p>{words.leaveNote}</p>
                    {error ? (
                        <Banner tone="danger" title={words.stillMember}>
                            {error}
                        </Banner>
                    ) : null}
                </Box>
            </Modal>
        </ModalOverlay>
    );
}
