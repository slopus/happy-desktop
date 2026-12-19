import {
    happyAgentFormCompare,
    happyAgentFormRead,
    happyAgentFormSecure,
    type HappyAgentForm,
    type HappyAgentFormOutcome,
    type HappyAgentFormPendingSummary,
} from "./happyAgentFormRequest.js";
import type {
    HappyAgentFormsDevice,
    HappyAgentFormsSource,
    HappyAgentFormsSourceSink,
} from "./happyAgentFormRequestsStore.js";

/*
 * Preview data for GenUI Forms while happy-cluster's `genui-forms-api` is not
 * deployed: the four kinds the first release covers, and two settled ones,
 * written as the server's JSON and read through the same reader the server's
 * answers go through. Only the fixture source and the blueprint use these.
 */

const MINUTE = 60_000;

type Json = Readonly<Record<string, unknown>>;

/**
 * A compiled render document holding `children`, one block each, under a plain
 * root. A form's document holds its fields; its `actions` are the card's own
 * buttons, pinned under them.
 */
function documentOf(elements: Readonly<Record<string, Json>>, children: readonly string[]): Json {
    return {
        genuiRender: 1,
        compiler: "fixture",
        root: "form",
        elements: {
            ...elements,
            form: { type: "box", props: { gap: "blocks" }, children },
        },
    };
}

/** The forms waiting in one chat, as the server would send them at `now`. */
export function happyAgentFormFixturesPendingJson(agentId: string, now: number): Json[] {
    const joinActions = [
        { id: "approve", label: "Allow join", style: "primary" },
        { id: "deny", label: "Deny", style: "destructive" },
    ];
    const handbookActions = [
        { id: "approve", label: "Approve & apply", style: "primary" },
        { id: "deny", label: "Not now", style: "secondary" },
    ];
    const questionActions = [{ id: "submit", label: "Answer", style: "primary" }];
    const secretActions = [
        { id: "submit", label: "Save secret", style: "primary" },
        { id: "deny", label: "Decline", style: "secondary" },
    ];
    const common = {
        agentId,
        runId: "run_fixture",
        audience: { kind: "owner_input" },
        canAnswer: true,
        status: "pending",
        outcome: null,
        response: null,
        resolution: null,
        version: "1",
    };
    return [
        {
            ...common,
            id: `frm_${agentId}_join`,
            toolCallId: "call_join",
            origin: "system",
            security: true,
            kind: "join_computer",
            category: "security",
            severity: "normal",
            urgency: "urgent",
            blocking: true,
            topLabel: "Security · Approval needed",
            topLabelKey: "security.approval_needed",
            title: "Let Release bot join your computer “core”?",
            bodyMarkdown:
                "To run `cargo test` for happy-cluster. It works in its own folder on core and sees nothing outside it.",
            // A join request has no document: the card draws its title, body and actions.
            document: null,
            actions: joinActions,
            createdAt: now - 20_000,
            expiresAt: now + 2 * MINUTE - 20_000,
            onTimeout: { action: "deny", values: null },
            route: "server_action",
            serverAction: {
                type: "join_computer",
                params: {
                    computerId: "cmp_core",
                    computerName: "core",
                    agentId: "release-bot",
                    requestedAt: now - 20_000,
                },
            },
        },
        {
            ...common,
            id: `frm_${agentId}_handbook`,
            toolCallId: "call_handbook",
            origin: "system",
            security: false,
            kind: "handbook_apply",
            category: "development",
            severity: "normal",
            urgency: "normal",
            blocking: false,
            topLabel: "Handbook · Review",
            topLabelKey: "handbook.review",
            title: "Apply 2 handbook pages?",
            bodyMarkdown: "Applied pages take effect for every agent on the server at once.",
            document: documentOf(
                {
                    diff: {
                        type: "code",
                        props: {
                            title: "Releasing & deploying",
                            language: "diff",
                            text: "@@ -4,2 +4,3 @@\n ## Desktop\n-Previews ship from main after a green check.\n+Previews ship from main after a green check and a gym run at the cheap depth.\n+Production runs the full depth.",
                        },
                    },
                    "diff-2": {
                        type: "code",
                        props: {
                            title: "Computers: Macs only for iOS",
                            language: "diff",
                            text: "@@ -12,1 +12,1 @@\n-Pick the one with the fewest agents on it.\n+Pick the Mac with the fewest agents on it; detach when done.",
                        },
                    },
                },
                ["diff", "diff-2"],
            ),
            actions: handbookActions,
            createdAt: now - 6 * MINUTE,
            expiresAt: null,
            onTimeout: null,
            route: "server_action",
            serverAction: { type: "handbook_apply", params: {} },
        },
        {
            ...common,
            id: `frm_${agentId}_question`,
            toolCallId: "call_question",
            origin: "agent",
            security: false,
            kind: "question",
            category: "development",
            severity: "normal",
            urgency: "normal",
            blocking: true,
            topLabel: "Question · Agent waiting",
            topLabelKey: "question.agent_waiting",
            title: "How should I roll out the migration?",
            bodyMarkdown: "The accounts table has 4.2 M rows. Writes keep flowing while it runs.",
            document: documentOf(
                {
                    rollout: {
                        type: "input",
                        props: {
                            name: "rollout",
                            kind: "select",
                            label: "Rollout",
                            required: true,
                            options: [
                                {
                                    value: "batches",
                                    label: "In batches",
                                    description:
                                        "Keep writes available while each batch completes.",
                                },
                                {
                                    value: "transaction",
                                    label: "In one transaction",
                                    description: "Finish the whole migration together.",
                                },
                                {
                                    value: "dry-run",
                                    label: "Dry run first",
                                    description: "Report what would change and stop.",
                                },
                            ],
                        },
                    },
                },
                ["rollout"],
            ),
            actions: questionActions,
            createdAt: now - 2 * MINUTE,
            expiresAt: now + 28 * MINUTE,
            onTimeout: { action: "cancel", values: null },
            route: "tool_result",
            serverAction: null,
        },
        {
            ...common,
            id: `frm_${agentId}_secret`,
            toolCallId: "call_secret",
            origin: "system",
            security: true,
            kind: "secret",
            category: "security",
            severity: "normal",
            urgency: "normal",
            blocking: false,
            topLabel: "Security · Secret needed",
            topLabelKey: "security.secret_needed",
            title: "Add an OpenAI API key for this chat",
            bodyMarkdown:
                "Saved as `OPENAI_API_KEY`, a secret of yours. The agent can use it in commands but never sees its value.",
            document: null,
            actions: secretActions,
            createdAt: now - 4 * MINUTE,
            expiresAt: null,
            onTimeout: null,
            route: "server_action",
            serverAction: { type: "secret", params: { variable: "OPENAI_API_KEY" } },
        },
    ];
}

/** Two forms of the same chat already settled: one answered on a phone, one run out. */
export function happyAgentFormFixturesResolvedJson(agentId: string, now: number): Json[] {
    const [join, , question] = happyAgentFormFixturesPendingJson(agentId, now - 40 * MINUTE);
    return [
        {
            ...join,
            id: `frm_${agentId}_join_earlier`,
            status: "answered",
            outcome: "approved",
            version: "2",
            response: {
                action: "approve",
                values: {},
                by: "person",
                answeredBy: { userId: "steve", name: "Steve" },
                answeredAt: now - 39 * MINUTE,
                device: {
                    deviceId: "device-iphone",
                    platform: "ios",
                    appVersion: "2026.12.5",
                    name: "Steve’s iPhone",
                },
            },
        },
        {
            ...question,
            id: `frm_${agentId}_escalation_earlier`,
            origin: "system",
            security: true,
            kind: "permission",
            category: "security",
            topLabel: "Security · Approval needed",
            title: "Run outside the sandbox: pnpm install",
            onTimeout: { action: "deny", values: null },
            status: "expired",
            outcome: "expired",
            version: "2",
            response: {
                action: "deny",
                values: {},
                by: "timeout",
                answeredBy: null,
                answeredAt: now - 10 * MINUTE,
                device: null,
            },
        },
    ];
}

function read(json: readonly Json[]): HappyAgentForm[] {
    return json.flatMap((entry) => {
        const form = happyAgentFormRead(entry);
        return form ? [form] : [];
    });
}

/** A chat's pending forms read as the client reads the server's. */
export function happyAgentFormFixturesPending(agentId: string, now: number): HappyAgentForm[] {
    return read(happyAgentFormFixturesPendingJson(agentId, now));
}

export function happyAgentFormFixturesResolved(agentId: string, now: number): HappyAgentForm[] {
    return read(happyAgentFormFixturesResolvedJson(agentId, now));
}

/** A chat's summary as the server writes it (4.2), or null with nothing pending. */
export function happyAgentFormSummaryOf(
    agentId: string,
    forms: Iterable<HappyAgentForm>,
): HappyAgentFormPendingSummary | null {
    const pending = [...forms]
        .filter((form) => form.agentId === agentId && form.status === "pending")
        .sort(happyAgentFormCompare);
    const first = pending[0];
    if (!first) return null;
    const expiries = pending.flatMap((form) => (form.expiresAt === null ? [] : [form.expiresAt]));
    return {
        agentId,
        count: pending.length,
        severity: pending.some((form) => form.severity === "critical")
            ? "critical"
            : pending.some((form) => form.severity === "normal")
              ? "normal"
              : "low",
        urgent: pending.some((form) => form.urgency === "urgent"),
        blocking: pending.some((form) => form.blocking),
        security: pending.some(happyAgentFormSecure),
        topLabel: first.topLabel,
        earliestExpiresAt: expiries.length === 0 ? null : Math.min(...expiries),
        formIds: pending.map((form) => form.id),
    };
}

/** What the server would call an answer, by the kind of form and the button pressed. */
function outcomeOf(form: HappyAgentForm, action: string): HappyAgentFormOutcome {
    const primary = form.actions.find((entry) => entry.id === action)?.style === "primary";
    if (form.kind === "handbook_apply") return primary ? "applied" : "dismissed";
    if (form.kind === "join_computer" || form.kind === "permission" || form.kind === "purchase")
        return primary ? "approved" : "denied";
    if (form.kind === "secret" && !primary) return "dismissed";
    return "answered";
}

/**
 * A source serving the fixtures in the server's shapes: the chats it names
 * and every chat opened get the pending set the first time, an answer
 * settles after a moment, and a form whose time runs out settles as its
 * `onTimeout` says.
 */
export function happyAgentFormRequestsFixtureSource(deps: {
    readonly agentIds: readonly string[];
    readonly answeredBy: { readonly userId: string; readonly name: string };
    readonly device: HappyAgentFormsDevice;
    readonly now?: () => number;
}): HappyAgentFormsSource {
    const now = deps.now ?? Date.now;
    const forms = new Map<string, HappyAgentForm>();
    const seeded = new Set<string>();
    let sink: HappyAgentFormsSourceSink | undefined;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const later = (ms: number, run: () => void) => {
        const timer = setTimeout(() => {
            timers.delete(timer);
            run();
        }, ms);
        timers.add(timer);
    };
    const publish = (form: HappyAgentForm) => {
        forms.set(form.id, form);
        sink?.formApply(form, happyAgentFormSummaryOf(form.agentId, forms.values()));
    };
    const expire = (id: string) => {
        const form = forms.get(id);
        if (form?.status !== "pending") return;
        publish({
            ...form,
            status: form.onTimeout?.action === "cancel" ? "canceled" : "expired",
            outcome: form.onTimeout?.action === "cancel" ? "canceled" : "expired",
            version: `${form.version}+`,
            response:
                form.onTimeout?.action === "cancel"
                    ? null
                    : {
                          action:
                              form.actions.find((action) => action.style === "destructive")?.id ??
                              "deny",
                          values: new Map(),
                          by: "timeout",
                          answeredBy: null,
                          answeredAt: now(),
                          device: null,
                      },
        });
    };
    const seed = (agentId: string) => {
        if (seeded.has(agentId)) return;
        seeded.add(agentId);
        const at = now();
        for (const form of [
            ...happyAgentFormFixturesResolved(agentId, at),
            ...happyAgentFormFixturesPending(agentId, at),
        ]) {
            forms.set(form.id, form);
            if (form.status === "pending" && form.expiresAt !== null)
                later(Math.max(0, form.expiresAt - at), () => expire(form.id));
        }
    };
    const summaries = () =>
        [...seeded].flatMap((agentId) => {
            const summary = happyAgentFormSummaryOf(agentId, forms.values());
            return summary ? [summary] : [];
        });
    return {
        follow: (next) => {
            sink = next;
            for (const agentId of deps.agentIds) seed(agentId);
            next.summariesReplace(summaries());
            return () => {
                sink = undefined;
                for (const timer of timers) clearTimeout(timer);
                timers.clear();
            };
        },
        chatRead: (agentId) => {
            seed(agentId);
            const chat = [...forms.values()].filter((form) => form.agentId === agentId);
            return Promise.resolve({
                forms: chat.sort(happyAgentFormCompare),
                summary: happyAgentFormSummaryOf(agentId, chat),
            });
        },
        answer: (answer) =>
            new Promise((resolve, reject) => {
                const form = forms.get(answer.formId);
                if (!form) {
                    reject(new Error("This request is no longer there."));
                    return;
                }
                if (form.status !== "pending") {
                    resolve(form);
                    return;
                }
                later(500, () => {
                    const answered: HappyAgentForm = {
                        ...form,
                        status: "answered",
                        outcome: outcomeOf(form, answer.action),
                        version: `${form.version}+`,
                        response: {
                            action: answer.action,
                            values: answer.values,
                            by: "person",
                            answeredBy: deps.answeredBy,
                            answeredAt: now(),
                            device: {
                                deviceId: deps.device.deviceId,
                                platform: deps.device.platform,
                                appVersion: deps.device.appVersion,
                                name: deps.device.name ?? null,
                            },
                        },
                    };
                    publish(answered);
                    resolve(answered);
                });
            }),
    };
}

/** A handbook diff of `lines` changed lines, for the large fixtures. */
function diffOf(page: string, lines: number): Json {
    const body = Array.from({ length: lines }, (_, line) =>
        line % 3 === 0
            ? ` Unchanged line ${String(line + 1)} of ${page}.`
            : line % 3 === 1
              ? `-Old rule ${String(line + 1)}: ask before every release step.`
              : `+New rule ${String(line + 1)}: ask once per release, then go.`,
    );
    return {
        type: "code",
        props: {
            title: page,
            language: "diff",
            text: [`@@ -1,${String(lines)} +1,${String(lines)} @@`, ...body].join("\n"),
        },
    };
}

/**
 * Two forms larger than any window: a handbook apply of four pages with long
 * diffs, and a question with seven options and a text area. The tray caps its
 * height and scrolls inside the card, its buttons and pager pinned.
 */
export function happyAgentFormFixturesLargeJson(agentId: string, now: number): Json[] {
    const [, handbook, question] = happyAgentFormFixturesPendingJson(agentId, now);
    const pages = [
        "Releasing & deploying",
        "Computers: Macs only for iOS",
        "Talking to users",
        "Customers in memory",
    ];
    const options = [
        ["batches", "In batches", "Keep writes available while each batch completes."],
        ["transaction", "In one transaction", "Finish the whole migration together."],
        ["dry-run", "Dry run first", "Report what would change and stop."],
        ["shadow", "Shadow table", "Copy into a new table, then swap names."],
        ["replica", "On a replica first", "Promote the replica once it has caught up."],
        ["night", "Tonight at 2 AM", "Run in the quietest hour, in batches."],
        ["skip", "Skip for now", "Leave the table as it is and move on."],
    ];
    return [
        {
            ...handbook,
            id: `frm_${agentId}_handbook_large`,
            title: "Apply 4 handbook pages?",
            bodyMarkdown:
                "Applied pages take effect for every agent on the server at once. These four rewrite how releases ask for approval, which computers agents use, where users reach us and how customers are recorded.",
            document: documentOf(
                Object.fromEntries(
                    pages.map((page, index) => [`diff-${String(index)}`, diffOf(page, 14)]),
                ),
                pages.map((_, index) => `diff-${String(index)}`),
            ),
        },
        {
            ...question,
            id: `frm_${agentId}_question_large`,
            title: "How should I roll out the migration, and what should I watch?",
            bodyMarkdown:
                "The accounts table has 4.2 M rows and takes writes all day. Each way below trades time against risk differently; pick one, and tell me anything I should check before or after it runs.",
            document: documentOf(
                {
                    rollout: {
                        type: "input",
                        props: {
                            name: "rollout",
                            kind: "select",
                            label: "Rollout",
                            required: true,
                            options: options.map(([value, label, description]) => ({
                                value,
                                label,
                                description,
                            })),
                        },
                    },
                    notes: {
                        type: "input",
                        props: {
                            name: "notes",
                            kind: "multiline",
                            label: "Anything to watch?",
                            placeholder: "Dashboards, alerts, people to tell…",
                        },
                    },
                },
                ["rollout", "notes"],
            ),
        },
    ];
}

/** The large forms, read as the store holds them. */
export function happyAgentFormFixturesLarge(agentId: string, now: number): HappyAgentForm[] {
    return read(happyAgentFormFixturesLargeJson(agentId, now));
}
