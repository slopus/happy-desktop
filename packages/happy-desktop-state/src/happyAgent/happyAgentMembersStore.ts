import type { HappyAgentEntityIcon } from "./happyAgentTypes.js";
import { happyAgentEntityIconRead } from "./happyAgentEntityIcon.js";
import { createStore } from "zustand/vanilla";
import { UserError } from "../types.js";
import { happyAgentImageUrl } from "../utils/happyAgentImageUrl.js";
import type { HappyCloudRequest } from "./happyAgentProviderCredentials.js";
import { happyAgentUserError, referencesPreserve } from "./happyAgentSupport.js";
import {
    happyCloudTeamRead,
    happyCloudTeamRefusal,
    type HappyCloudTeam,
} from "./happyCloudTeamsStore.js";
import { t } from "happy-desktop-i18n";

/** One person on a Happy Cloud server. */
export interface HappyAgentMember {
    /** The member's account, which every member route addresses. */
    readonly id: string;
    /** Their user, which their profile is addressed by; `null` until they sign in. */
    readonly userId: string | null;
    readonly name: string | null;
    /** Their profile photo; `null` without one, or before they sign in. */
    readonly photo: HappyAgentMemberPhoto | null;
    /** The custom teams they are directly in; everyone is in `members` too. */
    readonly teams: readonly string[];
    /** Whether they are an owner, and in `owners`. */
    readonly owner: boolean;
    /** When they joined, in milliseconds since the epoch. */
    readonly joinedAt: number;
    /** Whether this is the person reading. */
    readonly self: boolean;
    /** A change or removal this window asked for and the server hasn't answered. */
    readonly saving: boolean;
    /** Why the last change or removal was refused; cleared by the next attempt. */
    readonly refusal?: UserError;
}

/** A picture the server serves, addressed by its content. */
export interface HappyAgentMemberAvatar {
    readonly url: string;
    /** Which icon it is, for a shared bot or automaton that wears one. */
    readonly icon?: HappyAgentEntityIcon;
}

/** A shared bot, which is in the server's Shared Bots team for as long as it is shared. */
export interface HappyAgentMemberBot {
    readonly botId: string;
    /** The bot's user, whose profile its row opens. */
    readonly userId: string;
    readonly name: string;
    /** Its handle, without the `@`; `null` when it has none. */
    readonly username: string | null;
    readonly avatar: HappyAgentMemberAvatar | null;
    /** The user who made it; `null` when unknown. */
    readonly createdBy: string | null;
    readonly createdAt: number;
}

/**
 * Someone from outside the server, such as a person in Slack, Telegram or
 * another Happy server, mirrored in by a plugin. Everyone enabled is in the
 * server's External Users team.
 */
export interface HappyAgentExternalUser {
    readonly id: string;
    readonly userId: string;
    readonly name: string;
    /** Their handle where they come from, without the `@`. */
    readonly handle: string | null;
    /** Where they come from, as the plugin names it: `slack`, `telegram`, `happy`… */
    readonly system: string;
    /** The plugin, and its installation, that mirrors them in. */
    readonly pluginId: string | null;
    readonly installationId: string | null;
    /** Their page where they come from. */
    readonly profileUrl: string | null;
    readonly avatar: HappyAgentMemberAvatar | null;
    /** A disabled one stays listed but is in no team. */
    readonly disabled: boolean;
    readonly createdAt: number;
    readonly updatedAt: number;
    /** A removal this window asked for and the server hasn't answered. */
    readonly saving: boolean;
    /** Why the last removal was refused; cleared by the next attempt. */
    readonly refusal?: UserError;
}

/** What one change to a member sets; a field left out stays as it is. */
export interface HappyAgentMemberUpdate {
    readonly teams?: readonly string[];
    readonly owner?: boolean;
}

/** A member's profile photo, addressed by its content. */
export interface HappyAgentMemberPhoto {
    readonly url: string;
    readonly thumbhash: string;
}

/** What an invite gives whoever joins with it: custom teams, and the owner flag. */
export interface HappyAgentInviteGrant {
    /** Custom team IDs; none puts them in `members` alone. */
    readonly teams: readonly string[];
    /** An owner invitation, which only an owner makes. */
    readonly owner: boolean;
}

/** Where an invite stands; only a pending one can still be used, resent or revoked. */
export type HappyAgentInviteStatus = "pending" | "accepted" | "expired" | "revoked" | "exhausted";

/** How an email invite's last email went. */
export type HappyAgentInviteDelivery = "sending" | "sent" | "failed";

/**
 * An invite this server has made, pending or done. Its link is never shown
 * again: the server keeps none.
 */
export interface HappyAgentInvite {
    readonly id: string;
    readonly grant: HappyAgentInviteGrant;
    /** A link anyone holding it can use, or an email bound to one address. */
    readonly type: "link" | "email";
    /** The address an email invite went to; `null` for a link. */
    readonly email: string | null;
    readonly status: HappyAgentInviteStatus;
    /** How its last email went; `null` for a link. */
    readonly delivery: HappyAgentInviteDelivery | null;
    /** Times in milliseconds since the epoch. */
    readonly createdAt: number;
    readonly expiresAt: number;
    /** When its email last went out; `null` for a link. */
    readonly lastSentAt: number | null;
    /** When and by which account an email invite was accepted. */
    readonly acceptedAt: number | null;
    readonly acceptedBy: string | null;
    readonly revokedAt: number | null;
    /** How many people have joined with it, of at most `maxUses` when it has a limit. */
    readonly uses: number;
    readonly maxUses: number | null;
    /** The accounts that joined with it. */
    readonly usedBy: readonly string[];
    /** A resend or revoke this window asked for and the server hasn't answered. */
    readonly saving: boolean;
}

/**
 * What the invite area says about the last invite change: a link just made,
 * shown this once; an email just made and whether it went; or why a create,
 * resend or revoke was refused.
 */
export type HappyAgentInviteNotice =
    | {
          readonly type: "link";
          readonly id: string;
          readonly link: string;
          readonly grant: HappyAgentInviteGrant;
          readonly expiresAt: number;
      }
    | {
          readonly type: "email";
          readonly id: string;
          readonly email: string;
          /** Its email failing still made the invite, which can be resent. */
          readonly delivery: "sent" | "failed";
          readonly grant: HappyAgentInviteGrant;
          readonly expiresAt: number;
          /** A resend this window asked for and the server hasn't answered. */
          readonly saving: boolean;
      }
    | { readonly type: "refused"; readonly error: UserError };

/** How long after an email goes out before the server sends it again. */
export const HAPPY_AGENT_INVITE_RESEND_COOLDOWN_MS = 60_000;

export interface HappyAgentMembersSnapshot {
    /** The server's name, which deleting it asks to be typed. */
    readonly serverName: string;
    /** True until the first answer, so "no members" is never claimed early. */
    readonly loading: boolean;
    readonly members: readonly HappyAgentMember[];
    /** The server's shared bots, by name; empty on a server that doesn't list them. */
    readonly bots: readonly HappyAgentMemberBot[];
    /** The people mirrored in from elsewhere, by name with disabled ones last. */
    readonly externalUsers: readonly HappyAgentExternalUser[];
    /** The server's teams, `owners` and `members` first, which people are put in. */
    readonly teams: readonly HappyCloudTeam[];
    /**
     * Every invite, pending and done, newest first; empty for someone who
     * may not manage members.
     */
    readonly invites: readonly HappyAgentInvite[];
    /** Whether the reader is an owner, who alone gives the owner flag. */
    readonly owner: boolean;
    /** What the reader holds, which bounds the teams they may give (docs/teams.md 3.5). */
    readonly granted: readonly string[];
    /** Whether the reader may invite and remove people. */
    readonly manage: boolean;
    /** Whether the reader may put people in teams and take them out. */
    readonly manageTeams: boolean;
    /** The address typed for the next email invite. */
    readonly inviteEmail: string;
    /** Which kind of invite is being made. */
    readonly inviteCreating?: "link" | "email";
    readonly inviteNotice?: HappyAgentInviteNotice;
    /** Why the list could not be read. */
    readonly error?: UserError;
}

/**
 * Settings › Members on a Happy Cloud server: who is on it, their teams and
 * owner flag, invites, and leaving or deleting the server. Members have no
 * realtime channel this client reads yet, so the list is re-read every few
 * seconds while Settings is open on the server and not at all otherwise.
 */
export interface HappyAgentMembersStore {
    get(): HappyAgentMembersSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * Sets the custom teams someone is directly in, all at once, and gives or
     * takes their owner flag (only an owner may, never from the last one):
     * whichever of the two is given, one after the other as one change.
     */
    memberUpdate(memberId: string, update: HappyAgentMemberUpdate): void;
    memberRemove(memberId: string): void;
    /** Removes someone mirrored in from elsewhere; only with `members.manage`. */
    externalUserRemove(externalUserId: string): void;
    inviteEmailUpdate(value: string): void;
    /** Emails an invite giving `grant` to the address typed in. */
    inviteEmailCreate(grant: HappyAgentInviteGrant): void;
    /** Makes a link anyone holding it can join with, given `grant`. */
    inviteLinkCreate(grant: HappyAgentInviteGrant): void;
    /** Forgets what the invite area says: a link, a delivery or a refusal. */
    inviteNoticeDismiss(): void;
    /** Sends a pending email invite's email again. */
    inviteResend(inviteId: string): void;
    inviteRevoke(inviteId: string): void;
    /** Leaves the server; rejects with the reason, such as being its last owner. */
    serverLeave(): Promise<void>;
    /** Deletes the server for everyone; `confirm` is its name, typed by the owner. */
    serverDelete(confirm: string): Promise<void>;
    [Symbol.dispose](): void;
}

export interface HappyAgentMembersStoreDeps {
    readonly serverName: string;
    /** The server's own routes, over the connection's transport. */
    readonly request: HappyCloudRequest;
    /** Where the server serves team pictures and profile photos from. */
    readonly endpoint: string;
    /** The reader's user ID on this server, which picks them out of the list. */
    readonly selfUserId: () => Promise<string | null>;
    /** Drops the server from this window once the reader no longer belongs to it. */
    readonly serverForget: () => Promise<void>;
}

const MEMBERS_POLL_INTERVAL_MS = 4_000;
/** How long a read of everyone's photos stands before the next read asks again. */
const PHOTOS_REFRESH_MS = 60_000;
const NO_INVITES: readonly HappyAgentInvite[] = [];
const NO_BOTS: readonly HappyAgentMemberBot[] = [];
const NO_EXTERNAL_USERS: readonly HappyAgentExternalUser[] = [];

interface MembersRead {
    readonly members: readonly {
        readonly id: string;
        readonly userId: string | null;
        readonly name: string | null;
        readonly teams: readonly string[];
        readonly owner: boolean;
        readonly joinedAt: number;
    }[];
    readonly bots: readonly HappyAgentMemberBot[];
    readonly externalUsers: readonly Omit<HappyAgentExternalUser, "saving" | "refusal">[];
    readonly teams: readonly HappyCloudTeam[];
    readonly invites: readonly Omit<HappyAgentInvite, "saving">[];
    readonly owner: boolean;
    readonly granted: readonly string[];
    readonly manage: boolean;
    readonly manageTeams: boolean;
    readonly selfUserId: string | null;
}

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null
        ? (value as Record<string, unknown>)
        : undefined;
}

function listOf(value: unknown, key: string): readonly Record<string, unknown>[] {
    const list = recordOf(value)?.[key];
    return Array.isArray(list)
        ? list.flatMap((item) => (recordOf(item) ? [recordOf(item)!] : []))
        : [];
}

function timeOf(value: unknown): number {
    const time = typeof value === "string" ? Date.parse(value) : Number.NaN;
    return Number.isFinite(time) ? time : 0;
}

function timeOrNullOf(value: unknown): number | null {
    return value === null || value === undefined ? null : timeOf(value);
}

function stringOrNullOf(value: unknown): string | null {
    return typeof value === "string" ? value : null;
}

function stringsOf(value: unknown): readonly string[] {
    return Array.isArray(value)
        ? value.filter((entry): entry is string => typeof entry === "string")
        : [];
}

/** A picture as the server names it, `{ url, digest }`, at an address of its own. */
function avatarOf(endpoint: string, value: unknown): HappyAgentMemberAvatar | null {
    const avatar = recordOf(value);
    const icon = happyAgentEntityIconRead(avatar);
    // An emoji has no picture to fetch: its character stands for the address.
    if (typeof avatar?.url !== "string" || typeof avatar.digest !== "string")
        return icon?.kind === "emoji" ? { url: "", icon } : null;
    return {
        url: /^https?:/u.test(avatar.url)
            ? avatar.url
            : happyAgentImageUrl(endpoint, avatar.url, avatar.digest),
        ...(icon === undefined ? {} : { icon }),
    };
}

/**
 * The shared bots in a `v0/members` answer, then its automata, which are drawn
 * as they are; none from a server that doesn't list them.
 */
export function happyAgentMemberBotsRead(endpoint: string, answer: unknown): HappyAgentMemberBot[] {
    const automata = listOf(answer, "automata").map(
        (automaton): Readonly<Record<string, unknown>> => ({
            ...automaton,
            botId: automaton.automatonId,
        }),
    );
    return [...listOf(answer, "bots"), ...automata].flatMap((bot): HappyAgentMemberBot[] =>
        typeof bot.botId !== "string" || typeof bot.userId !== "string"
            ? []
            : [
                  {
                      botId: bot.botId,
                      userId: bot.userId,
                      name: typeof bot.name === "string" ? bot.name : bot.botId,
                      username: stringOrNullOf(bot.username),
                      avatar: avatarOf(endpoint, bot.avatar),
                      createdBy: stringOrNullOf(bot.createdBy),
                      createdAt: typeof bot.createdAt === "number" ? bot.createdAt : 0,
                  },
              ],
    );
}

/**
 * The people mirrored in from elsewhere in a `v0/members` answer, in the
 * server's order; none from a server that doesn't list them.
 */
export function happyAgentExternalUsersRead(
    endpoint: string,
    answer: unknown,
): Omit<HappyAgentExternalUser, "saving" | "refusal">[] {
    return listOf(answer, "externalUsers").flatMap(
        (user): Omit<HappyAgentExternalUser, "saving" | "refusal">[] =>
            typeof user.id !== "string"
                ? []
                : [
                      {
                          id: user.id,
                          userId: typeof user.userId === "string" ? user.userId : user.id,
                          name: typeof user.name === "string" ? user.name : user.id,
                          handle: stringOrNullOf(user.handle),
                          system: typeof user.system === "string" ? user.system : "",
                          pluginId: stringOrNullOf(user.pluginId),
                          installationId: stringOrNullOf(user.installationId),
                          profileUrl: stringOrNullOf(user.profileUrl),
                          avatar: avatarOf(endpoint, user.avatar),
                          disabled: user.disabled === true,
                          createdAt: typeof user.createdAt === "number" ? user.createdAt : 0,
                          updatedAt: typeof user.updatedAt === "number" ? user.updatedAt : 0,
                      },
                  ],
    );
}

/** What an invite or a person's answer says they are given. */
function grantOf(entry: Record<string, unknown>): HappyAgentInviteGrant {
    return { teams: stringsOf(entry.teams), owner: entry.owner === true };
}

const INVITE_STATUSES: readonly HappyAgentInviteStatus[] = [
    "pending",
    "accepted",
    "expired",
    "revoked",
    "exhausted",
];
const INVITE_DELIVERIES: readonly HappyAgentInviteDelivery[] = ["sending", "sent", "failed"];

function inviteStatusOf(value: unknown): HappyAgentInviteStatus | undefined {
    return INVITE_STATUSES.find((status) => status === value);
}

function inviteDeliveryOf(value: unknown): HappyAgentInviteDelivery | null {
    return INVITE_DELIVERIES.find((delivery) => delivery === value) ?? null;
}

function inviteOf(invite: Record<string, unknown>): Omit<HappyAgentInvite, "saving">[] {
    const status = inviteStatusOf(invite.status);
    if (status === undefined) return [];
    const type = invite.type === "email" ? "email" : "link";
    return [
        {
            id: String(invite.id),
            grant: grantOf(invite),
            type,
            email: type === "email" ? stringOrNullOf(invite.email) : null,
            status,
            delivery: type === "email" ? inviteDeliveryOf(invite.deliveryStatus) : null,
            createdAt: timeOf(invite.createdAt),
            expiresAt: timeOf(invite.expiresAt),
            lastSentAt: timeOrNullOf(invite.lastSentAt),
            acceptedAt: timeOrNullOf(invite.acceptedAt),
            acceptedBy: stringOrNullOf(invite.acceptedBy),
            revokedAt: timeOrNullOf(invite.revokedAt),
            uses: typeof invite.uses === "number" ? invite.uses : 0,
            maxUses: typeof invite.maxUses === "number" ? invite.maxUses : null,
            usedBy: Array.isArray(invite.usedBy)
                ? invite.usedBy.filter((id): id is string => typeof id === "string")
                : [],
        },
    ];
}

/**
 * A refused invite change, in words about invites rather than the route's.
 * `rateLimited` says what a refusal for going too fast means for this action.
 */
function inviteUserError(error: unknown, rateLimited: string): UserError {
    const refused = happyAgentUserError(error);
    switch (refused.code) {
        case "email_not_configured":
            return new UserError(t().desktop.members.noEmail, refused.code, error);
        case "rate_limited":
            return new UserError(rateLimited, refused.code, error);
        case "not_pending":
            return new UserError(t().desktop.members.inviteClosed, refused.code, error);
        default:
            return refused;
    }
}

/** An invites read the server refused. */
const INVITES_UNREAD: unique symbol = Symbol("invites unread");

export function happyAgentMembersStoreCreate(
    deps: HappyAgentMembersStoreDeps,
): HappyAgentMembersStore {
    const store = createStore<HappyAgentMembersSnapshot>()(() => ({
        serverName: deps.serverName,
        loading: true,
        members: [],
        bots: NO_BOTS,
        externalUsers: NO_EXTERNAL_USERS,
        teams: [],
        invites: NO_INVITES,
        owner: false,
        granted: [],
        manage: false,
        manageTeams: false,
        inviteEmail: "",
    }));
    const listeners = new Set<() => void>();
    /** Members, external users and invites whose change the server hasn't answered. */
    const saving = new Set<string>();
    /** Why each member's or external user's last change was refused. */
    const refusals = new Map<string, UserError>();
    let last: MembersRead | undefined;
    /** Photos by user, kept across reads and through a failed one. */
    const photos = new Map<string, HappyAgentMemberPhoto>();
    /** The users whose photos have been asked for, and when everyone's last were. */
    const photosAsked = new Set<string>();
    let photosReadAt = 0;
    let photosReading = false;
    let selfUserId: Promise<string | null> | undefined;
    let disposed = false;
    let reading = false;
    let readAgain = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const publish = (): void => {
        if (!last) return;
        const read = last;
        const current = store.getState();
        const members = referencesPreserve(
            current.members,
            read.members.map(
                (member): HappyAgentMember => ({
                    id: member.id,
                    userId: member.userId,
                    name: member.name,
                    photo: member.userId === null ? null : (photos.get(member.userId) ?? null),
                    teams: member.teams,
                    owner: member.owner,
                    joinedAt: member.joinedAt,
                    self: read.selfUserId !== null && member.userId === read.selfUserId,
                    saving: saving.has(member.id),
                    ...(refusals.has(member.id) ? { refusal: refusals.get(member.id)! } : {}),
                }),
            ),
        );
        const bots = referencesPreserve(current.bots, read.bots);
        const externalUsers = referencesPreserve(
            current.externalUsers,
            read.externalUsers.map(
                (user): HappyAgentExternalUser => ({
                    ...user,
                    saving: saving.has(user.id),
                    ...(refusals.has(user.id) ? { refusal: refusals.get(user.id)! } : {}),
                }),
            ),
        );
        const invites = referencesPreserve(
            current.invites,
            read.invites.map(
                (invite): HappyAgentInvite => ({ ...invite, saving: saving.has(invite.id) }),
            ),
        );
        const { error: _cleared, inviteNotice, ...rest } = current;
        store.setState(
            {
                ...rest,
                loading: false,
                members,
                bots: bots.length === 0 ? NO_BOTS : bots,
                externalUsers: externalUsers.length === 0 ? NO_EXTERNAL_USERS : externalUsers,
                teams: referencesPreserve(current.teams, read.teams),
                invites: invites.length === 0 ? NO_INVITES : invites,
                owner: read.owner,
                granted: referencesPreserve(current.granted, read.granted),
                manage: read.manage,
                manageTeams: read.manageTeams,
                ...(inviteNotice === undefined
                    ? {}
                    : {
                          inviteNotice:
                              inviteNotice.type === "email" &&
                              inviteNotice.saving !== saving.has(inviteNotice.id)
                                  ? { ...inviteNotice, saving: saving.has(inviteNotice.id) }
                                  : inviteNotice,
                      }),
            },
            true,
        );
    };

    /**
     * The photos of the people with these users, by user; `undefined` when
     * any read failed, so the photos already known stand. `v0/users` names at
     * most 100 people a request.
     */
    const photosRead = async (
        userIds: readonly string[],
    ): Promise<ReadonlyMap<string, HappyAgentMemberPhoto> | undefined> => {
        let batches: unknown[];
        try {
            batches = await Promise.all(
                Array.from({ length: Math.ceil(userIds.length / 100) }, (_, index) =>
                    deps.request(
                        "GET",
                        `v0/users?ids=${userIds
                            .slice(index * 100, index * 100 + 100)
                            .map(encodeURIComponent)
                            .join(",")}`,
                    ),
                ),
            );
        } catch {
            return undefined;
        }
        const read = new Map<string, HappyAgentMemberPhoto>();
        for (const user of batches.flatMap((answer) => listOf(answer, "users"))) {
            const photo = recordOf(user.photo);
            if (typeof user.id !== "string" || typeof photo?.thumbhash !== "string") continue;
            read.set(user.id, {
                url: happyAgentImageUrl(
                    deps.endpoint,
                    `/v0/users/${encodeURIComponent(user.id)}/photo`,
                    photo.thumbhash,
                ),
                thumbhash: photo.thumbhash,
            });
        }
        return read;
    };

    /**
     * Reads the photos the list doesn't hold yet, and everyone's once the last
     * read of them is a minute old, apart from the list itself: a slow or
     * failed read never holds the members back, and a failed one keeps the
     * photos already known.
     */
    const photosRefresh = (read: MembersRead): void => {
        if (photosReading || disposed) return;
        const userIds = read.members.flatMap((member) =>
            member.userId === null ? [] : [member.userId],
        );
        const stale = Date.now() - photosReadAt >= PHOTOS_REFRESH_MS;
        const asked = stale ? userIds : userIds.filter((id) => !photosAsked.has(id));
        if (asked.length === 0) return;
        photosReading = true;
        void photosRead(asked).then((answered) => {
            photosReading = false;
            if (disposed || answered === undefined) return;
            if (stale) photosReadAt = Date.now();
            for (const id of asked) {
                photosAsked.add(id);
                const photo = answered.get(id);
                if (photo) photos.set(id, photo);
                else photos.delete(id);
            }
            publish();
        });
    };

    const fetchAll = async (): Promise<MembersRead> => {
        selfUserId ??= deps.selfUserId().catch(() => {
            selfUserId = undefined;
            return null;
        });
        const [permissions, members, teams, self] = await Promise.all([
            deps.request("GET", "v0/permissions"),
            deps.request("GET", "v0/members"),
            deps.request("GET", "v0/teams"),
            selfUserId,
        ]);
        const answer = recordOf(permissions);
        const owner = answer?.owner === true;
        const granted = stringsOf(answer?.granted);
        const manage = owner || granted.includes("members.manage");
        const listed = listOf(members, "members");
        // Invites are the managers' extra, served only where the server has
        // its membership service: one refused leaves the invites already read
        // and never what the reader is, an owner included.
        const invites = manage
            ? await deps.request("GET", "v0/invites").catch(() => INVITES_UNREAD)
            : undefined;
        return {
            owner,
            granted,
            manage,
            manageTeams: owner || granted.includes("teams.manage"),
            selfUserId: self,
            members: listed.map((member) => ({
                id: String(member.accountId),
                userId: typeof member.userId === "string" ? member.userId : null,
                name: typeof member.name === "string" ? member.name : null,
                ...grantOf(member),
                joinedAt: timeOf(member.joinedAt),
            })),
            bots: happyAgentMemberBotsRead(deps.endpoint, members),
            externalUsers: happyAgentExternalUsersRead(deps.endpoint, members),
            teams: listOf(teams, "teams").flatMap((value) => {
                const team = happyCloudTeamRead(deps.endpoint, value);
                return team ? [team] : [];
            }),
            invites:
                invites === INVITES_UNREAD
                    ? (last?.invites ?? [])
                    : listOf(invites, "invites")
                          .flatMap(inviteOf)
                          .sort((left, right) => right.createdAt - left.createdAt),
        };
    };

    const timerCancel = (): void => {
        if (timer === undefined) return;
        clearTimeout(timer);
        timer = undefined;
    };

    const schedule = (): void => {
        if (disposed || listeners.size === 0 || timer !== undefined) return;
        timer = setTimeout(() => {
            timer = undefined;
            load();
        }, MEMBERS_POLL_INTERVAL_MS);
    };

    function load(): void {
        if (disposed || listeners.size === 0) return;
        if (reading) {
            readAgain = true;
            return;
        }
        timerCancel();
        reading = true;
        readAgain = false;
        void fetchAll().then(
            (read) => {
                reading = false;
                if (disposed) return;
                // A change was answered while this read was out, so it may predate it.
                if (readAgain && listeners.size > 0) return load();
                last = read;
                publish();
                photosRefresh(read);
                schedule();
            },
            (error: unknown) => {
                reading = false;
                if (disposed) return;
                if (readAgain && listeners.size > 0) return load();
                // A failed refresh keeps what was read; only the first read shows the error.
                if (store.getState().loading)
                    store.setState({ loading: false, error: happyAgentUserError(error) }, false);
                schedule();
            },
        );
    }

    /** Reads the list after a change, again where a read is already out. */
    const reread = (): void => {
        timerCancel();
        load();
    };

    /** Says why an invite change was refused, in the invite area rather than above the page. */
    const inviteRefused = (error: UserError): void => {
        store.setState({ inviteNotice: { type: "refused", error } }, false);
    };

    /**
     * Marks one member or invite as changing until the server answers. A
     * member's refusal shows on its row; an invite's in the invite area.
     */
    const change = (
        id: string,
        send: () => Promise<unknown>,
        refused: (error: unknown) => void = (error) => {
            refusals.set(id, happyCloudTeamRefusal(error));
            publish();
        },
    ): void => {
        if (disposed || saving.has(id)) return;
        saving.add(id);
        refusals.delete(id);
        const { inviteNotice, ...rest } = store.getState();
        if (inviteNotice?.type === "refused") store.setState(rest, true);
        publish();
        void send().then(
            () => {
                saving.delete(id);
                if (disposed) return;
                publish();
                reread();
            },
            (error: unknown) => {
                saving.delete(id);
                if (disposed) return;
                publish();
                refused(error);
            },
        );
    };

    const inviteCreate = (grant: HappyAgentInviteGrant, email: string | undefined): void => {
        if (disposed || store.getState().inviteCreating !== undefined) return;
        const { inviteNotice: _previous, ...rest } = store.getState();
        store.setState({ ...rest, inviteCreating: email === undefined ? "link" : "email" }, true);
        void deps
            .request("POST", "v0/invites", {
                teams: grant.teams,
                owner: grant.owner,
                ...(email === undefined ? {} : { email }),
                mutationId: crypto.randomUUID(),
            })
            .then(
                (answer) => {
                    if (disposed) return;
                    const invite = recordOf(recordOf(answer)?.invite);
                    const created = ((): HappyAgentInviteNotice | undefined => {
                        if (typeof invite?.id !== "string") return undefined;
                        const common = {
                            id: invite.id,
                            grant: grantOf(invite),
                            expiresAt: timeOf(invite.expiresAt),
                        };
                        if (email !== undefined)
                            return {
                                ...common,
                                type: "email",
                                email,
                                delivery: invite.deliveryStatus === "failed" ? "failed" : "sent",
                                saving: false,
                            };
                        return typeof invite.link === "string"
                            ? { ...common, type: "link", link: invite.link }
                            : undefined;
                    })();
                    const { inviteCreating: _done, ...current } = store.getState();
                    store.setState(
                        created === undefined
                            ? {
                                  ...current,
                                  inviteNotice: {
                                      type: "refused",
                                      error: new UserError(t().desktop.members.noInvite),
                                  },
                              }
                            : {
                                  ...current,
                                  // The address now has its invite, which a failed
                                  // email resends rather than making another.
                                  ...(created.type === "email" ? { inviteEmail: "" } : {}),
                                  inviteNotice: created,
                              },
                        true,
                    );
                    reread();
                },
                (error: unknown) => {
                    if (disposed) return;
                    const { inviteCreating: _done, ...current } = store.getState();
                    store.setState(
                        {
                            ...current,
                            inviteNotice: {
                                type: "refused",
                                error: inviteUserError(
                                    happyCloudTeamRefusal(error),
                                    t().desktop.members.tooManyInvites,
                                ),
                            },
                        },
                        true,
                    );
                },
            );
    };

    return {
        get: () => store.getState(),
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            const unsubscribe = store.subscribe(listener);
            if (listeners.size === 1) load();
            let released = false;
            return () => {
                if (released) return;
                released = true;
                unsubscribe();
                listeners.delete(listener);
                if (listeners.size === 0) timerCancel();
            };
        },
        memberUpdate(memberId, update) {
            if (update.teams === undefined && update.owner === undefined) return;
            const path = `v0/members/${encodeURIComponent(memberId)}`;
            change(
                memberId,
                async () => {
                    if (update.teams !== undefined)
                        await deps.request("PUT", `${path}/teams`, {
                            teams: update.teams,
                            mutationId: crypto.randomUUID(),
                        });
                    if (update.owner !== undefined)
                        await deps.request("PATCH", path, {
                            owner: update.owner,
                            mutationId: crypto.randomUUID(),
                        });
                },
                (error) => {
                    // The teams may have gone through before the owner flag was
                    // refused, so the list is read again either way.
                    refusals.set(memberId, happyCloudTeamRefusal(error));
                    publish();
                    reread();
                },
            );
        },
        memberRemove(memberId) {
            change(memberId, () =>
                deps.request("DELETE", `v0/members/${encodeURIComponent(memberId)}`),
            );
        },
        externalUserRemove(externalUserId) {
            if (!store.getState().manage) return;
            change(externalUserId, () =>
                deps.request("DELETE", `v0/external-users/${encodeURIComponent(externalUserId)}`),
            );
        },
        inviteEmailUpdate(value) {
            if (disposed) return;
            store.setState({ inviteEmail: value }, false);
        },
        inviteEmailCreate(grant) {
            const email = store.getState().inviteEmail.trim();
            if (email !== "") inviteCreate(grant, email);
        },
        inviteLinkCreate(grant) {
            inviteCreate(grant, undefined);
        },
        inviteNoticeDismiss() {
            const { inviteNotice: _dropped, ...rest } = store.getState();
            store.setState(rest, true);
        },
        inviteResend(inviteId) {
            change(
                inviteId,
                async () => {
                    const answer = await deps.request(
                        "POST",
                        `v0/invites/${encodeURIComponent(inviteId)}/resend`,
                    );
                    const delivery = recordOf(recordOf(answer)?.invite)?.deliveryStatus;
                    const created = store.getState().inviteNotice;
                    if (
                        disposed ||
                        created?.type !== "email" ||
                        created.id !== inviteId ||
                        (delivery !== "sent" && delivery !== "failed")
                    )
                        return;
                    store.setState({ inviteNotice: { ...created, delivery } }, false);
                },
                (error) => inviteRefused(inviteUserError(error, t().desktop.members.resendTooSoon)),
            );
        },
        inviteRevoke(inviteId) {
            change(
                inviteId,
                () => deps.request("DELETE", `v0/invites/${encodeURIComponent(inviteId)}`),
                (error) =>
                    inviteRefused(inviteUserError(error, t().desktop.members.tooManyChanges)),
            );
        },
        async serverLeave() {
            try {
                await deps.request("POST", "v0/members/leave");
            } catch (error) {
                throw happyAgentUserError(error);
            }
            await deps.serverForget();
        },
        async serverDelete(confirm) {
            try {
                await deps.request("DELETE", "v0/server", { confirm });
            } catch (error) {
                throw happyAgentUserError(error);
            }
            await deps.serverForget();
        },
        [Symbol.dispose]() {
            disposed = true;
            timerCancel();
            listeners.clear();
        },
    };
}

const INERT_SNAPSHOT: HappyAgentMembersSnapshot = {
    serverName: "",
    loading: false,
    members: [],
    bots: NO_BOTS,
    externalUsers: NO_EXTERNAL_USERS,
    teams: [],
    invites: NO_INVITES,
    owner: false,
    granted: [],
    manage: false,
    manageTeams: false,
    inviteEmail: "",
};

/** Where there are no members to show: it never reads and never changes. */
export const happyAgentMembersStoreNoop: HappyAgentMembersStore = {
    get: () => INERT_SNAPSHOT,
    subscribe: () => () => undefined,
    memberUpdate: () => undefined,
    memberRemove: () => undefined,
    externalUserRemove: () => undefined,
    inviteEmailUpdate: () => undefined,
    inviteEmailCreate: () => undefined,
    inviteLinkCreate: () => undefined,
    inviteNoticeDismiss: () => undefined,
    inviteResend: () => undefined,
    inviteRevoke: () => undefined,
    serverLeave: () => Promise.reject(new Error(t().desktop.general.notAvailableHere)),
    serverDelete: () => Promise.reject(new Error(t().desktop.general.notAvailableHere)),
    [Symbol.dispose]: () => undefined,
};
