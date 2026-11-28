import { createStore } from "zustand/vanilla";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { UserError } from "../types.js";
import { happyAgentImageUrl } from "../utils/happyAgentImageUrl.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";
import { happyAgentUserError, referencesPreserve } from "./happyAgentSupport.js";
import {
    HAPPY_AGENT_ZONE_POLICY_CODE_START,
    happyAgentZoneDiagnosticsRead,
    happyAgentZoneInstallationRead,
    happyAgentZonePluginRead,
    happyAgentZonePolicyRead,
    happyAgentZonePolicySample,
    happyAgentZonePolicyTargetKey,
    happyAgentZonePolicyTestRead,
    type HappyAgentZonePlugin,
    type HappyAgentZonePolicy,
    type HappyAgentZonePolicyPage,
    type HappyAgentZonePolicyTarget,
    type HappyAgentZoneReach,
} from "./happyAgentZoneReach.js";

/** The fixed palette a zone's colour is picked from; the cluster refuses any other. */
export type HappyAgentZoneColor =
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

export const HAPPY_AGENT_ZONE_COLORS: readonly HappyAgentZoneColor[] = [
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
export const HAPPY_AGENT_ZONE_NAME_MAX = 64;
export const HAPPY_AGENT_ZONE_DESCRIPTION_MAX = 2000;
/** The longest policy description and code the cluster takes (docs/policies.md §1). */
export const HAPPY_AGENT_ZONE_POLICY_DESCRIPTION_MAX = 500;
export const HAPPY_AGENT_ZONE_POLICY_CODE_MAX = 16 * 1024;

/** A picture the server serves, addressed by its content so a new one is never cached as the old. */
export interface HappyAgentZoneImage {
    readonly url: string;
}

/** Someone a restricted zone lets in: a person by user ID, or everyone in a team. */
export interface HappyAgentZonePrincipal {
    readonly kind: "user" | "team";
    readonly id: string;
}

/**
 * Whether the zone's agents reach the internet. Off leaves out web tools and
 * gives commands no network, even in Full access; the zone's plugins and git
 * still work.
 */
export type HappyAgentZoneInternet = "on" | "off";

/**
 * Which computers the zone's agents may use: those listing no zone or this
 * one, only those listing this one, or none.
 */
export type HappyAgentZoneCompute = "any" | "listed" | "none";

export interface HappyAgentZoneSettings {
    readonly internet: HappyAgentZoneInternet;
    readonly compute: HappyAgentZoneCompute;
}

const ZONE_INTERNET: readonly HappyAgentZoneInternet[] = ["on", "off"];
const ZONE_COMPUTE: readonly HappyAgentZoneCompute[] = ["any", "listed", "none"];

/**
 * One of the server's zones. An agent in no zone runs on the server's
 * defaults; a zone replaces them for the agents that join it, once.
 */
export interface HappyAgentZone {
    readonly id: string;
    readonly name: string;
    /** What the zone is for; the permission reviewer reads it when an agent asks to join. */
    readonly description: string;
    /** Only the listed people, teams and bots may join; anyone may join an open zone. */
    readonly restricted: boolean;
    readonly color: HappyAgentZoneColor;
    readonly image: HappyAgentZoneImage | null;
    /** Who may join a restricted zone, possibly nobody; `null` on an open zone. */
    readonly members: readonly HappyAgentZonePrincipal[] | null;
    /** The bots whose agents may join a restricted zone, by bot ID; empty on an open zone. */
    readonly bots: readonly string[];
    readonly settings: HappyAgentZoneSettings;
    /** The member shown as its author; it grants nothing. */
    readonly owner: string | null;
    /** How many agents are in it, archived ones included. Only an empty zone can be deleted. */
    readonly agentCount: number;
    /** What a change sends back as `If-Match`. */
    readonly version: string;
    readonly createdAt: number;
    readonly updatedAt: number;
}

/** A person on the server, as zones name them. */
export interface HappyAgentZonePerson {
    readonly userId: string;
    /** `null` until they save a name. */
    readonly name: string | null;
    /** Whether they are an owner of the server. */
    readonly owner: boolean;
    /** The custom teams they are directly in, by ID. */
    readonly teams: readonly string[];
    readonly photo: { readonly url: string; readonly thumbhash: string } | null;
}

/** A team on the server, as a restricted zone may list it. */
export interface HappyAgentZoneTeam {
    readonly id: string;
    readonly name: string;
    readonly color: HappyAgentZoneColor;
    readonly image: HappyAgentZoneImage | null;
    /** Everyone in it, through the teams inside it too. */
    readonly memberCount: number;
}

/** A zone's settings as its details modal holds them. */
export interface HappyAgentZoneDraft {
    readonly name: string;
    readonly description: string;
    readonly color: HappyAgentZoneColor;
    readonly restricted: boolean;
    readonly internet: HappyAgentZoneInternet;
    readonly compute: HappyAgentZoneCompute;
    readonly owner: string | null;
}

/**
 * The details modal: every setting of one zone, or of a new zone while it is
 * being made. Anyone may open an existing zone's; only `zones.manage` changes it.
 */
export interface HappyAgentZoneDetails {
    /** The zone it describes; absent while a new one is being made. */
    readonly zoneId?: string;
    readonly draft: HappyAgentZoneDraft;
    /** Whether the reader changed a setting since the modal opened. */
    readonly edited: boolean;
    readonly saving: boolean;
    /** A picture being sent or taken off; only an existing zone has one. */
    readonly imageSaving: boolean;
    /** Why the last save or picture change did not go through. */
    readonly error?: UserError;
}

/** One thing the add modal may pick: a person, a team, a bot or a plugin installation. */
export type HappyAgentZonePickEntry =
    | HappyAgentZonePrincipal
    | { readonly kind: "bot"; readonly id: string }
    | { readonly kind: "installation"; readonly id: string };

/** Choosing people and teams, bots or plugin installations to add to the open zone, in its own modal. */
export interface HappyAgentZonePick {
    readonly kind: "members" | "bots" | "plugins";
    /** What the list is narrowed to, as typed. */
    readonly query: string;
    /** What was picked, in the order it was picked. */
    readonly selected: readonly HappyAgentZonePickEntry[];
    readonly saving: boolean;
    /** Why the last add did not go through. */
    readonly error?: UserError;
}

/** A tool switch on its way to the cluster, shown as asked until it answers. */
export interface HappyAgentZoneToolChange {
    readonly installationId: string;
    readonly tool: string;
    readonly enabled: boolean;
}

/** One zone's page in Settings › Zones, opened from its row. */
export interface HappyAgentZoneOpen {
    readonly zoneId: string;
    /** The person, team, bot or installation whose removal is on its way to the cluster. */
    readonly removing?: HappyAgentZonePickEntry;
    readonly pick?: HappyAgentZonePick;
    /** The installations the zone lists and the policies on them, once read. */
    readonly reach: HappyAgentZoneReach;
    /** The installations whose tools are shown, by ID. */
    readonly expanded: readonly string[];
    /** Tool switches the cluster hasn't answered yet. */
    readonly toolChanges: readonly HappyAgentZoneToolChange[];
    /** A policy's own sub-page, in place of the zone's page. */
    readonly policy?: HappyAgentZonePolicyPage;
    /** Why the last removal or tool switch did not go through. */
    readonly error?: UserError;
}

/** Deleting a zone, from asking to the cluster's answer. */
export interface HappyAgentZoneDeletion {
    readonly zoneId: string;
    readonly name: string;
    readonly deleting: boolean;
    /** The cluster's own words when it refused, such as a zone that still has agents. */
    readonly error?: UserError;
}

export interface HappyAgentZonesSnapshot {
    /** True until the first answer, so "no zones" is never claimed early. */
    readonly loading: boolean;
    /** Oldest first. */
    readonly zones: readonly HappyAgentZone[];
    /** Whether the reader holds `zones.manage`; everyone else reads the list. */
    readonly manage: boolean;
    /** The server's people by user ID, which zones' members and owners are named from. */
    readonly people: ReadonlyMap<string, HappyAgentZonePerson>;
    /** The server's teams, `owners` and `members` first, which a restricted zone may list. */
    readonly teams: readonly HappyAgentZoneTeam[];
    /** The zone page on screen in place of the list. */
    readonly open?: HappyAgentZoneOpen;
    /** The details modal, over the page or, for a new zone, over the list. */
    readonly details?: HappyAgentZoneDetails;
    readonly deletion?: HappyAgentZoneDeletion;
    /** Why the list could not be read. */
    readonly error?: UserError;
}

/**
 * Settings › Zones on Happy Cloud: the server's zones and who may join
 * each. The list follows `zone.*`, `agent.zone` and `team.*` events while it
 * is on screen and is read again on each; nothing is polled. A zone's page
 * changes who may join and its plugins' tools one step at a time, each saved
 * as it is made; the rest of its settings are changed together in its
 * details modal.
 */
export interface HappyAgentZonesStore {
    get(): HappyAgentZonesSnapshot;
    subscribe(listener: () => void): () => void;
    /** Opens a zone's page, read-only without `zones.manage`. */
    zoneOpen(zoneId: string): void;
    /** Goes back to the list. */
    zoneClose(): void;
    /** Opens the open zone's details modal. */
    zoneDetailsOpen(): void;
    /** Opens the details modal for a new zone; only for `zones.manage`. */
    zoneCreateOpen(): void;
    /** Closes the details modal, dropping any change not saved. */
    zoneDetailsClose(): void;
    zoneNameUpdate(value: string): void;
    zoneDescriptionUpdate(value: string): void;
    zoneColorUpdate(color: HappyAgentZoneColor): void;
    zoneOwnerUpdate(userId: string | null): void;
    /** Only the listed people, teams and bots, or every member. Opening a zone empties its lists. */
    zoneRestrictedUpdate(restricted: boolean): void;
    zoneInternetUpdate(internet: HappyAgentZoneInternet): void;
    zoneComputeUpdate(compute: HappyAgentZoneCompute): void;
    zoneDetailsSave(): void;
    /** Sends a picture for the zone in the modal as it is; the cluster refuses what it can't read. */
    zoneImageUpload(image: Blob): void;
    zoneImageRemove(): void;
    /** Opens the modal to add people and teams to the open zone; only a restricted one lists them. */
    zoneMembersPickOpen(): void;
    /** Opens the modal to add bots to the open zone; only a restricted one lists them. */
    zoneBotsPickOpen(): void;
    zonePickQueryUpdate(value: string): void;
    /** Picks a person, team, bot or installation, or drops one already picked. */
    zonePickToggle(entry: HappyAgentZonePickEntry): void;
    /** Adds everything picked, in one change. */
    zonePickAdd(): void;
    zonePickClose(): void;
    zoneMemberRemove(member: HappyAgentZonePrincipal): void;
    zoneBotRemove(botId: string): void;
    /** Opens the modal to add plugin installations to the open zone. */
    zonePluginsPickOpen(): void;
    zonePluginRemove(installationId: string): void;
    /** Shows or hides an installation's tools. */
    zonePluginToggle(installationId: string): void;
    /** Gives the zone's agents one tool of a listed installation, or takes it away. */
    zoneToolEnabledUpdate(installationId: string, tool: string, enabled: boolean): void;
    /** Opens a new policy's sub-page, on `target` or the zone's first installation. */
    zonePolicyCreateOpen(target?: HappyAgentZonePolicyTarget): void;
    zonePolicyOpen(policyId: string): void;
    /** Goes back to the zone's page, dropping any change not saved. */
    zonePolicyClose(): void;
    /** Only a new policy's target can change. */
    zonePolicyTargetUpdate(target: HappyAgentZonePolicyTarget): void;
    zonePolicyDescriptionUpdate(value: string): void;
    zonePolicyCodeUpdate(value: string): void;
    zonePolicyEnabledUpdate(enabled: boolean): void;
    zonePolicySampleUpdate(value: string): void;
    zonePolicyClockPinnedUpdate(pinned: boolean): void;
    zonePolicyClockUpdate(value: string): void;
    /** Saves the policy; the cluster type-checks it and refuses it with its findings. */
    zonePolicySave(): void;
    zonePolicyDelete(): void;
    /** Runs the policy against the sample input, saving nothing. */
    zonePolicyTest(): void;
    /** Asks to delete the zone in the details modal, over the page. */
    zoneDeleteOpen(): void;
    zoneDeleteClose(): void;
    zoneDelete(): void;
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

/** A `members` entry; a bare string is a user ID, as the cluster still takes it. */
function principalRead(value: unknown): HappyAgentZonePrincipal | undefined {
    if (typeof value === "string") return { kind: "user", id: value };
    const entry = recordOf(value);
    if (typeof entry?.id !== "string") return undefined;
    if (entry.kind === "user" || entry.kind === "team") return { kind: entry.kind, id: entry.id };
    return undefined;
}

function entrySame(left: HappyAgentZonePickEntry, right: HappyAgentZonePickEntry): boolean {
    return left.kind === right.kind && left.id === right.id;
}

const DRAFT_EMPTY: HappyAgentZoneDraft = {
    name: "",
    description: "",
    color: "blue",
    restricted: false,
    internet: "on",
    compute: "any",
    owner: null,
};

function zoneDraft(zone: HappyAgentZone): HappyAgentZoneDraft {
    return {
        name: zone.name,
        description: zone.description,
        color: zone.color,
        restricted: zone.restricted,
        internet: zone.settings.internet,
        compute: zone.settings.compute,
        owner: zone.owner,
    };
}

const PEOPLE_NONE: ReadonlyMap<string, HappyAgentZonePerson> = new Map();
const TEAMS_NONE: readonly HappyAgentZoneTeam[] = [];
const TOOL_CHANGES_NONE: readonly HappyAgentZoneToolChange[] = [];

export function happyAgentZonesStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    /** Where the server serves zone, team and member pictures from. */
    readonly endpoint: string;
    /** Where `zone.*`, `agent.zone` and `team.*` arrive, each a hint to read the list again. */
    readonly sync?: HappyAgentSync;
    /** The reader's own user ID, who owns a zone they make unless they pick otherwise. */
    readonly selfUserId?: () => Promise<string | null>;
}): HappyAgentZonesStore {
    const store = createStore<HappyAgentZonesSnapshot>()(() => ({
        loading: true,
        zones: [],
        manage: false,
        people: PEOPLE_NONE,
        teams: TEAMS_NONE,
    }));
    const listeners = new Set<() => void>();
    let disposed = false;
    let reading = false;
    let readAgain = false;
    let follow: AbortController | undefined;
    let selfUserId: string | null = null;
    const zonePath = (id: string): string => `v0/zones/${encodeURIComponent(id)}`;

    const imageRead = (value: unknown): HappyAgentZoneImage | null => {
        const image = recordOf(value);
        return typeof image?.url === "string" && typeof image.digest === "string"
            ? { url: happyAgentImageUrl(deps.endpoint, image.url, image.digest) }
            : null;
    };

    /**
     * Nothing for an entry this client can't read whole: a colour outside
     * the palette, or a zone that doesn't say whether it is restricted or
     * what it lets its agents reach, would be drawn as something it isn't.
     */
    const zoneRead = (value: unknown): HappyAgentZone | undefined => {
        const entry = recordOf(value);
        const color = HAPPY_AGENT_ZONE_COLORS.find((candidate) => candidate === entry?.color);
        const settings = recordOf(entry?.settings);
        const internet = ZONE_INTERNET.find((candidate) => candidate === settings?.internet);
        const compute = ZONE_COMPUTE.find((candidate) => candidate === settings?.compute);
        if (
            !entry ||
            typeof entry.id !== "string" ||
            typeof entry.restricted !== "boolean" ||
            !color ||
            !internet ||
            !compute
        )
            return undefined;
        return {
            id: entry.id,
            name: typeof entry.name === "string" ? entry.name : entry.id,
            description: typeof entry.description === "string" ? entry.description : "",
            restricted: entry.restricted,
            color,
            image: imageRead(entry.image),
            members: Array.isArray(entry.members)
                ? entry.members.flatMap((member) => {
                      const principal = principalRead(member);
                      return principal ? [principal] : [];
                  })
                : null,
            bots: stringList(entry.bots),
            settings: { internet, compute },
            owner: typeof entry.owner === "string" ? entry.owner : null,
            agentCount: typeof entry.agentCount === "number" ? entry.agentCount : 0,
            version: typeof entry.version === "string" ? entry.version : "",
            createdAt: typeof entry.createdAt === "number" ? entry.createdAt : 0,
            updatedAt: typeof entry.updatedAt === "number" ? entry.updatedAt : 0,
        };
    };

    const zoneOrder = (left: HappyAgentZone, right: HappyAgentZone): number =>
        left.createdAt - right.createdAt || left.name.localeCompare(right.name);

    /** The server's teams in the cluster's order: `owners`, `members`, then by name. */
    const teamsRead = (answer: unknown): readonly HappyAgentZoneTeam[] =>
        listOf(recordOf(answer)?.teams).flatMap((value) => {
            const team = recordOf(value);
            if (typeof team?.id !== "string") return [];
            return [
                {
                    id: team.id,
                    name: typeof team.name === "string" ? team.name : team.id,
                    color:
                        HAPPY_AGENT_ZONE_COLORS.find((candidate) => candidate === team.color) ??
                        "gray",
                    image: imageRead(team.image),
                    memberCount: typeof team.memberCount === "number" ? team.memberCount : 0,
                },
            ];
        });

    /** The people by user ID, each with their teams and photo, as zone pages draw them. */
    const peopleRead = async (
        members: unknown,
    ): Promise<ReadonlyMap<string, HappyAgentZonePerson>> => {
        const people = new Map<string, HappyAgentZonePerson>();
        for (const value of listOf(recordOf(members)?.members)) {
            const member = recordOf(value);
            if (typeof member?.userId !== "string") continue;
            people.set(member.userId, {
                userId: member.userId,
                name: typeof member.name === "string" ? member.name : null,
                owner: member.owner === true,
                teams: stringList(member.teams),
                photo: null,
            });
        }
        // `v0/users` names at most 100 people a request.
        const ids = [...people.keys()];
        const batches = await Promise.all(
            Array.from({ length: Math.ceil(ids.length / 100) }, (_, index) =>
                deps
                    .request(
                        "GET",
                        `v0/users?ids=${ids
                            .slice(index * 100, index * 100 + 100)
                            .map(encodeURIComponent)
                            .join(",")}`,
                    )
                    .catch(() => undefined),
            ),
        );
        for (const value of batches.flatMap((users) => listOf(recordOf(users)?.users))) {
            const user = recordOf(value);
            const photo = recordOf(user?.photo);
            const person = typeof user?.id === "string" ? people.get(user.id) : undefined;
            if (!person || typeof photo?.thumbhash !== "string") continue;
            people.set(person.userId, {
                ...person,
                photo: {
                    url: happyAgentImageUrl(
                        deps.endpoint,
                        `/v0/users/${encodeURIComponent(person.userId)}/photo`,
                        photo.thumbhash,
                    ),
                    thumbhash: photo.thumbhash,
                },
            });
        }
        return people;
    };

    const peopleSame = (
        before: ReadonlyMap<string, HappyAgentZonePerson>,
        after: ReadonlyMap<string, HappyAgentZonePerson>,
    ): boolean =>
        before.size === after.size &&
        [...after].every(
            ([id, person]) => JSON.stringify(before.get(id)) === JSON.stringify(person),
        );

    const read = async (): Promise<void> => {
        const [list, permissions, members, teams, self] = await Promise.all([
            deps.request("GET", "v0/zones"),
            deps.request("GET", "v0/permissions"),
            deps.request("GET", "v0/members"),
            // Teams only name the ones a zone lists and offer more; a zone is drawn without them.
            deps.request("GET", "v0/teams").catch(() => undefined),
            (deps.selfUserId?.() ?? Promise.resolve(null)).catch(() => null),
        ]);
        selfUserId = self;
        const zones = listOf(recordOf(list)?.zones)
            .flatMap((entry) => {
                const zone = zoneRead(entry);
                return zone ? [zone] : [];
            })
            .sort(zoneOrder);
        const people = await peopleRead(members);
        if (disposed) return;
        const granted = recordOf(permissions)?.granted;
        const current = store.getState();
        const { error: _cleared, ...rest } = current;
        const teamList = referencesPreserve(current.teams, teamsRead(teams));
        store.setState(
            {
                ...rest,
                loading: false,
                manage: Array.isArray(granted) && granted.includes("zones.manage"),
                zones: referencesPreserve(current.zones, zones),
                people: peopleSame(current.people, people) ? current.people : people,
                teams: teamList.length === 0 ? TEAMS_NONE : teamList,
            },
            true,
        );
        openFollow();
        const open = store.getState().open;
        if (open) reachRead(open.zoneId);
    };

    /**
     * Keeps the page and its details modal on their zone as the cluster lists
     * it: an untouched modal takes the latest settings, and a zone deleted
     * elsewhere takes its page and modal with it back to the list.
     */
    const openFollow = (): void => {
        const { open, details, zones } = store.getState();
        const zoneId = open?.zoneId ?? details?.zoneId;
        if (zoneId === undefined) return;
        const zone = zones.find((entry) => entry.id === zoneId);
        if (!zone) {
            if (open?.removing !== undefined || open?.pick?.saving) return;
            if (details?.saving || details?.imageSaving) return;
            const { open: _gone, details: _closed, ...rest } = store.getState();
            store.setState(rest, true);
            return;
        }
        if (!details || details.zoneId === undefined || details.edited || details.saving) return;
        const draft = zoneDraft(zone);
        if (JSON.stringify(draft) === JSON.stringify(details.draft)) return;
        store.setState({ details: { ...details, draft } }, false);
    };

    function load(): void {
        if (disposed || listeners.size === 0) return;
        // A change heard during a read may have landed after the server answered it.
        if (reading) {
            readAgain = true;
            return;
        }
        reading = true;
        readAgain = false;
        void read()
            .catch((error: unknown) => {
                if (disposed) return;
                // A server from before zones has no route for them.
                const refused =
                    error instanceof UserError && error.code === "not_found"
                        ? new UserError(
                              "This server doesn't have security zones yet. They arrive with its next update.",
                              "not_found",
                              error,
                          )
                        : happyAgentUserError(error);
                if (store.getState().loading)
                    store.setState({ loading: false, error: refused }, false);
            })
            .finally(() => {
                reading = false;
                if (readAgain) load();
            });
    }

    const followStart = (): void => {
        const sync = deps.sync;
        if (!sync || follow || disposed) return;
        const active = new AbortController();
        follow = active;
        void (async () => {
            let greeted = false;
            for await (const input of sync.follow({
                signal: active.signal,
                events: [
                    "zone.created",
                    "zone.updated",
                    "zone.deleted",
                    "zone.plugins",
                    "agent.zone",
                    "plugins.changed",
                    "team.created",
                    "team.updated",
                    "team.removed",
                    "member.updated",
                ],
            })) {
                const greeting = !greeted;
                greeted = true;
                // The first read was sent after this subscription was installed.
                if (input.kind === "error" || (greeting && input.kind !== "update")) continue;
                if (input.kind === "update" && input.update.kind === "event") {
                    // The published client does not name this event; its payload is read here.
                    const event = input.update.event as {
                        readonly type: string;
                        readonly payload: unknown;
                    };
                    if (event.type === "zone.plugins") {
                        // Only the page of the zone it changed shows its plugins.
                        const zoneId = recordOf(event.payload)?.zoneId;
                        const open = store.getState().open;
                        if (open && open.zoneId === zoneId) reachRead(open.zoneId);
                        continue;
                    }
                }
                load();
            }
        })().catch(() => undefined);
    };

    const detailsUpdate = (change: Partial<HappyAgentZoneDetails>): void => {
        const details = store.getState().details;
        if (details) store.setState({ details: { ...details, ...change } }, false);
    };
    const pickUpdate = (change: Partial<HappyAgentZonePick>): void => {
        const open = store.getState().open;
        if (open?.pick)
            store.setState({ open: { ...open, pick: { ...open.pick, ...change } } }, false);
    };
    const draftUpdate = (change: Partial<HappyAgentZoneDraft>): void => {
        const { details, manage } = store.getState();
        if (!details || !manage || details.saving) return;
        const { error: _cleared, ...rest } = details;
        store.setState(
            { details: { ...rest, edited: true, draft: { ...details.draft, ...change } } },
            false,
        );
    };
    const zoneOf = (id: string): HappyAgentZone | undefined =>
        store.getState().zones.find((zone) => zone.id === id);
    /** The page's zone, for a reader who may change it. */
    const openZone = (): HappyAgentZone | undefined => {
        const { open, manage } = store.getState();
        return disposed || !manage || !open ? undefined : zoneOf(open.zoneId);
    };

    /** A refused change, in the cluster's own words, such as a 409 for a zone changed meanwhile. */
    const changeRefusal = (error: unknown): UserError => happyAgentUserError(error);

    /**
     * Takes the zone the cluster answered a change with, so the page shows the
     * change before the list is read again.
     */
    const zoneAnswered = (answer: unknown): HappyAgentZone | undefined => {
        const zone = zoneRead(recordOf(answer)?.zone);
        if (!zone) return undefined;
        const zones = store.getState().zones;
        store.setState(
            {
                zones: zones.some((entry) => entry.id === zone.id)
                    ? zones.map((entry) => (entry.id === zone.id ? zone : entry))
                    : [...zones, zone].sort(zoneOrder),
            },
            false,
        );
        return zone;
    };

    /** One change to a zone, named by the version it replaces. */
    const zonePatch = (zone: HappyAgentZone, body: Record<string, unknown>): Promise<unknown> =>
        deps.request("PATCH", zonePath(zone.id), body, { "if-match": zone.version });

    /** Sends a picture change for the zone in the modal, then reads the list again. */
    const imageChange = (send: (zone: HappyAgentZone) => Promise<unknown>): void => {
        const { details, manage } = store.getState();
        const zone = details?.zoneId === undefined ? undefined : zoneOf(details.zoneId);
        if (disposed || !manage || !details || !zone || details.saving || details.imageSaving)
            return;
        const { error: _cleared, ...rest } = details;
        store.setState({ details: { ...rest, imageSaving: true } }, false);
        void send(zone).then(
            (answer) => {
                if (disposed) return;
                zoneAnswered(answer);
                detailsUpdate({ imageSaving: false });
                load();
            },
            (error: unknown) => {
                if (disposed) return;
                detailsUpdate({ imageSaving: false, error: happyAgentUserError(error) });
                load();
            },
        );
    };

    /** Takes one person, team or bot off the page's zone, saved at once. */
    const listRemove = (entry: HappyAgentZonePickEntry): void => {
        const zone = openZone();
        const open = store.getState().open;
        if (!zone || !open || open.removing !== undefined || !zone.restricted) return;
        const body =
            entry.kind === "bot"
                ? zone.bots.includes(entry.id)
                    ? { bots: zone.bots.filter((id) => id !== entry.id) }
                    : undefined
                : zone.members?.some((member) => entrySame(member, entry))
                  ? { members: zone.members.filter((member) => !entrySame(member, entry)) }
                  : undefined;
        if (!body) return;
        const { error: _cleared, ...rest } = open;
        store.setState({ open: { ...rest, removing: entry } }, false);
        void zonePatch(zone, body).then(
            (answer) => {
                if (disposed) return;
                zoneAnswered(answer);
                const current = store.getState().open;
                if (current) {
                    const { removing: _done, ...after } = current;
                    store.setState({ open: after }, false);
                }
                load();
            },
            (error: unknown) => {
                if (disposed) return;
                const current = store.getState().open;
                if (current) {
                    const { removing: _done, ...after } = current;
                    store.setState({ open: { ...after, error: changeRefusal(error) } }, false);
                }
                load();
            },
        );
    };

    const pickOpen = (kind: HappyAgentZonePick["kind"]): void => {
        const zone = openZone();
        const open = store.getState().open;
        if (!zone || !open || open.pick?.saving) return;
        // Only a restricted zone lists people, teams and bots, and installations
        // only once the cluster says which the zone lists.
        if ((kind === "members" || kind === "bots") && !zone.restricted) return;
        if (kind === "plugins" && open.reach.kind !== "ready") return;
        store.setState(
            { open: { ...open, pick: { kind, query: "", selected: [], saving: false } } },
            false,
        );
    };

    /**
     * Reads what the open zone may reach: the installations it lists, every
     * installation of the team for adding one, and the policies on whatever
     * has any. A server without the route, or a zone without `plugins`,
     * leaves the page without both sections. A change to the zone's plugins
     * is `answered` with the same body as the read, which is not asked again;
     * the tool switches it `settles` stop showing as asked in the same update.
     */
    const reachRead = (
        zoneId: string,
        answered?: unknown,
        settles: readonly HappyAgentZoneToolChange[] = TOOL_CHANGES_NONE,
    ): void => {
        void (async (): Promise<HappyAgentZoneReach> => {
            const detail =
                answered ??
                (await deps.request("GET", zonePath(zoneId)).catch((error: unknown) => {
                    if (error instanceof UserError && error.code === "not_found") return undefined;
                    throw error;
                }));
            const listed = recordOf(detail)?.plugins;
            if (!Array.isArray(listed)) return { kind: "unavailable" };
            const plugins = listed.flatMap((value) => {
                const plugin = happyAgentZonePluginRead(deps.endpoint, value);
                return plugin ? [plugin] : [];
            });
            // Policies arrive after plugins: the policies of the zone's first installation
            // say whether the server has them at all. Any refusal, or no installation to
            // ask about, leaves every part of the page about policies out.
            const probe: HappyAgentZonePolicyTarget | undefined = plugins[0]
                ? { kind: "plugin", installationId: plugins[0].id }
                : undefined;
            const [installed, probed] = await Promise.all([
                deps.request("GET", "v0/plugins/installations").catch(() => undefined),
                probe
                    ? deps.request("GET", policiesPath(zoneId, probe)).then(
                          (answer) => ({ answer }),
                          () => undefined,
                      )
                    : undefined,
            ]);
            const installations = listOf(recordOf(installed)?.installations).flatMap((value) => {
                const installation = happyAgentZoneInstallationRead(deps.endpoint, value);
                return installation ? [installation] : [];
            });
            if (!probe || !probed) return { kind: "ready", plugins, installations, policies: null };
            const targets: HappyAgentZonePolicyTarget[] = plugins.flatMap((plugin) => [
                ...(plugin.policyCount > 0 && plugin.id !== probe.installationId
                    ? [{ kind: "plugin" as const, installationId: plugin.id }]
                    : []),
                ...plugin.tools
                    .filter((tool) => tool.policyCount > 0)
                    .map((tool) => ({
                        kind: "tool" as const,
                        installationId: plugin.id,
                        tool: tool.name,
                    })),
            ]);
            const lists = await Promise.all(
                targets.map((target) =>
                    deps.request("GET", policiesPath(zoneId, target)).catch(() => undefined),
                ),
            );
            return {
                kind: "ready",
                plugins,
                installations,
                policies: [probed.answer, ...lists].flatMap((list) =>
                    listOf(recordOf(list)?.policies).flatMap((value) => {
                        const policy = happyAgentZonePolicyRead(value);
                        return policy ? [policy] : [];
                    }),
                ),
            };
        })().then(
            (reach) => {
                const open = store.getState().open;
                if (disposed || open?.zoneId !== zoneId) return;
                // A server that no longer answers for policies takes their page with it.
                const { policy, ...rest } = open;
                const kept = reach.kind === "ready" && reach.policies !== null;
                store.setState(
                    {
                        open: {
                            ...rest,
                            toolChanges: toolChangesSettle(open.toolChanges, settles),
                            reach: reachKeep(open.reach, reach),
                            ...(policy && (kept || policy.saving || policy.deleting)
                                ? { policy }
                                : {}),
                        },
                    },
                    false,
                );
            },
            () => {
                // A refused read keeps what the page shows; the first one shows nothing.
                const open = store.getState().open;
                if (disposed || open?.zoneId !== zoneId) return;
                store.setState(
                    {
                        open: {
                            ...open,
                            toolChanges: toolChangesSettle(open.toolChanges, settles),
                            ...(open.reach.kind === "reading"
                                ? { reach: { kind: "unavailable" } }
                                : {}),
                        },
                    },
                    false,
                );
            },
        );
    };

    /**
     * Takes the zone and its plugins a change to them answered with, the same
     * body as `GET v0/zones/{id}`, or reads them again where it has neither.
     */
    const pluginsAnswered = (
        zoneId: string,
        answer: unknown,
        settles?: readonly HappyAgentZoneToolChange[],
    ): void => {
        const answered = recordOf(answer);
        zoneAnswered(answered);
        reachRead(zoneId, Array.isArray(answered?.plugins) ? answered : undefined, settles);
    };

    const toolChangesSettle = (
        changes: readonly HappyAgentZoneToolChange[],
        settles: readonly HappyAgentZoneToolChange[],
    ): readonly HappyAgentZoneToolChange[] => {
        if (settles.length === 0) return changes;
        const left = changes.filter((change) => !settles.includes(change));
        return left.length === 0 ? TOOL_CHANGES_NONE : left;
    };

    /** The new reach, keeping each unchanged entry's reference. */
    const reachKeep = (
        before: HappyAgentZoneReach,
        after: HappyAgentZoneReach,
    ): HappyAgentZoneReach =>
        before.kind === "ready" && after.kind === "ready"
            ? {
                  kind: "ready",
                  plugins: referencesPreserve(before.plugins, after.plugins),
                  policies:
                      before.policies && after.policies
                          ? referencesPreserve(before.policies, after.policies)
                          : after.policies,
                  installations: referencesPreserve(before.installations, after.installations),
              }
            : after;

    const policiesPath = (zoneId: string, target: HappyAgentZonePolicyTarget): string =>
        `${zonePath(zoneId)}/policies?target=${encodeURIComponent(happyAgentZonePolicyTargetKey(target))}`;

    const policyUpdate = (change: Partial<HappyAgentZonePolicyPage>): void => {
        const open = store.getState().open;
        if (open?.policy)
            store.setState({ open: { ...open, policy: { ...open.policy, ...change } } }, false);
    };
    /** A change to the policy being written, by a reader who may change it. */
    const policyEdit = (change: Partial<HappyAgentZonePolicyPage>): void => {
        const { open, manage } = store.getState();
        const policy = open?.policy;
        if (!policy || !manage || policy.saving || policy.deleting) return;
        const { error: _cleared, ...rest } = policy;
        store.setState({ open: { ...open, policy: { ...rest, ...change, edited: true } } }, false);
    };
    /** The test's input changes without touching the policy itself. */
    const policyTestEdit = (change: Partial<HappyAgentZonePolicyPage>): void => {
        const policy = store.getState().open?.policy;
        if (!policy || policy.testing) return;
        const { testError: _cleared, ...rest } = policy;
        const open = store.getState().open;
        if (open) store.setState({ open: { ...open, policy: { ...rest, ...change } } }, false);
    };

    /** A policy page for a target, opened on a new policy or a saved one. */
    const policyPage = (
        target: HappyAgentZonePolicyTarget,
        plugins: readonly HappyAgentZonePlugin[],
        policy?: HappyAgentZonePolicy,
    ): HappyAgentZonePolicyPage => ({
        ...(policy ? { policyId: policy.id } : {}),
        target,
        description: policy?.description ?? "",
        code: policy?.code ?? HAPPY_AGENT_ZONE_POLICY_CODE_START,
        enabled: policy?.enabled ?? true,
        edited: false,
        saving: false,
        deleting: false,
        diagnostics: [],
        sample: happyAgentZonePolicySample(target, plugins),
        clockPinned: false,
        clock: new Date(Date.now()).toISOString().replace(/\.\d{3}Z$/u, "Z"),
        testing: false,
    });

    /** The policy being written's refusal, with the type checker's findings where it sent them. */
    const policyRefusal = (
        error: unknown,
    ): { readonly error: UserError; readonly diagnostics: readonly string[] } => {
        const body = error instanceof HappyCloudRequestRefusal ? recordOf(error.body) : undefined;
        const diagnostics = happyAgentZoneDiagnosticsRead(body?.diagnostics);
        return { error: changeRefusal(error), diagnostics };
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
                follow?.abort();
                follow = undefined;
            };
        },
        zoneOpen(zoneId) {
            if (disposed || !zoneOf(zoneId)) return;
            store.setState(
                {
                    open: {
                        zoneId,
                        reach: { kind: "reading" },
                        expanded: [],
                        toolChanges: TOOL_CHANGES_NONE,
                    },
                },
                false,
            );
            reachRead(zoneId);
        },
        zoneClose() {
            const { open, details, ...rest } = store.getState();
            if (disposed || !open || open.removing !== undefined || open.pick?.saving) return;
            if (open.policy?.saving || open.policy?.deleting || open.toolChanges.length > 0) return;
            if (details?.saving || details?.imageSaving) return;
            store.setState(rest, true);
        },
        zoneDetailsOpen() {
            const { open, details } = store.getState();
            const zone = open ? zoneOf(open.zoneId) : undefined;
            if (disposed || !zone || details) return;
            store.setState(
                {
                    details: {
                        zoneId: zone.id,
                        draft: zoneDraft(zone),
                        edited: false,
                        saving: false,
                        imageSaving: false,
                    },
                },
                false,
            );
        },
        zoneCreateOpen() {
            const { manage, details } = store.getState();
            if (disposed || !manage || details) return;
            store.setState(
                {
                    details: {
                        // Whoever makes a zone owns it, unless they pick someone else or nobody.
                        draft: { ...DRAFT_EMPTY, owner: selfUserId },
                        edited: false,
                        saving: false,
                        imageSaving: false,
                    },
                },
                false,
            );
        },
        zoneDetailsClose() {
            const { details, ...rest } = store.getState();
            if (disposed || !details || details.saving || details.imageSaving) return;
            store.setState(rest, true);
        },
        zoneNameUpdate(value) {
            draftUpdate({ name: value });
        },
        zoneDescriptionUpdate(value) {
            draftUpdate({ description: value });
        },
        zoneColorUpdate(color) {
            draftUpdate({ color });
        },
        zoneOwnerUpdate(userId) {
            draftUpdate({ owner: userId });
        },
        zoneRestrictedUpdate(restricted) {
            draftUpdate({ restricted });
        },
        zoneInternetUpdate(internet) {
            draftUpdate({ internet });
        },
        zoneComputeUpdate(compute) {
            draftUpdate({ compute });
        },
        zoneDetailsSave() {
            const { details, manage } = store.getState();
            if (disposed || !manage || !details || details.saving || details.imageSaving) return;
            const { error: _cleared, ...rest } = details;
            const draft = details.draft;
            const name = draft.name.trim();
            const refuse = (message: string): void =>
                store.setState({ details: { ...rest, error: new UserError(message) } }, false);
            if (name === "") return refuse("Give the security zone a name.");
            if (name.length > HAPPY_AGENT_ZONE_NAME_MAX)
                return refuse(
                    `A security zone's name is at most ${String(HAPPY_AGENT_ZONE_NAME_MAX)} characters.`,
                );
            if (draft.description.length > HAPPY_AGENT_ZONE_DESCRIPTION_MAX)
                return refuse(
                    `A security zone's description is at most ${String(HAPPY_AGENT_ZONE_DESCRIPTION_MAX)} characters.`,
                );
            const zone = details.zoneId === undefined ? undefined : zoneOf(details.zoneId);
            if (details.zoneId !== undefined && !zone)
                return refuse("This security zone was deleted in the meantime.");
            store.setState({ details: { ...rest, saving: true } }, false);
            const settings: HappyAgentZoneSettings = {
                internet: draft.internet,
                compute: draft.compute,
            };
            // A new zone is sent whole. A change sends only what differs from the zone as
            // read, never its lists: those are changed on the page, and a zone that opens
            // empties them on the cluster.
            const body: Record<string, unknown> = zone
                ? {
                      ...(name === zone.name ? {} : { name }),
                      ...(draft.description.trim() === zone.description
                          ? {}
                          : { description: draft.description.trim() }),
                      ...(draft.color === zone.color ? {} : { color: draft.color }),
                      ...(draft.restricted === zone.restricted
                          ? {}
                          : { restricted: draft.restricted }),
                      ...(draft.internet === zone.settings.internet &&
                      draft.compute === zone.settings.compute
                          ? {}
                          : { settings }),
                      ...(draft.owner === zone.owner ? {} : { owner: draft.owner }),
                  }
                : {
                      name,
                      description: draft.description.trim(),
                      color: draft.color,
                      restricted: draft.restricted,
                      settings,
                      owner: draft.owner,
                  };
            if (zone && Object.keys(body).length === 0) {
                const { details: _unchanged, ...after } = store.getState();
                store.setState(after, true);
                return;
            }
            void (zone ? zonePatch(zone, body) : deps.request("POST", "v0/zones", body)).then(
                (answer) => {
                    if (disposed) return;
                    const answered = zoneAnswered(answer);
                    const { details: _saved, ...after } = store.getState();
                    // A new zone's page opens once the cluster names it.
                    store.setState(
                        !zone && answered
                            ? {
                                  ...after,
                                  open: {
                                      zoneId: answered.id,
                                      reach: { kind: "reading" },
                                      expanded: [],
                                      toolChanges: TOOL_CHANGES_NONE,
                                  },
                              }
                            : after,
                        true,
                    );
                    load();
                },
                (error: unknown) => {
                    if (disposed) return;
                    detailsUpdate({ saving: false, error: changeRefusal(error) });
                    load();
                },
            );
        },
        zoneImageUpload(image) {
            imageChange((zone) => deps.request("PUT", `${zonePath(zone.id)}/image`, image));
        },
        zoneImageRemove() {
            imageChange((zone) => deps.request("DELETE", `${zonePath(zone.id)}/image`));
        },
        zoneMembersPickOpen() {
            pickOpen("members");
        },
        zoneBotsPickOpen() {
            pickOpen("bots");
        },
        zonePickQueryUpdate(value) {
            pickUpdate({ query: value });
        },
        zonePickToggle(entry) {
            const pick = store.getState().open?.pick;
            if (!pick || pick.saving) return;
            // Each modal picks only its own kind of entry.
            const fits =
                pick.kind === "members"
                    ? entry.kind === "user" || entry.kind === "team"
                    : pick.kind === "bots"
                      ? entry.kind === "bot"
                      : entry.kind === "installation";
            if (!fits) return;
            pickUpdate({
                selected: pick.selected.some((picked) => entrySame(picked, entry))
                    ? pick.selected.filter((picked) => !entrySame(picked, entry))
                    : [...pick.selected, entry],
            });
        },
        zonePickAdd() {
            const zone = openZone();
            const open = store.getState().open;
            const pick = open?.pick;
            if (!zone || !open || !pick || pick.saving || pick.selected.length === 0) return;
            const { error: _cleared, ...rest } = pick;
            if (pick.kind === "plugins") {
                store.setState({ open: { ...open, pick: { ...rest, saving: true } } }, false);
                // One at a time, so the last answer lists every installation added.
                void pick.selected
                    .reduce<Promise<unknown>>(
                        (before, entry) =>
                            before.then(() =>
                                deps.request(
                                    "PUT",
                                    `${zonePath(zone.id)}/plugins/${encodeURIComponent(entry.id)}`,
                                ),
                            ),
                        Promise.resolve(undefined),
                    )
                    .then(
                        (answer) => {
                            if (disposed) return;
                            const current = store.getState().open;
                            if (current) {
                                const { pick: _added, ...after } = current;
                                store.setState({ open: after }, false);
                            }
                            pluginsAnswered(zone.id, answer);
                        },
                        (error: unknown) => {
                            if (disposed) return;
                            pickUpdate({ saving: false, error: changeRefusal(error) });
                            reachRead(zone.id);
                        },
                    );
                return;
            }
            const members = zone.members ?? [];
            const body =
                pick.kind === "members"
                    ? {
                          members: [
                              ...members,
                              ...pick.selected.flatMap((entry) =>
                                  (entry.kind === "user" || entry.kind === "team") &&
                                  !members.some((member) => entrySame(member, entry))
                                      ? [{ kind: entry.kind, id: entry.id }]
                                      : [],
                              ),
                          ],
                      }
                    : {
                          bots: [
                              ...zone.bots,
                              ...pick.selected.flatMap((entry) =>
                                  entry.kind === "bot" && !zone.bots.includes(entry.id)
                                      ? [entry.id]
                                      : [],
                              ),
                          ],
                      };
            store.setState({ open: { ...open, pick: { ...rest, saving: true } } }, false);
            void zonePatch(zone, body).then(
                (answer) => {
                    if (disposed) return;
                    zoneAnswered(answer);
                    const current = store.getState().open;
                    if (current) {
                        const { pick: _added, ...after } = current;
                        store.setState({ open: after }, false);
                    }
                    load();
                },
                (error: unknown) => {
                    if (disposed) return;
                    pickUpdate({ saving: false, error: changeRefusal(error) });
                    load();
                },
            );
        },
        zonePickClose() {
            const open = store.getState().open;
            if (disposed || !open?.pick || open.pick.saving) return;
            const { pick: _closed, ...rest } = open;
            store.setState({ open: rest }, false);
        },
        zoneMemberRemove(member) {
            listRemove(member);
        },
        zoneBotRemove(botId) {
            listRemove({ kind: "bot", id: botId });
        },
        zonePluginsPickOpen() {
            pickOpen("plugins");
        },
        zonePluginRemove(installationId) {
            const zone = openZone();
            const open = store.getState().open;
            if (!zone || !open || open.removing !== undefined || open.reach.kind !== "ready")
                return;
            if (!open.reach.plugins.some((plugin) => plugin.id === installationId)) return;
            const { error: _cleared, ...rest } = open;
            store.setState(
                { open: { ...rest, removing: { kind: "installation", id: installationId } } },
                false,
            );
            void deps
                .request(
                    "DELETE",
                    `${zonePath(zone.id)}/plugins/${encodeURIComponent(installationId)}`,
                )
                .then(
                    (answer) => ({ answer }),
                    (error: unknown) => ({ refused: changeRefusal(error) }),
                )
                .then((result) => {
                    if (disposed) return;
                    const current = store.getState().open;
                    if (current) {
                        const { removing: _done, ...after } = current;
                        store.setState(
                            {
                                open:
                                    "refused" in result
                                        ? { ...after, error: result.refused }
                                        : after,
                            },
                            false,
                        );
                    }
                    if ("answer" in result) pluginsAnswered(zone.id, result.answer);
                    else reachRead(zone.id);
                });
        },
        zonePluginToggle(installationId) {
            const open = store.getState().open;
            if (disposed || !open) return;
            store.setState(
                {
                    open: {
                        ...open,
                        expanded: open.expanded.includes(installationId)
                            ? open.expanded.filter((id) => id !== installationId)
                            : [...open.expanded, installationId],
                    },
                },
                false,
            );
        },
        zoneToolEnabledUpdate(installationId, tool, enabled) {
            const zone = openZone();
            const open = store.getState().open;
            if (!zone || !open || open.reach.kind !== "ready") return;
            const plugin = open.reach.plugins.find((entry) => entry.id === installationId);
            if (!plugin?.tools.some((entry) => entry.name === tool)) return;
            if (
                open.toolChanges.some(
                    (change) => change.installationId === installationId && change.tool === tool,
                )
            )
                return;
            const change: HappyAgentZoneToolChange = { installationId, tool, enabled };
            const { error: _cleared, ...rest } = open;
            store.setState(
                { open: { ...rest, toolChanges: [...open.toolChanges, change] } },
                false,
            );
            void deps
                .request(
                    "PUT",
                    `${zonePath(zone.id)}/plugins/${encodeURIComponent(installationId)}/tools/${encodeURIComponent(tool)}`,
                    { enabled },
                )
                .then(
                    (answer) => {
                        if (disposed) return;
                        pluginsAnswered(zone.id, answer, [change]);
                    },
                    (error: unknown) => {
                        if (disposed) return;
                        const current = store.getState().open;
                        if (current?.zoneId === zone.id)
                            store.setState(
                                {
                                    open: {
                                        ...current,
                                        toolChanges: toolChangesSettle(current.toolChanges, [
                                            change,
                                        ]),
                                        error: changeRefusal(error),
                                    },
                                },
                                false,
                            );
                        reachRead(zone.id);
                    },
                );
        },
        zonePolicyCreateOpen(target) {
            const { open, manage } = store.getState();
            if (disposed || !manage || !open || open.reach.kind !== "ready" || open.policy) return;
            // Only a server that has policies gets a page to write one on.
            if (open.reach.policies === null) return;
            const plugins = open.reach.plugins;
            const chosen: HappyAgentZonePolicyTarget | undefined =
                target ??
                (plugins[0] ? { kind: "plugin", installationId: plugins[0].id } : undefined);
            if (!chosen) return;
            store.setState({ open: { ...open, policy: policyPage(chosen, plugins) } }, false);
        },
        zonePolicyOpen(policyId) {
            const open = store.getState().open;
            if (disposed || !open || open.reach.kind !== "ready" || open.policy) return;
            const policy = open.reach.policies?.find((entry) => entry.id === policyId);
            if (!policy) return;
            store.setState(
                {
                    open: {
                        ...open,
                        policy: policyPage(policy.target, open.reach.plugins, policy),
                    },
                },
                false,
            );
        },
        zonePolicyClose() {
            const open = store.getState().open;
            if (disposed || !open?.policy || open.policy.saving || open.policy.deleting) return;
            const { policy: _closed, ...rest } = open;
            store.setState({ open: rest }, false);
        },
        zonePolicyTargetUpdate(target) {
            const open = store.getState().open;
            const policy = open?.policy;
            // A saved policy keeps its target; a new one is written for any.
            if (!policy || policy.policyId !== undefined || open.reach.kind !== "ready") return;
            policyEdit({
                target,
                // The sample follows the target until the reader writes their own.
                ...(policy.sample === happyAgentZonePolicySample(policy.target, open.reach.plugins)
                    ? { sample: happyAgentZonePolicySample(target, open.reach.plugins) }
                    : {}),
            });
        },
        zonePolicyDescriptionUpdate(value) {
            policyEdit({ description: value });
        },
        zonePolicyCodeUpdate(value) {
            policyEdit({ code: value, diagnostics: [] });
        },
        zonePolicyEnabledUpdate(enabled) {
            policyEdit({ enabled });
        },
        zonePolicySampleUpdate(value) {
            policyTestEdit({ sample: value });
        },
        zonePolicyClockPinnedUpdate(pinned) {
            policyTestEdit({ clockPinned: pinned });
        },
        zonePolicyClockUpdate(value) {
            policyTestEdit({ clock: value });
        },
        zonePolicySave() {
            const zone = openZone();
            const open = store.getState().open;
            const policy = open?.policy;
            if (!zone || !open || !policy || policy.saving || policy.deleting) return;
            const { error: _cleared, ...rest } = policy;
            const description = policy.description.trim();
            const refuse = (message: string): void =>
                policyUpdate({ ...rest, error: new UserError(message), diagnostics: [] });
            if (description === "") return refuse("Say what the policy does in its description.");
            if (description.length > HAPPY_AGENT_ZONE_POLICY_DESCRIPTION_MAX)
                return refuse(
                    `A policy's description is at most ${String(HAPPY_AGENT_ZONE_POLICY_DESCRIPTION_MAX)} characters.`,
                );
            if (policy.code.trim() === "") return refuse("Write the policy's code.");
            if (new TextEncoder().encode(policy.code).length > HAPPY_AGENT_ZONE_POLICY_CODE_MAX)
                return refuse("A policy's code is at most 16 KiB.");
            const saved =
                policy.policyId === undefined || open.reach.kind !== "ready"
                    ? undefined
                    : open.reach.policies?.find((entry) => entry.id === policy.policyId);
            if (policy.policyId !== undefined && !saved)
                return refuse("This policy was deleted in the meantime.");
            store.setState(
                { open: { ...open, policy: { ...rest, saving: true, diagnostics: [] } } },
                false,
            );
            const body = { description, code: policy.code, enabled: policy.enabled };
            void (
                saved
                    ? deps.request(
                          "PATCH",
                          `${zonePath(zone.id)}/policies/${encodeURIComponent(saved.id)}`,
                          body,
                          {
                              "if-match": saved.version,
                          },
                      )
                    : deps.request("POST", policiesPath(zone.id, policy.target), {
                          ...body,
                          target: happyAgentZonePolicyTargetKey(policy.target),
                          scope: "access",
                      })
            ).then(
                (answer) => {
                    if (disposed) return;
                    const made = happyAgentZonePolicyRead(recordOf(answer)?.policy ?? answer);
                    policyUpdate({
                        saving: false,
                        edited: false,
                        ...(made ? { policyId: made.id } : {}),
                    });
                    reachRead(zone.id);
                },
                (error: unknown) => {
                    if (disposed) return;
                    policyUpdate({ saving: false, ...policyRefusal(error) });
                },
            );
        },
        zonePolicyDelete() {
            const zone = openZone();
            const policy = store.getState().open?.policy;
            if (!zone || policy?.policyId === undefined || policy.saving || policy.deleting) return;
            const { error: _cleared, ...rest } = policy;
            policyUpdate({ ...rest, deleting: true });
            void deps
                .request(
                    "DELETE",
                    `${zonePath(zone.id)}/policies/${encodeURIComponent(policy.policyId)}`,
                )
                .then(
                    () => {
                        if (disposed) return;
                        const current = store.getState().open;
                        if (current) {
                            const { policy: _gone, ...after } = current;
                            store.setState({ open: after }, false);
                        }
                        reachRead(zone.id);
                    },
                    (error: unknown) => {
                        if (disposed) return;
                        policyUpdate({ deleting: false, error: changeRefusal(error) });
                    },
                );
        },
        zonePolicyTest() {
            const open = store.getState().open;
            const policy = open?.policy;
            if (disposed || !open || !policy || policy.testing) return;
            const { testError: _cleared, test: _previous, ...rest } = policy;
            let context: unknown;
            try {
                context = JSON.parse(policy.sample);
            } catch (error) {
                policyUpdate({
                    ...rest,
                    testError: new UserError(
                        `The sample input isn't valid JSON: ${error instanceof Error ? error.message : String(error)}`,
                    ),
                });
                return;
            }
            const clock = policy.clock.trim();
            if (policy.clockPinned && Number.isNaN(Date.parse(clock))) {
                policyUpdate({
                    ...rest,
                    testError: new UserError(
                        "Pin the clock to an instant such as 2026-11-28T10:00:00Z.",
                    ),
                });
                return;
            }
            store.setState({ open: { ...open, policy: { ...rest, testing: true } } }, false);
            void deps
                .request("POST", `${zonePath(open.zoneId)}/policies/test`, {
                    target: happyAgentZonePolicyTargetKey(policy.target),
                    description: policy.description.trim(),
                    code: policy.code,
                    context,
                    ...(policy.clockPinned ? { clock } : {}),
                })
                .then(
                    (answer) => {
                        if (disposed) return;
                        const test = happyAgentZonePolicyTestRead(answer);
                        policyUpdate(
                            test
                                ? { testing: false, test }
                                : {
                                      testing: false,
                                      testError: new UserError(
                                          "The cluster answered the test without a verdict.",
                                      ),
                                  },
                        );
                    },
                    (error: unknown) => {
                        if (disposed) return;
                        policyUpdate({ testing: false, testError: happyAgentUserError(error) });
                    },
                );
        },
        zoneDeleteOpen() {
            const current = store.getState();
            const details = current.details;
            const zone = details?.zoneId === undefined ? undefined : zoneOf(details.zoneId);
            if (
                disposed ||
                !current.manage ||
                !zone ||
                details?.saving ||
                details?.imageSaving ||
                current.deletion?.deleting
            )
                return;
            // The confirmation takes the details modal's place over the page.
            const { details: _closed, ...rest } = current;
            store.setState(
                { ...rest, deletion: { zoneId: zone.id, name: zone.name, deleting: false } },
                true,
            );
        },
        zoneDeleteClose() {
            const { deletion, ...rest } = store.getState();
            if (disposed || !deletion || deletion.deleting) return;
            store.setState(rest, true);
        },
        zoneDelete() {
            const deletion = store.getState().deletion;
            if (disposed || !deletion || deletion.deleting) return;
            const { error: _cleared, ...rest } = deletion;
            store.setState({ deletion: { ...rest, deleting: true } }, false);
            void deps.request("DELETE", zonePath(deletion.zoneId)).then(
                () => {
                    if (disposed) return;
                    const { deletion: _done, ...after } = store.getState();
                    // The zone's own page goes with it.
                    if (after.open?.zoneId === deletion.zoneId) {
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
                                error: happyAgentUserError(error),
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
            follow?.abort();
            follow = undefined;
            listeners.clear();
        },
    };
}

const INERT_SNAPSHOT: HappyAgentZonesSnapshot = {
    loading: false,
    zones: [],
    manage: false,
    people: PEOPLE_NONE,
    teams: TEAMS_NONE,
};

/** For a connection without zones: nothing to read, nothing ever loads. */
export const happyAgentZonesStoreNoop: HappyAgentZonesStore = {
    get: () => INERT_SNAPSHOT,
    subscribe: () => () => undefined,
    zoneOpen: () => undefined,
    zoneClose: () => undefined,
    zoneDetailsOpen: () => undefined,
    zoneCreateOpen: () => undefined,
    zoneDetailsClose: () => undefined,
    zoneNameUpdate: () => undefined,
    zoneDescriptionUpdate: () => undefined,
    zoneColorUpdate: () => undefined,
    zoneOwnerUpdate: () => undefined,
    zoneRestrictedUpdate: () => undefined,
    zoneInternetUpdate: () => undefined,
    zoneComputeUpdate: () => undefined,
    zoneDetailsSave: () => undefined,
    zoneImageUpload: () => undefined,
    zoneImageRemove: () => undefined,
    zoneMembersPickOpen: () => undefined,
    zoneBotsPickOpen: () => undefined,
    zonePickQueryUpdate: () => undefined,
    zonePickToggle: () => undefined,
    zonePickAdd: () => undefined,
    zonePickClose: () => undefined,
    zoneMemberRemove: () => undefined,
    zoneBotRemove: () => undefined,
    zonePluginsPickOpen: () => undefined,
    zonePluginRemove: () => undefined,
    zonePluginToggle: () => undefined,
    zoneToolEnabledUpdate: () => undefined,
    zonePolicyCreateOpen: () => undefined,
    zonePolicyOpen: () => undefined,
    zonePolicyClose: () => undefined,
    zonePolicyTargetUpdate: () => undefined,
    zonePolicyDescriptionUpdate: () => undefined,
    zonePolicyCodeUpdate: () => undefined,
    zonePolicyEnabledUpdate: () => undefined,
    zonePolicySampleUpdate: () => undefined,
    zonePolicyClockPinnedUpdate: () => undefined,
    zonePolicyClockUpdate: () => undefined,
    zonePolicySave: () => undefined,
    zonePolicyDelete: () => undefined,
    zonePolicyTest: () => undefined,
    zoneDeleteOpen: () => undefined,
    zoneDeleteClose: () => undefined,
    zoneDelete: () => undefined,
    [Symbol.dispose]: () => undefined,
};
