import { t } from "happy-desktop-i18n";
import type { HappyAgentAutomataStore, HappyAgentAutomaton } from "../automata/automatonTypes.js";
import type { HappyAgentSessionListStore } from "../happyAgent/happyAgentSessionListStore.js";
import type { HappyAgentBot, HappyAgentTask } from "../happyAgent/happyAgentTypes.js";
import { UserError } from "../types.js";
import type { HappyAgentAgentSettingsDeps } from "./agentSettingsStore.js";
import type { HappyAgentAgentSettingsSubject } from "./agentSettingsTypes.js";

const noop = () => undefined;

function taskSubject(task: HappyAgentTask): HappyAgentAgentSettingsSubject {
    return {
        agentId: task.conversation.id,
        name: task.name,
        nameEditable: task.canEdit !== false && !task.archived,
        // A task's are kept with its settings.
        instructionsEditable: false,
    };
}

/**
 * Happy Cloud says what may be changed on a bot it places; a Happy Agent
 * daemon's own, which has no kind, can always be renamed.
 */
function botSubject(bot: HappyAgentBot): HappyAgentAgentSettingsSubject {
    return {
        agentId: bot.conversation.id,
        name: bot.name,
        nameEditable: bot.kind === undefined || bot.canRename === true || bot.editable === true,
        // The server sends them to whoever may edit them; a bot that has none yet sends none.
        ...(bot.editable === true ? { instructions: bot.instructions ?? "" } : {}),
        instructionsEditable: bot.editable === true,
    };
}

/**
 * Whoever sees an automaton may edit its instructions, and the server refuses
 * the few who may not; its security and network are for its owner, which its
 * settings say.
 */
function automatonSubject(automaton: HappyAgentAutomaton): HappyAgentAgentSettingsSubject {
    return {
        agentId: automaton.agentId,
        name: automaton.name,
        // A server that does not say who may rename it refuses whoever may not.
        nameEditable: automaton.canRename ?? automaton.canEdit ?? true,
        instructions: automaton.instructions ?? "",
        instructionsEditable: true,
    };
}

/** The tasks, bots and automata of one connection, as its settings dialog edits them. */
export function happyAgentAgentSettingsSubjectsCreate(deps: {
    readonly list: () => HappyAgentSessionListStore;
    readonly automata: () => HappyAgentAutomataStore | undefined;
}): HappyAgentAgentSettingsDeps["subjects"] {
    return {
        read(target) {
            switch (target.kind) {
                case "task": {
                    const { tasks, taskDirectory, tasksArchived } = deps.list().get();
                    const task = [...tasks, ...taskDirectory, ...tasksArchived].find(
                        (entry) => entry.id === target.taskId,
                    );
                    return task && taskSubject(task);
                }
                case "bot": {
                    const bot = deps
                        .list()
                        .get()
                        .bots.find((entry) => entry.id === target.botId);
                    return bot && botSubject(bot);
                }
                case "automaton": {
                    const snapshot = deps.automata()?.get();
                    const automaton = snapshot?.automata.find(
                        (entry) => entry.id === target.automatonId,
                    );
                    if (automaton) return automatonSubject(automaton);
                    return snapshot?.hidden.has(target.automatonId) ? null : undefined;
                }
            }
        },
        subscribe: (target, listener) =>
            target.kind === "automaton"
                ? (deps.automata()?.subscribe(listener) ?? noop)
                : deps.list().subscribe(listener),
        async save(target, changes) {
            switch (target.kind) {
                case "task": {
                    const list = deps.list();
                    if (changes.name === undefined) return;
                    if (await list.taskRename(target.taskId, changes.name)) return;
                    // The row says a refused rename too; the dialog says it here instead.
                    const failure = list.get().taskFailures.get(target.taskId);
                    if (failure) list.taskFailureDismiss(target.taskId);
                    throw failure?.error ?? new UserError(t().desktop.agentSettings.notRenamed);
                }
                case "bot": {
                    const list = deps.list();
                    const bot = list.get().bots.find((entry) => entry.id === target.botId);
                    if (bot?.kind !== undefined) return list.botUpdate(target.botId, changes);
                    if (changes.name === undefined) return;
                    if (await list.botRename(target.botId, changes.name)) return;
                    throw new UserError(t().desktop.agentSettings.notRenamed);
                }
                case "automaton":
                    return deps.automata()?.automatonUpdate(target.automatonId, changes);
            }
        },
    };
}
