import { happyAgentReadRetryCreate } from "./happyAgentReadRetry.js";
import { createStore } from "zustand/vanilla";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { UserError } from "../types.js";
import { happyAgentImageUrl } from "../utils/happyAgentImageUrl.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";
import { happyAgentUserError, referencesPreserve } from "./happyAgentSupport.js";
import { t } from "happy-desktop-i18n";

/**
 * `owners`: everyone whose owner flag is set, holding every permission.
 * `members`: everyone on the server. `shared_bots`: every shared bot.
 * `external_users`: everyone enabled who is mirrored in from elsewhere.
 * Nobody changes who is in any of these, and none can be deleted; the last
 * two hold no permissions, since policies say what their bots and people
 * may do. Every other team is `custom`.
 */
export type HappyCloudTeamKind = "owners" | "members" | "shared_bots" | "external_users" | "custom";

/** Whether a team follows something other than people and holds no permissions. */
export function happyCloudTeamPolicyOnly(kind: HappyCloudTeamKind): boolean {
    return kind === "shared_bots" || kind === "external_users";
}

/** The fixed palette a team's colour is picked from; the cluster refuses any other. */
export type HappyCloudTeamColor =
    | "gray"
    | "red"
    | "orange"
    | "amber"
    | "green"
    | "teal"
    | "blue"
    | "indigo"
    | "purple"
    | "pink";

export const HAPPY_CLOUD_TEAM_COLORS: readonly HappyCloudTeamColor[] = [
    "gray",
    "red",
    "orange",
    "amber",
    "green",
    "teal",
    "blue",
    "indigo",
    "purple",
    "pink",
];

/** The longest name and description the cluster takes. */
export const HAPPY_CLOUD_TEAM_NAME_MAX = 64;
export const HAPPY_CLOUD_TEAM_DESCRIPTION_MAX = 500;

/** A team's picture, addressed by its content. */
export interface HappyCloudTeamImage {
    readonly url: string;
}

/** A named group of people on the server, holding permissions (docs/teams.md). */
export interface HappyCloudTeam {
    readonly id: string;
    readonly kind: HappyCloudTeamKind;
    readonly name: string;
    readonly description: string;
    readonly color: HappyCloudTeamColor;
    readonly image: HappyCloudTeamImage | null;
    /** What being in it gives, besides what the teams containing it give. */
    readonly permissions: readonly string[];
    /**
     * The accounts directly in a custom team, the owners in `owners`; `null`
     * for `members`, `shared_bots` and `external_users`.
     */
    readonly people: readonly string[] | null;
    /** The teams directly inside it; only a custom team holds any. */
    readonly teams: readonly string[];
    /**
     * Everyone in it, through the teams inside it too; the bots in
     * `shared_bots`, the enabled external users in `external_users`.
     */
    readonly memberCount: number;
    /** What a change sends back as `If-Match`. */
    readonly version: string;
    readonly createdAt: number;
    readonly updatedAt: number;
}

/** One permission there is on the server. */
export interface HappyCloudPermission {
    readonly id: string;
    readonly description: string;
    /** Whether `members` holds it on a new server. */
    readonly member: boolean;
    /** Owners alone hold it; no team can be given it. */
    readonly ownerOnly: boolean;
}

/** Someone on the server, as a team may take them in. */
export interface HappyCloudTeamPerson {
    readonly accountId: string;
    /** `null` until they first sign in; a team takes them in before that too. */
    readonly userId: string | null;
    readonly name: string | null;
    readonly owner: boolean;
    /** The custom teams they are directly in. */
    readonly teams: readonly string[];
}

/**
 * Someone in the open team: a person with the direct memberships that put
 * them there, a shared bot in `shared_bots`, or someone mirrored in from
 * elsewhere in `external_users`.
 */
export type HappyCloudTeamMember =
    | {
          readonly kind: "person";
          readonly accountId: string;
          readonly userId: string | null;
          readonly name: string | null;
          /** The team itself when they are in it directly, or the teams inside it they are in. */
          readonly via: readonly string[];
      }
    | {
          readonly kind: "bot";
          readonly botId: string;
          readonly userId: string | null;
          readonly name: string | null;
      }
    | {
          readonly kind: "externalUser";
          readonly id: string;
          readonly userId: string | null;
          readonly name: string | null;
          /** Where they come from: `slack`, `telegram`, `happy`… */
          readonly system: string;
      };

/** The ID a roster entry is keyed by: an account, a bot or an external user. */
export function happyCloudTeamMemberId(member: HappyCloudTeamMember): string {
    return member.kind === "person"
        ? member.accountId
        : member.kind === "bot"
          ? member.botId
          : member.id;
}

/** Everyone in the open team, as its page reads it. */
export type HappyCloudTeamRoster =
    | { readonly kind: "reading" }
    | { readonly kind: "unavailable" }
    | { readonly kind: "ready"; readonly members: readonly HappyCloudTeamMember[] };

/** Choosing people or teams to put in the open team, in its own modal. */
export interface HappyCloudTeamPick {
    readonly kind: "people" | "teams";
    readonly query: string;
    /** Account or team IDs, in the order they were picked. */
    readonly selected: readonly string[];
    readonly saving: boolean;
    readonly error?: UserError;
}

/** One team's page in Settings › Teams, opened from its row. */
export interface HappyCloudTeamOpen {
    readonly teamId: string;
    readonly roster: HappyCloudTeamRoster;
    readonly pick?: HappyCloudTeamPick;
    /** The person or team whose removal is on its way to the cluster. */
    readonly removing?: { readonly kind: "person" | "team"; readonly id: string };
    /** The permissions being saved, shown as asked until the cluster answers. */
    readonly permissionsSaving?: readonly string[];
    /** Why the last change on the page did not go through. */
    readonly error?: UserError;
}

/** A team's name, description and colour, as its details modal holds them. */
export interface HappyCloudTeamDraft {
    readonly name: string;
    readonly description: string;
    readonly color: HappyCloudTeamColor;
}

export interface HappyCloudTeamDetails {
    /** The team it describes; absent while a new one is being made. */
    readonly teamId?: string;
    readonly draft: HappyCloudTeamDraft;
    readonly edited: boolean;
    readonly saving: boolean;
    readonly imageSaving: boolean;
    readonly error?: UserError;
}

export interface HappyCloudTeamDeletion {
    readonly teamId: string;
    readonly name: string;
    readonly deleting: boolean;
    readonly error?: UserError;
}

export interface HappyCloudTeamsSnapshot {
    /** True until the first answer, so "no teams" is never claimed early. */
    readonly loading: boolean;
    /** `owners`, `members`, `shared_bots`, `external_users`, then the custom teams by name. */
    readonly teams: readonly HappyCloudTeam[];
    /** Every permission there is, in the cluster's order. */
    readonly permissions: readonly HappyCloudPermission[];
    /** What the reader holds. */
    readonly granted: readonly string[];
    /** Whether the reader is an owner, who holds everything. */
    readonly owner: boolean;
    /** Whether the reader holds `teams.manage`. */
    readonly manage: boolean;
    /** Everyone on the server, by name, for putting someone in a team. */
    readonly people: readonly HappyCloudTeamPerson[];
    /** The team page on screen in place of the list. */
    readonly open?: HappyCloudTeamOpen;
    /** The details modal, over the page or, for a new team, over the list. */
    readonly details?: HappyCloudTeamDetails;
    readonly deletion?: HappyCloudTeamDeletion;
    /** Why the list could not be read. */
    readonly error?: UserError;
}

/**
 * Settings › Teams on Happy Cloud: the server's teams, what each holds and
 * who is in it. The list follows `team.*` and `member.updated` while it is on
 * screen and is read again on each; nothing is polled. A team's page changes
 * its permissions, people and nested teams one step at a time, each saved as
 * it is made; its name, description, colour and picture are changed in its
 * details modal.
 */
export interface HappyCloudTeamsStore {
    get(): HappyCloudTeamsSnapshot;
    subscribe(listener: () => void): () => void;
    teamOpen(teamId: string): void;
    teamClose(): void;
    teamDetailsOpen(): void;
    /** Opens the details modal for a new team; only for `teams.manage`. */
    teamCreateOpen(): void;
    teamDetailsClose(): void;
    teamNameUpdate(value: string): void;
    teamDescriptionUpdate(value: string): void;
    teamColorUpdate(color: HappyCloudTeamColor): void;
    teamDetailsSave(): void;
    teamImageUpload(image: Blob): void;
    teamImageRemove(): void;
    /**
     * Gives the open team a permission or takes it away; never on `owners`,
     * `shared_bots` or `external_users`.
     */
    teamPermissionUpdate(permissionId: string, held: boolean): void;
    /** Opens the modal to put people in the open custom team. */
    teamPeoplePickOpen(): void;
    /** Opens the modal to put teams inside the open custom team. */
    teamTeamsPickOpen(): void;
    teamPickQueryUpdate(value: string): void;
    /** Picks an account or a team, or drops one already picked. */
    teamPickToggle(id: string): void;
    /** Puts everyone picked in, one at a time. */
    teamPickAdd(): void;
    teamPickClose(): void;
    teamPersonRemove(accountId: string): void;
    teamTeamRemove(childId: string): void;
    /** Asks to delete the team in the details modal; only a custom team. */
    teamDeleteOpen(): void;
    teamDeleteClose(): void;
    teamDelete(): void;
    [Symbol.dispose](): void;
}

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null
        ? (value as Record<string, unknown>)
        : undefined;
}

function listOf(value: unknown): readonly unknown[] {
    return Array.isArray(value) ? value : [];
}

function stringList(value: unknown): readonly string[] {
    return listOf(value).filter((entry): entry is string => typeof entry === "string");
}

function teamKindRead(value: unknown): HappyCloudTeamKind | undefined {
    return value === "owners" ||
        value === "members" ||
        value === "shared_bots" ||
        value === "external_users" ||
        value === "custom"
        ? value
        : undefined;
}

/** A team as the cluster sends it, or nothing for one this client can't read whole. */
export function happyCloudTeamRead(endpoint: string, value: unknown): HappyCloudTeam | undefined {
    const entry = recordOf(value);
    const kind = teamKindRead(entry?.kind);
    if (!entry || typeof entry.id !== "string" || !kind) return undefined;
    const image = recordOf(entry.image);
    return {
        id: entry.id,
        kind,
        name: typeof entry.name === "string" ? entry.name : entry.id,
        description: typeof entry.description === "string" ? entry.description : "",
        color: HAPPY_CLOUD_TEAM_COLORS.find((color) => color === entry.color) ?? "gray",
        image:
            typeof image?.url === "string" && typeof image.digest === "string"
                ? { url: happyAgentImageUrl(endpoint, image.url, image.digest) }
                : null,
        permissions: stringList(entry.permissions),
        people: entry.people === null ? null : stringList(entry.people),
        teams: stringList(entry.teams),
        memberCount: typeof entry.memberCount === "number" ? entry.memberCount : 0,
        version: typeof entry.version === "string" ? entry.version : "",
        createdAt: typeof entry.createdAt === "number" ? entry.createdAt : 0,
        updatedAt: typeof entry.updatedAt === "number" ? entry.updatedAt : 0,
    };
}

/**
 * One entry of a team page's `members`: a person by `accountId`, a shared bot
 * by `botId`, or an external user by `id` with its `system`.
 */
export function happyCloudTeamMemberRead(value: unknown): HappyCloudTeamMember | undefined {
    const member = recordOf(value);
    if (!member) return undefined;
    const userId = typeof member.userId === "string" ? member.userId : null;
    const name = typeof member.name === "string" ? member.name : null;
    if (typeof member.accountId === "string")
        return {
            kind: "person",
            accountId: member.accountId,
            userId,
            name,
            via: stringList(member.via),
        };
    if (typeof member.botId === "string") return { kind: "bot", botId: member.botId, userId, name };
    if (typeof member.id === "string")
        return {
            kind: "externalUser",
            id: member.id,
            userId,
            name,
            system: typeof member.system === "string" ? member.system : "",
        };
    return undefined;
}

/**
 * A refused team or membership change in words about what happened. The
 * cluster's refusals of who may give what (docs/teams.md 3.5) arrive as
 * these codes; anything else keeps the cluster's own words.
 */
export function happyCloudTeamRefusal(error: unknown): UserError {
    const refused = happyAgentUserError(error);
    const reworded = (message: string): UserError => new UserError(message, refused.code, error);
    switch (refused.code) {
        case "not_held":
            return reworded(t().desktop.teams.notHeld);
        case "not_owner":
            return reworded(t().desktop.teams.notOwner);
        case "owner_only":
            return reworded(t().desktop.teams.ownerOnly);
        case "unknown_permission":
            return reworded(t().desktop.teams.unknownPermission);
        case "team_cycle":
            return reworded(t().desktop.teams.teamCycle);
        case "too_many_nested":
            return reworded(t().desktop.teams.tooManyNested);
        case "too_many_teams":
            return reworded(t().desktop.teams.tooManyTeams);
        case "last_owner":
            return reworded(t().desktop.teams.lastOwner);
        case "derived_team":
            return reworded(t().desktop.teams.derivedTeam);
        case "team_taken":
            return reworded(t().desktop.teams.teamTaken);
        default:
            break;
    }
    // A stale `If-Match` answers with the version the team is at now.
    if (
        error instanceof HappyCloudRequestRefusal &&
        error.status === 409 &&
        typeof recordOf(error.body)?.currentVersion === "string"
    )
        return reworded("This team changed meanwhile. It shows the latest now; try again.");
    // Anything else, such as a missing route permission, is in the cluster's words.
    return refused;
}

/**
 * What being in `teamId` gives (docs/teams.md 3.5): its own permissions and
 * those of every team containing it, transitively. `owners` gives everything.
 */
export function happyCloudTeamGives(
    teams: readonly HappyCloudTeam[],
    permissions: readonly HappyCloudPermission[],
    teamId: string,
): ReadonlySet<string> {
    const gives = new Set<string>();
    const seen = new Set<string>();
    const queue = [teamId];
    while (queue.length > 0) {
        const id = queue.pop()!;
        if (seen.has(id)) continue;
        seen.add(id);
        const team = teams.find((entry) => entry.id === id);
        if (!team) continue;
        if (team.kind === "owners") return new Set(permissions.map((entry) => entry.id));
        for (const permission of team.permissions) gives.add(permission);
        for (const parent of teams) if (parent.teams.includes(id)) queue.push(parent.id);
    }
    return gives;
}

/** Whether the reader holds everything in `wanted`, as owners always do. */
export function happyCloudTeamsHolds(
    snapshot: Pick<HappyCloudTeamsSnapshot, "owner" | "granted">,
    wanted: Iterable<string>,
): boolean {
    if (snapshot.owner) return true;
    for (const permission of wanted) if (!snapshot.granted.includes(permission)) return false;
    return true;
}

/**
 * Whether putting `childId` inside `parentId` would put a team inside itself:
 * the parent is the child, or already inside it, transitively.
 */
export function happyCloudTeamWouldCycle(
    teams: readonly HappyCloudTeam[],
    parentId: string,
    childId: string,
): boolean {
    const seen = new Set<string>();
    const queue = [childId];
    while (queue.length > 0) {
        const id = queue.pop()!;
        if (id === parentId) return true;
        if (seen.has(id)) continue;
        seen.add(id);
        queue.push(...(teams.find((entry) => entry.id === id)?.teams ?? []));
    }
    return false;
}

const DRAFT_EMPTY: HappyCloudTeamDraft = { name: "", description: "", color: "blue" };

function teamDraft(team: HappyCloudTeam): HappyCloudTeamDraft {
    return { name: team.name, description: team.description, color: team.color };
}

const PEOPLE_NONE: readonly HappyCloudTeamPerson[] = [];

export function happyCloudTeamsStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    /** Where the server serves team pictures from. */
    readonly endpoint: string;
    /** Where `team.*` and `member.updated` arrive, each a hint to read the list again. */
    readonly sync?: HappyAgentSync;
}): HappyCloudTeamsStore {
    const store = createStore<HappyCloudTeamsSnapshot>()(() => ({
        loading: true,
        teams: [],
        permissions: [],
        granted: [],
        owner: false,
        manage: false,
        people: PEOPLE_NONE,
    }));
    const listeners = new Set<() => void>();
    let disposed = false;
    let reading = false;
    let readAgain = false;
    let follow: AbortController | undefined;
    /** The team's settings the open details were last drawn from; a field unlike them is the reader's edit. */
    let detailsBase: HappyCloudTeamDraft = DRAFT_EMPTY;
    const teamPath = (id: string): string => `v0/teams/${encodeURIComponent(id)}`;

    const teamRead = (value: unknown): HappyCloudTeam | undefined =>
        happyCloudTeamRead(deps.endpoint, value);

    const rosterRead = (page: unknown): HappyCloudTeamRoster => {
        const members = recordOf(page)?.members;
        if (!Array.isArray(members)) return { kind: "unavailable" };
        return {
            kind: "ready",
            members: members
                .flatMap((value) => {
                    const member = happyCloudTeamMemberRead(value);
                    return member ? [member] : [];
                })
                .sort((left, right) => (left.name ?? "").localeCompare(right.name ?? "")),
        };
    };

    const read = async (): Promise<void> => {
        const [list, permissions, members] = await Promise.all([
            deps.request("GET", "v0/teams"),
            deps.request("GET", "v0/permissions"),
            deps.request("GET", "v0/members"),
        ]);
        if (disposed) return;
        const teams = listOf(recordOf(list)?.teams).flatMap((value) => {
            const team = teamRead(value);
            return team ? [team] : [];
        });
        const answer = recordOf(permissions);
        const registry = listOf(answer?.permissions).flatMap((value): HappyCloudPermission[] => {
            const entry = recordOf(value);
            if (typeof entry?.id !== "string") return [];
            return [
                {
                    id: entry.id,
                    description: typeof entry.description === "string" ? entry.description : "",
                    member: entry.member === true,
                    ownerOnly: entry.ownerOnly === true,
                },
            ];
        });
        const granted = stringList(answer?.granted);
        const people = listOf(recordOf(members)?.members)
            .flatMap((value): HappyCloudTeamPerson[] => {
                const member = recordOf(value);
                if (typeof member?.accountId !== "string") return [];
                return [
                    {
                        accountId: member.accountId,
                        userId: typeof member.userId === "string" ? member.userId : null,
                        name: typeof member.name === "string" ? member.name : null,
                        owner: member.owner === true,
                        teams: stringList(member.teams),
                    },
                ];
            })
            .sort((left, right) => (left.name ?? "").localeCompare(right.name ?? ""));
        const current = store.getState();
        const { error: _cleared, ...rest } = current;
        const kept = referencesPreserve(current.people, people);
        store.setState(
            {
                ...rest,
                loading: false,
                teams: referencesPreserve(current.teams, teams),
                permissions: referencesPreserve(current.permissions, registry),
                granted: referencesPreserve(current.granted, granted),
                owner: answer?.owner === true,
                manage: answer?.owner === true || granted.includes("teams.manage"),
                people: kept.length === 0 ? PEOPLE_NONE : kept,
            },
            true,
        );
        openFollow();
        const open = store.getState().open;
        if (open) rosterLoad(open.teamId);
    };

    /**
     * Keeps the page and its details modal on their team: each untouched field
     * takes the latest setting, and a team deleted elsewhere takes its page
     * and modal with it back to the list.
     */
    const openFollow = (): void => {
        const { open, details, teams } = store.getState();
        const teamId = open?.teamId ?? details?.teamId;
        if (teamId === undefined) return;
        const team = teams.find((entry) => entry.id === teamId);
        if (!team) {
            if (open?.removing !== undefined || open?.pick?.saving || open?.permissionsSaving)
                return;
            if (details?.saving || details?.imageSaving) return;
            const { open: _gone, details: _closed, ...rest } = store.getState();
            store.setState(rest, true);
            return;
        }
        if (!details || details.teamId === undefined || details.saving) return;
        const latest = teamDraft(team);
        const typed = details.draft;
        const draft: HappyCloudTeamDraft = {
            name: typed.name === detailsBase.name ? latest.name : typed.name,
            description:
                typed.description === detailsBase.description
                    ? latest.description
                    : typed.description,
            color: typed.color === detailsBase.color ? latest.color : typed.color,
        };
        detailsBase = latest;
        if (JSON.stringify(draft) === JSON.stringify(details.draft)) return;
        store.setState({ details: { ...details, draft } }, false);
    };

    function load(): void {
        if (disposed || listeners.size === 0) return;
        if (reading) {
            readAgain = true;
            return;
        }
        reading = true;
        readAgain = false;
        void read()
            .then(retry.reset, (error: unknown) => {
                if (disposed) return;
                if (listeners.size > 0) retry.failed(error);
                const refused =
                    error instanceof UserError && error.code === "not_found"
                        ? new UserError(t().desktop.teams.noTeamsYet, "not_found", error)
                        : happyAgentUserError(error);
                if (store.getState().loading)
                    store.setState({ loading: false, error: refused }, false);
            })
            .finally(() => {
                reading = false;
                if (readAgain) load();
            });
    }

    const retry = happyAgentReadRetryCreate(load);

    /** Reads who is in the open team, keeping what the page shows if the read fails. */
    const rosterLoad = (teamId: string): void => {
        void deps.request("GET", teamPath(teamId)).then(
            (page) => {
                if (disposed) return;
                pageAnswered(teamId, page);
            },
            () => {
                const open = store.getState().open;
                if (disposed || open?.teamId !== teamId || open.roster.kind !== "reading") return;
                store.setState({ open: { ...open, roster: { kind: "unavailable" } } }, false);
            },
        );
    };

    /** Takes a team the cluster answered with into the list. */
    const teamAnswered = (value: unknown): HappyCloudTeam | undefined => {
        const team = teamRead(value);
        if (!team) return undefined;
        const teams = store.getState().teams;
        store.setState(
            {
                teams: teams.some((entry) => entry.id === team.id)
                    ? teams.map((entry) => (entry.id === team.id ? team : entry))
                    : [...teams, team],
            },
            false,
        );
        return team;
    };

    /** Takes a team page, `{ team, members }`, as the cluster answered a read or a change. */
    const pageAnswered = (teamId: string, page: unknown): void => {
        teamAnswered(recordOf(page)?.team);
        const open = store.getState().open;
        if (open?.teamId !== teamId) return;
        const roster = rosterRead(page);
        if (roster.kind !== "ready") return;
        const before = open.roster;
        store.setState(
            {
                open: {
                    ...open,
                    roster:
                        before.kind === "ready"
                            ? {
                                  kind: "ready",
                                  members: referencesPreserve(before.members, roster.members),
                              }
                            : roster,
                },
            },
            false,
        );
    };

    const followStart = (): void => {
        const sync = deps.sync;
        if (!sync || follow || disposed) return;
        const active = new AbortController();
        follow = active;
        void (async () => {
            let greeted = false;
            for await (const input of sync.follow({
                signal: active.signal,
                events: ["team.created", "team.updated", "team.removed", "member.updated"],
            })) {
                const greeting = !greeted;
                greeted = true;
                if (input.kind === "error" || (greeting && input.kind !== "update")) continue;
                load();
            }
        })().catch(() => undefined);
    };

    const teamOf = (id: string): HappyCloudTeam | undefined =>
        store.getState().teams.find((team) => team.id === id);
    /** The page's team, for a reader who may change it. */
    const openTeam = (): HappyCloudTeam | undefined => {
        const { open, manage } = store.getState();
        return disposed || !manage || !open ? undefined : teamOf(open.teamId);
    };
    const detailsUpdate = (change: Partial<HappyCloudTeamDetails>): void => {
        const details = store.getState().details;
        if (details) store.setState({ details: { ...details, ...change } }, false);
    };
    const pickUpdate = (change: Partial<HappyCloudTeamPick>): void => {
        const open = store.getState().open;
        if (open?.pick)
            store.setState({ open: { ...open, pick: { ...open.pick, ...change } } }, false);
    };
    /** Whether the modal is on Shared Bots or External Users, which nobody changes. */
    const detailsFixed = (details: HappyCloudTeamDetails): boolean => {
        const team = details.teamId === undefined ? undefined : teamOf(details.teamId);
        return team !== undefined && happyCloudTeamPolicyOnly(team.kind);
    };
    const draftUpdate = (change: Partial<HappyCloudTeamDraft>): void => {
        const { details, manage } = store.getState();
        if (!details || !manage || details.saving || detailsFixed(details)) return;
        const { error: _cleared, ...rest } = details;
        store.setState(
            { details: { ...rest, edited: true, draft: { ...details.draft, ...change } } },
            false,
        );
    };

    /** One change to a team's own fields, named by the version it replaces. */
    const teamPatch = (team: HappyCloudTeam, body: Record<string, unknown>): Promise<unknown> =>
        deps.request(
            "PATCH",
            teamPath(team.id),
            { ...body, mutationId: crypto.randomUUID() },
            { "if-match": team.version },
        );

    /** Sends a picture change for the team in the modal, then reads the list again. */
    const imageChange = (send: (team: HappyCloudTeam) => Promise<unknown>): void => {
        const { details, manage } = store.getState();
        const team = details?.teamId === undefined ? undefined : teamOf(details.teamId);
        if (disposed || !manage || !details || !team || details.saving || details.imageSaving)
            return;
        if (happyCloudTeamPolicyOnly(team.kind)) return;
        const { error: _cleared, ...rest } = details;
        store.setState({ details: { ...rest, imageSaving: true } }, false);
        void send(team).then(
            (answer) => {
                if (disposed) return;
                teamAnswered(recordOf(answer)?.team);
                detailsUpdate({ imageSaving: false });
                load();
            },
            (error: unknown) => {
                if (disposed) return;
                detailsUpdate({ imageSaving: false, error: happyCloudTeamRefusal(error) });
                load();
            },
        );
    };

    /** Takes one person or team out of the page's custom team, saved at once. */
    const memberRemove = (kind: "person" | "team", id: string): void => {
        const team = openTeam();
        const open = store.getState().open;
        if (!team || !open || team.kind !== "custom" || open.removing !== undefined) return;
        const listed = kind === "person" ? (team.people ?? []) : team.teams;
        if (!listed.includes(id)) return;
        const { error: _cleared, ...rest } = open;
        store.setState({ open: { ...rest, removing: { kind, id } } }, false);
        void deps
            .request(
                "DELETE",
                `${teamPath(team.id)}/${kind === "person" ? "people" : "teams"}/${encodeURIComponent(id)}`,
            )
            .then(
                (page) => {
                    if (disposed) return;
                    const { removing: _done, ...after } = store.getState().open ?? open;
                    store.setState({ open: after }, false);
                    pageAnswered(team.id, page);
                    load();
                },
                (error: unknown) => {
                    if (disposed) return;
                    const { removing: _done, ...after } = store.getState().open ?? open;
                    store.setState(
                        { open: { ...after, error: happyCloudTeamRefusal(error) } },
                        false,
                    );
                    load();
                },
            );
    };

    const pickOpen = (kind: HappyCloudTeamPick["kind"]): void => {
        const team = openTeam();
        const open = store.getState().open;
        // Only a custom team takes people and teams in.
        if (!team || !open || team.kind !== "custom" || open.pick?.saving) return;
        store.setState(
            { open: { ...open, pick: { kind, query: "", selected: [], saving: false } } },
            false,
        );
    };

    return {
        get: () => store.getState(),
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            const unsubscribe = store.subscribe(listener);
            if (listeners.size === 1) {
                followStart();
                // Subscribing during React's commit never publishes synchronously.
                queueMicrotask(load);
            }
            return () => {
                unsubscribe();
                listeners.delete(listener);
                if (listeners.size > 0) return;
                retry.reset();
                follow?.abort();
                follow = undefined;
            };
        },
        teamOpen(teamId) {
            if (disposed || !teamOf(teamId)) return;
            store.setState({ open: { teamId, roster: { kind: "reading" } } }, false);
            rosterLoad(teamId);
        },
        teamClose() {
            const { open, details, ...rest } = store.getState();
            if (disposed || !open || open.removing !== undefined || open.pick?.saving) return;
            if (open.permissionsSaving) return;
            if (details?.saving || details?.imageSaving) return;
            store.setState(rest, true);
        },
        teamDetailsOpen() {
            const { open, details } = store.getState();
            const team = open ? teamOf(open.teamId) : undefined;
            if (disposed || !team || details) return;
            detailsBase = teamDraft(team);
            store.setState(
                {
                    details: {
                        teamId: team.id,
                        draft: teamDraft(team),
                        edited: false,
                        saving: false,
                        imageSaving: false,
                    },
                },
                false,
            );
        },
        teamCreateOpen() {
            const { manage, details } = store.getState();
            if (disposed || !manage || details) return;
            store.setState(
                {
                    details: {
                        draft: DRAFT_EMPTY,
                        edited: false,
                        saving: false,
                        imageSaving: false,
                    },
                },
                false,
            );
        },
        teamDetailsClose() {
            const { details, ...rest } = store.getState();
            if (disposed || !details || details.saving || details.imageSaving) return;
            store.setState(rest, true);
        },
        teamNameUpdate(value) {
            const details = store.getState().details;
            // `owners` and `members` keep their names.
            const team = details?.teamId === undefined ? undefined : teamOf(details.teamId);
            if (team && team.kind !== "custom") return;
            draftUpdate({ name: value });
        },
        teamDescriptionUpdate(value) {
            draftUpdate({ description: value });
        },
        teamColorUpdate(color) {
            draftUpdate({ color });
        },
        teamDetailsSave() {
            const { details, manage } = store.getState();
            if (disposed || !manage || !details || details.saving || details.imageSaving) return;
            if (detailsFixed(details)) return;
            const { error: _cleared, ...rest } = details;
            const draft = details.draft;
            const name = draft.name.trim();
            const description = draft.description.trim();
            const refuse = (message: string): void =>
                store.setState({ details: { ...rest, error: new UserError(message) } }, false);
            if (name === "") return refuse(t().desktop.teams.nameEmpty);
            if (name.length > HAPPY_CLOUD_TEAM_NAME_MAX)
                return refuse(
                    t().desktop.teams.nameTooLong({ max: String(HAPPY_CLOUD_TEAM_NAME_MAX) }),
                );
            if (description.length > HAPPY_CLOUD_TEAM_DESCRIPTION_MAX)
                return refuse(
                    t().desktop.teams.descriptionTooLong({
                        max: String(HAPPY_CLOUD_TEAM_DESCRIPTION_MAX),
                    }),
                );
            const team = details.teamId === undefined ? undefined : teamOf(details.teamId);
            if (details.teamId !== undefined && !team)
                return refuse(t().desktop.teams.deletedMeanwhile);
            const body: Record<string, unknown> = team
                ? {
                      ...(team.kind !== "custom" || name === detailsBase.name ? {} : { name }),
                      ...(description === detailsBase.description ? {} : { description }),
                      ...(draft.color === detailsBase.color ? {} : { color: draft.color }),
                  }
                : { name, description, color: draft.color, mutationId: crypto.randomUUID() };
            if (team && Object.keys(body).length === 0) {
                const { details: _unchanged, ...after } = store.getState();
                store.setState(after, true);
                return;
            }
            store.setState({ details: { ...rest, saving: true } }, false);
            void (team ? teamPatch(team, body) : deps.request("POST", "v0/teams", body)).then(
                (answer) => {
                    if (disposed) return;
                    const answered = teamAnswered(recordOf(answer)?.team);
                    const { details: _saved, ...after } = store.getState();
                    // A new team's page opens once the cluster names it.
                    store.setState(
                        !team && answered
                            ? {
                                  ...after,
                                  open: { teamId: answered.id, roster: { kind: "reading" } },
                              }
                            : after,
                        true,
                    );
                    if (!team && answered) rosterLoad(answered.id);
                    load();
                },
                (error: unknown) => {
                    if (disposed) return;
                    detailsUpdate({ saving: false, error: happyCloudTeamRefusal(error) });
                    load();
                },
            );
        },
        teamImageUpload(image) {
            imageChange((team) => deps.request("PUT", `${teamPath(team.id)}/image`, image));
        },
        teamImageRemove() {
            imageChange((team) => deps.request("DELETE", `${teamPath(team.id)}/image`));
        },
        teamPermissionUpdate(permissionId, held) {
            const team = openTeam();
            const { open, permissions } = store.getState();
            if (!team || !open || team.kind === "owners" || open.permissionsSaving) return;
            // Policies, not permissions, say what shared bots and external users may do.
            if (happyCloudTeamPolicyOnly(team.kind)) return;
            const permission = permissions.find((entry) => entry.id === permissionId);
            if (!permission || permission.ownerOnly) return;
            if (team.permissions.includes(permissionId) === held) return;
            const next = held
                ? [...team.permissions, permissionId]
                : team.permissions.filter((id) => id !== permissionId);
            const { error: _cleared, ...rest } = open;
            store.setState({ open: { ...rest, permissionsSaving: next } }, false);
            void teamPatch(team, { permissions: next }).then(
                (answer) => {
                    if (disposed) return;
                    // The answered team and the end of the wait land together, so nothing flickers.
                    const answered = teamRead(recordOf(answer)?.team);
                    const teams = store.getState().teams;
                    const { permissionsSaving: _done, ...after } = store.getState().open ?? open;
                    store.setState(
                        {
                            ...(answered
                                ? {
                                      teams: teams.map((entry) =>
                                          entry.id === answered.id ? answered : entry,
                                      ),
                                  }
                                : {}),
                            open: after,
                        },
                        false,
                    );
                    load();
                },
                (error: unknown) => {
                    if (disposed) return;
                    const { permissionsSaving: _done, ...after } = store.getState().open ?? open;
                    store.setState(
                        { open: { ...after, error: happyCloudTeamRefusal(error) } },
                        false,
                    );
                    load();
                },
            );
        },
        teamPeoplePickOpen() {
            pickOpen("people");
        },
        teamTeamsPickOpen() {
            pickOpen("teams");
        },
        teamPickQueryUpdate(value) {
            pickUpdate({ query: value });
        },
        teamPickToggle(id) {
            const pick = store.getState().open?.pick;
            if (!pick || pick.saving) return;
            pickUpdate({
                selected: pick.selected.includes(id)
                    ? pick.selected.filter((entry) => entry !== id)
                    : [...pick.selected, id],
            });
        },
        teamPickAdd() {
            const team = openTeam();
            const open = store.getState().open;
            const pick = open?.pick;
            if (!team || !open || !pick || pick.saving || pick.selected.length === 0) return;
            const { error: _cleared, ...rest } = pick;
            store.setState({ open: { ...open, pick: { ...rest, saving: true } } }, false);
            const segment = pick.kind === "people" ? "people" : "teams";
            // One at a time, so the last answer is the page with everyone added.
            void pick.selected
                .reduce<Promise<unknown>>(
                    (before, id) =>
                        before.then(() =>
                            deps.request(
                                "PUT",
                                `${teamPath(team.id)}/${segment}/${encodeURIComponent(id)}`,
                            ),
                        ),
                    Promise.resolve(undefined),
                )
                .then(
                    (page) => {
                        if (disposed) return;
                        const current = store.getState().open;
                        if (current) {
                            const { pick: _added, ...after } = current;
                            store.setState({ open: after }, false);
                        }
                        pageAnswered(team.id, page);
                        load();
                    },
                    (error: unknown) => {
                        if (disposed) return;
                        pickUpdate({ saving: false, error: happyCloudTeamRefusal(error) });
                        load();
                    },
                );
        },
        teamPickClose() {
            const open = store.getState().open;
            if (disposed || !open?.pick || open.pick.saving) return;
            const { pick: _closed, ...rest } = open;
            store.setState({ open: rest }, false);
        },
        teamPersonRemove(accountId) {
            memberRemove("person", accountId);
        },
        teamTeamRemove(childId) {
            memberRemove("team", childId);
        },
        teamDeleteOpen() {
            const current = store.getState();
            const details = current.details;
            const team = details?.teamId === undefined ? undefined : teamOf(details.teamId);
            if (
                disposed ||
                !current.manage ||
                !team ||
                team.kind !== "custom" ||
                details?.saving ||
                details?.imageSaving ||
                current.deletion?.deleting
            )
                return;
            const { details: _closed, ...rest } = current;
            store.setState(
                { ...rest, deletion: { teamId: team.id, name: team.name, deleting: false } },
                true,
            );
        },
        teamDeleteClose() {
            const { deletion, ...rest } = store.getState();
            if (disposed || !deletion || deletion.deleting) return;
            store.setState(rest, true);
        },
        teamDelete() {
            const deletion = store.getState().deletion;
            const team = deletion ? teamOf(deletion.teamId) : undefined;
            if (disposed || !deletion || deletion.deleting) return;
            const { error: _cleared, ...rest } = deletion;
            store.setState({ deletion: { ...rest, deleting: true } }, false);
            void deps
                .request(
                    "DELETE",
                    teamPath(deletion.teamId),
                    undefined,
                    team ? { "if-match": team.version } : undefined,
                )
                .then(
                    () => {
                        if (disposed) return;
                        const { deletion: _done, ...after } = store.getState();
                        if (after.open?.teamId === deletion.teamId) {
                            const { open: _gone, ...without } = after;
                            store.setState(without, true);
                        } else store.setState(after, true);
                        load();
                    },
                    (error: unknown) => {
                        if (disposed) return;
                        store.setState(
                            {
                                deletion: {
                                    ...rest,
                                    deleting: false,
                                    error: happyCloudTeamRefusal(error),
                                },
                            },
                            false,
                        );
                        load();
                    },
                );
        },
        [Symbol.dispose]() {
            disposed = true;
            retry.reset();
            follow?.abort();
            follow = undefined;
            listeners.clear();
        },
    };
}

const INERT_SNAPSHOT: HappyCloudTeamsSnapshot = {
    loading: false,
    teams: [],
    permissions: [],
    granted: [],
    owner: false,
    manage: false,
    people: PEOPLE_NONE,
};

/** For a connection without teams: nothing to read, nothing ever loads. */
export const happyCloudTeamsStoreNoop: HappyCloudTeamsStore = {
    get: () => INERT_SNAPSHOT,
    subscribe: () => () => undefined,
    teamOpen: () => undefined,
    teamClose: () => undefined,
    teamDetailsOpen: () => undefined,
    teamCreateOpen: () => undefined,
    teamDetailsClose: () => undefined,
    teamNameUpdate: () => undefined,
    teamDescriptionUpdate: () => undefined,
    teamColorUpdate: () => undefined,
    teamDetailsSave: () => undefined,
    teamImageUpload: () => undefined,
    teamImageRemove: () => undefined,
    teamPermissionUpdate: () => undefined,
    teamPeoplePickOpen: () => undefined,
    teamTeamsPickOpen: () => undefined,
    teamPickQueryUpdate: () => undefined,
    teamPickToggle: () => undefined,
    teamPickAdd: () => undefined,
    teamPickClose: () => undefined,
    teamPersonRemove: () => undefined,
    teamTeamRemove: () => undefined,
    teamDeleteOpen: () => undefined,
    teamDeleteClose: () => undefined,
    teamDelete: () => undefined,
    [Symbol.dispose]: () => undefined,
};
