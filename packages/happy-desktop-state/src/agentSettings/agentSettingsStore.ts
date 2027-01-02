import { t } from "happy-desktop-i18n";
import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import { deepEqual, happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import type { UserError } from "../types.js";
import { happyAgentAgentNetworkHostsRead } from "./agentSettingsHosts.js";
import {
    HAPPY_AGENT_AGENT_SETTINGS_EVENT,
    happyAgentAgentSettingsConflict,
    happyAgentAgentSettingsEventRead,
    happyAgentAgentSettingsGet,
    happyAgentAgentSettingsPatch,
} from "./agentSettingsRead.js";
import type {
    HappyAgentAgentNetwork,
    HappyAgentAgentNetworkMode,
    HappyAgentAgentSettings,
    HappyAgentAgentSettingsChanges,
    HappyAgentAgentSettingsFormSection,
    HappyAgentAgentSettingsOpen,
    HappyAgentAgentSettingsSection,
    HappyAgentAgentSettingsSnapshot,
    HappyAgentAgentSettingsStore,
    HappyAgentAgentSettingsSubject,
    HappyAgentAgentSettingsSubjectChanges,
    HappyAgentAgentSettingsTarget,
    HappyAgentAgentSettingsText,
} from "./agentSettingsTypes.js";
import { agentUsageStoreCreate } from "./agentUsageStore.js";

/** The most UTF-8 bytes a bot's or an automaton's own instructions may take. */
const SUBJECT_INSTRUCTIONS_MAX_BYTES = 32 * 1024;
/** How often one save is sent again after the settings moved on in fields it does not touch. */
const CONFLICT_RETRIES = 3;

/**
 * What was typed in one field, and what the server had when typing began: a
 * save that finds something else there says so instead of writing over it.
 */
interface Draft<Value> {
    readonly value: Value;
    readonly base: Value;
}

interface NetworkDraft {
    readonly mode: HappyAgentAgentNetworkMode;
    readonly hostsText: string;
    readonly packageManagers: boolean;
}

interface Drafts {
    readonly name?: Draft<string>;
    readonly instructions?: Draft<string>;
    readonly reviewGuidance?: Draft<string>;
    readonly network?: { readonly value: NetworkDraft; readonly base: HappyAgentAgentNetwork };
}

type Errors = ReadonlyMap<HappyAgentAgentSettingsFormSection, string>;
const ERRORS_NONE: Errors = new Map();
const SECTIONS: readonly HappyAgentAgentSettingsFormSection[] = ["general", "security", "network"];

interface Held {
    readonly target: HappyAgentAgentSettingsTarget;
    readonly subject: HappyAgentAgentSettingsSubject;
    readonly section: HappyAgentAgentSettingsSection;
    readonly settings: HappyAgentAgentSettings | undefined;
    readonly settingsError: UserError | undefined;
    readonly drafts: Drafts;
    readonly errors: Errors;
    /** A save was tried, so what is wrong with the hosts is said as it is typed. */
    readonly attempted: boolean;
    readonly saving: boolean;
}

function targetKey(target: HappyAgentAgentSettingsTarget): string {
    switch (target.kind) {
        case "task":
            return `task:${target.taskId}`;
        case "bot":
            return `bot:${target.botId}`;
        case "automaton":
            return `automaton:${target.automatonId}`;
    }
}

const bytesOf = (text: string): number => new TextEncoder().encode(text).byteLength;

function networkDraftOf(network: HappyAgentAgentNetwork): NetworkDraft {
    return {
        mode: network.mode,
        hostsText: network.allowedHosts.join("\n"),
        packageManagers: network.packageManagers,
    };
}

/** What a network draft would save; hosts that count in no other mode stay as they were unless they read well. */
function networkOf(draft: NetworkDraft, base: HappyAgentAgentNetwork): HappyAgentAgentNetwork {
    const { hosts, invalid } = happyAgentAgentNetworkHostsRead(draft.hostsText);
    return {
        mode: draft.mode,
        allowedHosts: draft.mode !== "limited" && invalid.length > 0 ? base.allowedHosts : hosts,
        packageManagers: draft.packageManagers,
    };
}

const noop = () => undefined;

export interface HappyAgentAgentSettingsDeps {
    /** Absent on a connection that is not Happy Cloud, which keeps no agent settings. */
    readonly request?: HappyCloudRequest | undefined;
    readonly sync: HappyAgentSync;
    readonly idCreate: () => string;
    /** Whether the server says `capabilities.agentSettings`. */
    readonly offered: () => boolean;
    readonly subjects: {
        /**
         * The task, bot or automaton as its list holds it now: undefined while
         * none does, `null` once it is gone or hidden from the reader.
         */
        read(
            target: HappyAgentAgentSettingsTarget,
        ): HappyAgentAgentSettingsSubject | null | undefined;
        /** Follows the list that holds it, while its dialog is open. */
        subscribe(target: HappyAgentAgentSettingsTarget, listener: () => void): () => void;
        /** Saves its name or its own instructions; rejects with the reason to show. */
        save(
            target: HappyAgentAgentSettingsTarget,
            changes: HappyAgentAgentSettingsSubjectChanges,
        ): Promise<void>;
    };
}

export function happyAgentAgentSettingsStoreCreate(
    deps: HappyAgentAgentSettingsDeps,
): HappyAgentAgentSettingsStore {
    const listeners = new Set<() => void>();
    let held: Held | undefined;
    let snapshot: HappyAgentAgentSettingsSnapshot = { open: null };
    /** What was typed before leaving for somewhere the dialog links to, by target. */
    const left = new Map<string, Drafts>();
    /** Follows what the open dialog shows; aborted as it closes. */
    let following: AbortController | undefined;
    let reading: { again: boolean } | undefined;
    /** The last settings change sent, so the same one sent again keeps its mutation ID. */
    let sent: { readonly key: string; readonly mutationId: string } | undefined;
    const usages = new Map<string, ReturnType<typeof agentUsageStoreCreate>>();
    let disposed = false;

    const offered = (): boolean => deps.request !== undefined && deps.offered();

    /** Whether the instructions are kept with the settings: a task's are, and only a task's. */
    const instructionsInSettings = (current: Held): boolean => current.target.kind === "task";

    /** Whether something typed can only be saved once the settings have been read. */
    const settingsAwaited = (current: Held): boolean =>
        current.settings === undefined &&
        (current.drafts.reviewGuidance !== undefined ||
            current.drafts.network !== undefined ||
            (current.drafts.instructions !== undefined && instructionsInSettings(current)));

    const instructionsText = (current: Held): HappyAgentAgentSettingsText | undefined => {
        const inSettings = instructionsInSettings(current);
        const stored = inSettings ? current.settings?.instructions : current.subject.instructions;
        if (stored === undefined || stored === null) return undefined;
        const value = current.drafts.instructions?.value ?? stored;
        return {
            value,
            bytes: bytesOf(value),
            maximumBytes: inSettings
                ? (current.settings?.limits.instructionsBytes ?? SUBJECT_INSTRUCTIONS_MAX_BYTES)
                : SUBJECT_INSTRUCTIONS_MAX_BYTES,
            editable: inSettings
                ? current.settings?.can.instructions === true
                : current.subject.instructionsEditable,
        };
    };

    const project = (current: Held): HappyAgentAgentSettingsOpen => {
        const { drafts, settings, subject } = current;
        const instructions = instructionsText(current);
        const guidance = drafts.reviewGuidance?.value ?? settings?.reviewGuidance ?? "";
        const network = settings && (drafts.network?.value ?? networkDraftOf(settings.network));
        const hosts = network && happyAgentAgentNetworkHostsRead(network.hostsText);
        const words = t().desktop.agentSettings;
        const hostsError =
            !current.attempted || !settings || !hosts || network.mode !== "limited"
                ? undefined
                : hosts.invalid.length > 0
                  ? words.hostInvalid({ host: hosts.invalid[0] ?? "" })
                  : hosts.hosts.length > settings.limits.allowedHosts
                    ? words.hostsTooMany({ count: settings.limits.allowedHosts })
                    : undefined;
        const changed = new Set<HappyAgentAgentSettingsFormSection>([
            ...(drafts.name || drafts.instructions ? (["general"] as const) : []),
            ...(drafts.reviewGuidance ? (["security"] as const) : []),
            ...(drafts.network ? (["network"] as const) : []),
        ]);
        return {
            target: current.target,
            agentId: subject.agentId,
            section: current.section,
            currentName: subject.name,
            name: drafts.name?.value ?? subject.name,
            nameEditable: subject.nameEditable,
            ...(instructions ? { instructions } : {}),
            settings: settings
                ? "ready"
                : !offered()
                  ? "unsupported"
                  : current.settingsError
                    ? "failed"
                    : "loading",
            ...(!settings && current.settingsError ? { settingsError: current.settingsError } : {}),
            ...(settings
                ? {
                      reviewGuidance: {
                          value: guidance,
                          bytes: bytesOf(guidance),
                          maximumBytes: settings.limits.reviewGuidanceBytes,
                          editable: settings.can.security,
                      },
                  }
                : {}),
            ...(settings && network
                ? {
                      network: {
                          ...network,
                          packageManagerHosts: settings.packageManagerHosts,
                          editable: settings.can.network,
                          ...(hostsError === undefined ? {} : { hostsError }),
                      },
                  }
                : {}),
            changed,
            errors: current.errors,
            editable:
                subject.nameEditable ||
                instructions?.editable === true ||
                settings?.can.security === true ||
                settings?.can.network === true,
            saving: current.saving,
        };
    };

    const publish = (next: Held | undefined): void => {
        held = next;
        snapshot = { open: next ? project(next) : null };
        for (const listener of listeners) listener();
    };

    const errorsWithout = (errors: Errors, section: HappyAgentAgentSettingsFormSection): Errors => {
        if (!errors.has(section)) return errors;
        const next = new Map(errors);
        next.delete(section);
        return next;
    };

    /** Drafts that say what the server now has are no longer changes. */
    const draftsSettled = (current: Held): Drafts => {
        const { drafts, settings, subject } = current;
        const stored = instructionsInSettings(current)
            ? settings?.instructions
            : subject.instructions;
        return {
            ...(drafts.name && drafts.name.value !== subject.name ? { name: drafts.name } : {}),
            ...(drafts.instructions && drafts.instructions.value !== stored
                ? { instructions: drafts.instructions }
                : {}),
            ...(drafts.reviewGuidance && drafts.reviewGuidance.value !== settings?.reviewGuidance
                ? { reviewGuidance: drafts.reviewGuidance }
                : {}),
            ...(drafts.network &&
            !(settings && deepEqual(drafts.network.value, networkDraftOf(settings.network)))
                ? { network: drafts.network }
                : {}),
        };
    };

    const settingsAdopt = (settings: HappyAgentAgentSettings): void => {
        if (!held) return;
        const next: Held = { ...held, settings, settingsError: undefined };
        publish({ ...next, drafts: next.saving ? next.drafts : draftsSettled(next) });
    };

    const settingsRead = (agentId: string, signal: AbortSignal): void => {
        const request = deps.request;
        if (!request || !offered()) return;
        if (reading) {
            reading.again = true;
            return;
        }
        const entry = { again: false };
        reading = entry;
        void happyAgentSyncRead(
            signal,
            () => happyAgentAgentSettingsGet(request, agentId, signal),
            (error) => {
                if (held && !signal.aborted)
                    publish({ ...held, settingsError: happyAgentUserError(error) });
            },
        )
            .then((settings) => {
                if (!signal.aborted) settingsAdopt(settings);
            }, noop)
            .finally(() => {
                if (reading !== entry) return;
                reading = undefined;
                if (entry.again && !signal.aborted) settingsRead(agentId, signal);
            });
    };

    const followSettings = async (agentId: string, signal: AbortSignal): Promise<void> => {
        let dropped = false;
        for await (const input of deps.sync.follow({
            signal,
            events: [HAPPY_AGENT_AGENT_SETTINGS_EVENT],
        })) {
            if (input.kind === "bootstrap" || input.kind === "reconcile") {
                dropped = false;
                settingsRead(agentId, signal);
                continue;
            }
            if (input.kind !== "update") continue;
            const update = input.update;
            if (update.kind === "disconnected" || update.kind === "state_lost") dropped = true;
            else if (update.kind === "connected") {
                if (dropped) settingsRead(agentId, signal);
                dropped = false;
            } else if (update.kind === "event") {
                // The published client does not name this event yet.
                const event = update.event as { readonly payload: unknown };
                const named = happyAgentAgentSettingsEventRead(event.payload);
                if (
                    named?.agentId === agentId &&
                    (named.version === null || named.version !== held?.settings?.version)
                )
                    settingsRead(agentId, signal);
            }
        }
    };

    const subjectChanged = (): void => {
        if (!held) return;
        const subject = deps.subjects.read(held.target);
        if (subject === null) return close();
        // One its list lets go of for a moment keeps what was last known of it.
        if (subject === undefined || deepEqual(subject, held.subject)) return;
        const next: Held = { ...held, subject };
        publish({ ...next, drafts: next.saving ? next.drafts : draftsSettled(next) });
    };

    function close(): void {
        following?.abort();
        following = undefined;
        reading = undefined;
        sent = undefined;
        if (held) publish(undefined);
    }

    /** One edit of a section, which takes back what its last save was refused for. */
    const edit = (
        section: HappyAgentAgentSettingsFormSection,
        change: (current: Held) => Drafts | undefined,
    ): void => {
        if (!held || held.saving) return;
        const drafts = change(held);
        if (!drafts) return;
        const next: Held = {
            ...held,
            drafts,
            errors: errorsWithout(held.errors, section),
        };
        publish({ ...next, drafts: draftsSettled(next) });
    };

    const networkEdit = (change: Partial<NetworkDraft>): void =>
        edit("network", ({ drafts, settings }) => {
            if (!settings?.can.network) return undefined;
            const draft = drafts.network ?? {
                value: networkDraftOf(settings.network),
                base: settings.network,
            };
            return {
                ...drafts,
                network: { ...draft, value: { ...draft.value, ...change } },
            };
        });

    /** What is wrong with what was typed, before anything is sent. */
    const mistakes = (current: Held): Errors => {
        const words = t().desktop.agentSettings;
        const open = project({ ...current, attempted: true });
        const found = new Map<HappyAgentAgentSettingsFormSection, string>();
        if (current.drafts.name && open.name.trim() === "") found.set("general", words.nameNeeded);
        else if (
            current.drafts.instructions &&
            open.instructions &&
            open.instructions.bytes > open.instructions.maximumBytes
        )
            found.set("general", words.textTooLong);
        if (
            current.drafts.reviewGuidance &&
            open.reviewGuidance &&
            open.reviewGuidance.bytes > open.reviewGuidance.maximumBytes
        )
            found.set("security", words.textTooLong);
        if (current.drafts.network && open.network?.hostsError !== undefined)
            found.set("network", open.network.hostsError);
        return found;
    };

    /**
     * The sections whose field someone else changed while it was being edited,
     * with each draft moved onto what is there now: saving again replaces it.
     */
    const conflicts = (current: Held): { readonly drafts: Drafts; readonly errors: Errors } => {
        const { drafts, settings, subject } = current;
        const said = t().desktop.agentSettings.changedMeanwhile;
        const errors = new Map<HappyAgentAgentSettingsFormSection, string>();
        const next: { -readonly [Key in keyof Drafts]: Drafts[Key] } = { ...drafts };
        if (drafts.name && drafts.name.base !== subject.name) {
            errors.set("general", said);
            next.name = { ...drafts.name, base: subject.name };
        }
        const stored = instructionsInSettings(current)
            ? settings?.instructions
            : subject.instructions;
        if (
            drafts.instructions &&
            typeof stored === "string" &&
            drafts.instructions.base !== stored
        ) {
            errors.set("general", said);
            next.instructions = { ...drafts.instructions, base: stored };
        }
        if (
            drafts.reviewGuidance &&
            settings &&
            drafts.reviewGuidance.base !== settings.reviewGuidance
        ) {
            errors.set("security", said);
            next.reviewGuidance = { ...drafts.reviewGuidance, base: settings.reviewGuidance };
        }
        if (drafts.network && settings && !deepEqual(drafts.network.base, settings.network)) {
            errors.set("network", said);
            next.network = { ...drafts.network, base: settings.network };
        }
        return { drafts: next, errors };
    };

    /** Shows what stopped a save, in the open section when it is one of them. */
    const refuse = (current: Held, errors: Errors, drafts: Drafts = current.drafts): void => {
        const section = current.section;
        const shown = SECTIONS.some((known) => known === section && errors.has(known))
            ? section
            : (SECTIONS.find((known) => errors.has(known)) ?? section);
        publish({ ...current, drafts, errors, section: shown, attempted: true, saving: false });
    };

    /** Settings changes as the server takes them, from what is typed now. */
    const changesOf = (current: Held): HappyAgentAgentSettingsChanges => {
        const { drafts, settings } = current;
        return {
            ...(drafts.instructions && instructionsInSettings(current)
                ? { instructions: drafts.instructions.value }
                : {}),
            ...(drafts.reviewGuidance ? { reviewGuidance: drafts.reviewGuidance.value } : {}),
            ...(drafts.network && settings
                ? { network: networkOf(drafts.network.value, settings.network) }
                : {}),
        };
    };

    /**
     * Sends the settings changes, over a newer version when only fields they
     * leave alone moved. The sections refused, each with its reason.
     */
    const settingsSave = async (target: HappyAgentAgentSettingsTarget): Promise<Errors> => {
        const request = deps.request;
        const still = (): Held | undefined =>
            held && targetKey(held.target) === targetKey(target) ? held : undefined;
        for (let attempt = 0; ; attempt += 1) {
            const current = still();
            if (!request || !current?.settings) return ERRORS_NONE;
            const { agentId, version } = current.settings;
            const changes = changesOf(current);
            if (Object.keys(changes).length === 0) return ERRORS_NONE;
            const key = JSON.stringify([agentId, version, changes]);
            if (sent?.key !== key) sent = { key, mutationId: deps.idCreate() };
            try {
                const saved = await happyAgentAgentSettingsPatch(
                    request,
                    agentId,
                    version,
                    changes,
                    sent.mutationId,
                );
                const after = still();
                if (after) {
                    const { name, instructions } = after.drafts;
                    publish({
                        ...after,
                        settings: saved,
                        drafts: {
                            ...(name ? { name } : {}),
                            ...(instructions && changes.instructions === undefined
                                ? { instructions }
                                : {}),
                        },
                    });
                }
                return ERRORS_NONE;
            } catch (error) {
                const newer = happyAgentAgentSettingsConflict(error);
                const after = still();
                if (newer && after) {
                    const moved: Held = { ...after, settings: newer };
                    const clash = conflicts(moved);
                    publish({ ...moved, drafts: clash.drafts });
                    if (clash.errors.size > 0) return clash.errors;
                    if (attempt < CONFLICT_RETRIES) continue;
                }
                const reason = happyAgentUserError(error).message;
                const errors = new Map<HappyAgentAgentSettingsFormSection, string>();
                if (changes.instructions !== undefined) errors.set("general", reason);
                if (changes.reviewGuidance !== undefined) errors.set("security", reason);
                if (changes.network !== undefined) errors.set("network", reason);
                return errors;
            }
        }
    };

    /** Saves the name and the instructions the bot or automaton keeps itself. */
    const subjectSave = async (target: HappyAgentAgentSettingsTarget): Promise<Errors> => {
        if (!held) return ERRORS_NONE;
        const { drafts } = held;
        const own = drafts.instructions && !instructionsInSettings(held);
        const changes: HappyAgentAgentSettingsSubjectChanges = {
            ...(drafts.name ? { name: drafts.name.value.trim() } : {}),
            ...(own && drafts.instructions ? { instructions: drafts.instructions.value } : {}),
        };
        if (changes.name === held.subject.name && changes.instructions === undefined)
            return ERRORS_NONE;
        if (Object.keys(changes).length === 0) return ERRORS_NONE;
        try {
            await deps.subjects.save(target, changes);
        } catch (error) {
            return new Map([["general", happyAgentUserError(error).message]]);
        }
        if (held && targetKey(held.target) === targetKey(target)) {
            const { name: _name, instructions, ...rest } = held.drafts;
            publish({
                ...held,
                drafts: { ...rest, ...(instructions && !own ? { instructions } : {}) },
            });
        }
        return ERRORS_NONE;
    };

    const submit = async (): Promise<void> => {
        if (!held || held.saving || settingsAwaited(held)) return;
        const { target } = held;
        if (Object.keys(held.drafts).length === 0) return close();
        const wrong = mistakes(held);
        if (wrong.size > 0) return refuse(held, wrong);
        const clash = conflicts(held);
        if (clash.errors.size > 0) return refuse(held, clash.errors, clash.drafts);
        publish({ ...held, errors: ERRORS_NONE, saving: true });
        // One after the other: both may refuse something in General, and the first reason stands.
        const errors = new Map(await settingsSave(target));
        for (const [section, reason] of await subjectSave(target))
            if (!errors.has(section)) errors.set(section, reason);
        if (disposed || !held || targetKey(held.target) !== targetKey(target)) return;
        if (errors.size === 0) return close();
        refuse(held, errors);
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            if (disposed) return noop;
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        offered,
        settingsOpen(target, section = "general") {
            if (disposed || held?.saving) return;
            const subject = deps.subjects.read(target);
            if (!subject) return;
            close();
            const key = targetKey(target);
            const drafts = left.get(key) ?? {};
            left.delete(key);
            publish({
                target,
                subject,
                section,
                settings: undefined,
                settingsError: undefined,
                drafts,
                errors: ERRORS_NONE,
                attempted: false,
                saving: false,
            });
            following = new AbortController();
            following.signal.addEventListener(
                "abort",
                deps.subjects.subscribe(target, subjectChanged),
                { once: true },
            );
            if (!deps.request) return;
            void followSettings(subject.agentId, following.signal).catch(noop);
        },
        sectionSelect(section) {
            if (held && held.section !== section) publish({ ...held, section });
        },
        nameUpdate(value) {
            edit("general", ({ drafts, subject }) =>
                subject.nameEditable
                    ? { ...drafts, name: { base: drafts.name?.base ?? subject.name, value } }
                    : undefined,
            );
        },
        instructionsUpdate(value) {
            edit("general", (current) => {
                const shown = instructionsText(current);
                if (!shown?.editable) return undefined;
                const { drafts } = current;
                return {
                    ...drafts,
                    instructions: { base: drafts.instructions?.base ?? shown.value, value },
                };
            });
        },
        reviewGuidanceUpdate(value) {
            edit("security", ({ drafts, settings }) =>
                settings?.can.security
                    ? {
                          ...drafts,
                          reviewGuidance: {
                              base: drafts.reviewGuidance?.base ?? settings.reviewGuidance,
                              value,
                          },
                      }
                    : undefined,
            );
        },
        networkModeUpdate: (mode) => networkEdit({ mode }),
        networkHostsUpdate: (hostsText) => networkEdit({ hostsText }),
        networkPackageManagersUpdate: (packageManagers) => networkEdit({ packageManagers }),
        settingsSubmit: () => void submit(),
        settingsClose() {
            if (held?.saving) return;
            close();
        },
        settingsLeave() {
            if (!held || held.saving) return;
            if (Object.keys(held.drafts).length > 0) left.set(targetKey(held.target), held.drafts);
            close();
        },
        usage(agentId) {
            const known = usages.get(agentId);
            if (known) return known;
            if (!deps.request) throw new Error("Only Happy Cloud counts an agent's usage.");
            const store = agentUsageStoreCreate({ request: deps.request, agentId });
            if (!disposed) usages.set(agentId, store);
            return store;
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            following?.abort();
            for (const store of usages.values()) store[Symbol.dispose]();
            usages.clear();
            left.clear();
            listeners.clear();
        },
    };
}
