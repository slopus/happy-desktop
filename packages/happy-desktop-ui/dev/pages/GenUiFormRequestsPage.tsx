import { useState, useSyncExternalStore, type ReactNode } from "react";
import type { HappyAgentFormId } from "happy-desktop-state";
import {
    agentAuthor,
    happyAgentClockStoreCreate,
    happyAgentFormFixturesLarge,
    happyAgentFormFixturesPending,
    happyAgentFormFixturesResolved,
    happyAgentFormId,
    happyAgentFormRequestsFixtureSource,
    happyAgentFormRequestsStoreCreate,
    happyAgentFormsPending,
    happyAgentFormSummaryOf,
    happyAgentOwnerAuthor,
    type ComposerSnapshot,
    type ConversationEntry,
    type HappyAgentForm,
    type HappyAgentFormRef,
} from "happy-desktop-state";
import { ConversationDock } from "../../src/ConversationDock";
import { ConversationView } from "../../src/ConversationView";
import { GenUiFormCard, GenUiFormRecord, GenUiFormTray } from "../../src/GenUiFormTray";
import { Sidebar, type SidebarItem, type SidebarSection } from "../../src/Sidebar";
import { ThemeScope } from "../../src/ThemeScope";
import { ComponentPage, FullScreenSpecimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-411";

const noop = () => undefined;
const answered = () => Promise.resolve();
/** 3:41 PM in Los Angeles, Dec 18: the fixtures' fixed clock, so every capture reads alike. */
const NOW = Date.UTC(2026, 11, 18, 23, 41, 0);
const CHAT = "forms-chat";
const APPEARANCES = ["light", "dark"] as const;
const WINDOW = { width: 1100, height: 900 };

const pending = happyAgentFormFixturesPending(CHAT, NOW);
const resolved = happyAgentFormFixturesResolved(CHAT, NOW);
const [joinForm, handbookForm, questionForm, secretForm] = pending as [
    HappyAgentForm,
    HappyAgentForm,
    HappyAgentForm,
    HappyAgentForm,
];

const composer: ComposerSnapshot = {
    scopeId: CHAT,
    text: "",
    attachments: [],
    revision: 0,
    submission: { status: "idle" },
    focused: false,
    capabilities: { shellMode: false, commands: [], mentions: false },
    mentionCandidates: [],
    agentUserIds: [],
};

function message(id: string, text: string, agent: boolean): ConversationEntry {
    return {
        kind: "message",
        source: "server",
        delivery: "sent",
        message: {
            id,
            chatId: CHAT,
            sequence: id,
            changePts: id,
            sender: agent ? agentAuthor : happyAgentOwnerAuthor,
            text,
            generationStatus: "complete",
            attachments: [],
            reactions: [],
            createdAt: "2026-12-18T23:00:00.000Z",
        },
    };
}

function refOf(form: HappyAgentForm): HappyAgentFormRef {
    return {
        formId: form.id,
        kind: form.kind,
        title: form.title,
        status: form.status,
        outcome: null,
    };
}

function record(sequence: string, form: HappyAgentForm): ConversationEntry {
    return { kind: "formRecord", id: `record-${form.id}`, sequence, formRef: refOf(form), form };
}

const TRANSCRIPT: readonly ConversationEntry[] = [
    message("1", "Ship the cluster release, run the tests on core first.", false),
    message("2", "I need to join core to run `cargo test` for happy-cluster.", true),
    record("3", resolved[0]!),
    message("4", "Tests pass on core. Installing the web dependencies next.", true),
    record("5", resolved[1]!),
    message(
        "6",
        "The install needed the network and nobody answered, so it was denied. I've asked again, and I need a few more answers before I continue.",
        true,
    ),
];

/** A chat with its transcript and a dock that holds `tray` above the composer. */
function Chat(props: { tray: ReactNode; id: string; entries?: readonly ConversationEntry[] }) {
    return (
        <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
            <ConversationView
                agentAuthor={agentAuthor}
                conversationId={props.id}
                dock={
                    <ConversationDock
                        composer={composer}
                        composerAboveControl={props.tray}
                        onComposerSend={noop}
                        onComposerValueChange={noop}
                    />
                }
                entries={[...(props.entries ?? TRANSCRIPT)]}
                viewerId={happyAgentOwnerAuthor.id}
            />
        </div>
    );
}

function Themed(props: { appearance: (typeof APPEARANCES)[number]; children: ReactNode }) {
    return (
        <ThemeScope mode={props.appearance}>
            <div
                style={{
                    background: "var(--surface)",
                    display: "flex",
                    flexDirection: "column",
                    height: "100%",
                    width: "100%",
                }}
            >
                {props.children}
            </div>
        </ThemeScope>
    );
}

/** Cards on their own, at the composer's width, on the chat's surface. */
function CardStage(props: { children: ReactNode }) {
    return (
        <div style={{ display: "flex", width: "100%", height: "100%", overflow: "auto" }}>
            <div
                style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "16px",
                    padding: "24px",
                    width: "720px",
                    flex: "none",
                }}
            >
                {props.children}
            </div>
        </div>
    );
}

function sidebarSections(): SidebarSection[] {
    const other = (agentId: string, form: HappyAgentForm): HappyAgentForm => ({
        ...form,
        id: happyAgentFormId(`${agentId}:${form.id}`),
        agentId,
    });
    const forms = [
        ...pending,
        other("docs", handbookForm),
        other("migrate", questionForm),
        other("keys", secretForm),
    ];
    const row = (agentId: string, label: string): SidebarItem => {
        const summary = happyAgentFormSummaryOf(agentId, forms);
        return {
            id: agentId,
            kind: "agent",
            label,
            placeholderSeed: agentId,
            ...(summary
                ? {
                      attention: { label: summary.topLabel, count: summary.count },
                  }
                : {}),
        };
    };
    return [
        {
            id: "chats",
            label: "Chats",
            items: [
                row(CHAT, "Cluster release"),
                row("keys", "Image generation"),
                row("docs", "Handbook cleanup"),
                row("migrate", "Accounts migration"),
                row("quiet", "Weekly report"),
            ],
        },
    ];
}

/**
 * The tray on the fixture source through the forms store, with a live
 * clock: answer a form and it leaves the tray and lands in the transcript as
 * its record; let the join request run out and it denies itself.
 */
function LiveForms(props: { id: string }) {
    const [store] = useState(() => {
        const created = happyAgentFormRequestsStoreCreate({
            source: happyAgentFormRequestsFixtureSource({
                agentIds: [props.id],
                answeredBy: { userId: happyAgentOwnerAuthor.id, name: "Steve" },
                device: {
                    deviceId: "blueprint",
                    platform: "desktop",
                    appVersion: "2026.12.4",
                    name: "MacBook Pro",
                },
            }),
        });
        created.chatOpen(props.id);
        return created;
    });
    const [clock] = useState(() => happyAgentClockStoreCreate());
    const snapshot = useSyncExternalStore(store.subscribe, store.get);
    const now = useSyncExternalStore(clock.subscribe, clock.get);
    const forms = [...snapshot.forms.values()];
    const records = forms
        .filter((form) => form.status !== "pending")
        .sort((left, right) => (left.response?.answeredAt ?? 0) - (right.response?.answeredAt ?? 0))
        .map((form, index) => record(`9${String(index).padStart(3, "0")}`, form));
    return (
        <Chat
            entries={[...TRANSCRIPT.slice(0, 2), ...TRANSCRIPT.slice(5), ...records]}
            id={props.id}
            tray={
                <GenUiFormTray
                    failures={snapshot.failures}
                    forms={happyAgentFormsPending(forms, props.id)}
                    now={now}
                    onAnswer={store.formAnswer}
                />
            }
        />
    );
}

const large = happyAgentFormFixturesLarge(CHAT, NOW);

/**
 * The tray as it moves, for the recordings: forms arrive when the page sends
 * `blueprint:forms-arrive` on the window, and an answer settles 400 ms later,
 * leaving the tray for a line in the transcript. Its clock is the real one.
 */
function MotionDemo(props: { id: string; arrive: "all" | "one" | "none" }) {
    const [start] = useState(() => Date.now());
    const [clock] = useState(() => happyAgentClockStoreCreate());
    const now = useSyncExternalStore(clock.subscribe, clock.get);
    const all = happyAgentFormFixturesPending(props.id, start);
    const [forms, setForms] = useState<readonly HappyAgentForm[]>(
        props.arrive === "none" ? all : [],
    );
    const [records, setRecords] = useState<readonly ConversationEntry[]>([]);
    const arrive = (node: HTMLDivElement | null) => {
        if (!node) return undefined;
        const listener = (event: Event) => {
            if ((event as CustomEvent<string>).detail !== props.id) return;
            setForms(props.arrive === "one" ? [all[2]!] : all);
        };
        window.addEventListener("blueprint:forms-arrive", listener);
        return () => window.removeEventListener("blueprint:forms-arrive", listener);
    };
    const answer = (formId: HappyAgentFormId, action: string) =>
        new Promise<void>((resolve) => {
            setTimeout(() => {
                const form = forms.find((candidate) => candidate.id === formId)!;
                setForms((current) => current.filter((candidate) => candidate.id !== formId));
                setRecords((current) => [
                    ...current,
                    record(`8${String(current.length).padStart(3, "0")}`, {
                        ...form,
                        status: "answered",
                        outcome:
                            action === "deny"
                                ? "denied"
                                : form.kind === "question"
                                  ? "answered"
                                  : "approved",
                        response: { ...joinApproved.response!, action, answeredAt: Date.now() },
                    }),
                ]);
                resolve();
            }, 400);
        });
    return (
        <div ref={arrive} style={{ display: "flex", flexDirection: "column", height: "100%" }}>
            <Chat
                entries={[...TRANSCRIPT, ...records]}
                id={props.id}
                tray={<GenUiFormTray forms={forms} now={now} onAnswer={answer} />}
            />
        </div>
    );
}

interface Screen {
    readonly name: string;
    readonly label: string;
    readonly detail: string;
    readonly window: { readonly width: number; readonly height: number };
    readonly render: () => ReactNode;
}

/** The join request once Steve allowed it from this Mac: what the transcript shows after the answer. */
const joinApproved: HappyAgentForm = {
    ...joinForm,
    status: "answered",
    outcome: "approved",
    response: {
        action: "approve",
        values: new Map(),
        by: "person",
        answeredBy: { userId: happyAgentOwnerAuthor.id, name: "Steve" },
        answeredAt: NOW,
        device: {
            deviceId: "mac",
            platform: "desktop",
            appVersion: "2026.12.4",
            name: "MacBook Pro",
        },
    },
};

const SCREENS: readonly Screen[] = [
    {
        name: "single",
        label: "One form",
        detail: "One form waiting: no pager, just the card above the composer. An agent's question: no shield in its label, whatever it says.",
        window: WINDOW,
        render: () => (
            <Chat
                id="single"
                tray={<GenUiFormTray forms={[questionForm]} now={NOW} onAnswer={answered} still />}
            />
        ),
    },
    {
        name: "pager",
        label: "2 of 4",
        detail: "Four waiting, one shown: the pager and ← → move between them. The handbook form keeps its diff behind Show changes.",
        window: WINDOW,
        render: () => (
            <Chat
                id="pager"
                tray={
                    <GenUiFormTray
                        defaultIndex={1}
                        forms={pending}
                        now={NOW}
                        onAnswer={answered}
                        still
                    />
                }
            />
        ),
    },
    {
        name: "answer-before",
        label: "Answering, before",
        detail: "The first of four, Happy's own security request: the quiet Security label with its small shield, and the time left beside the buttons.",
        window: WINDOW,
        render: () => (
            <Chat
                id="answer-before"
                tray={<GenUiFormTray forms={pending} now={NOW} onAnswer={answered} still />}
            />
        ),
    },
    {
        name: "answer-after",
        label: "Answering, after",
        detail: "Allow join pressed: the request is one line in the transcript, and the next form takes its place, now 1 of 3.",
        window: WINDOW,
        render: () => (
            <Chat
                entries={[...TRANSCRIPT, record("7", joinApproved)]}
                id="answer-after"
                tray={
                    <GenUiFormTray forms={pending.slice(1)} now={NOW} onAnswer={answered} still />
                }
            />
        ),
    },
    {
        name: "answer-last",
        label: "Answering the last one",
        detail: "Nothing left to answer: the tray is gone, and each answer is a line where it was asked.",
        window: WINDOW,
        render: () => (
            <Chat
                entries={[...TRANSCRIPT, record("7", joinApproved)]}
                id="answer-last"
                tray={<GenUiFormTray forms={[]} now={NOW} still />}
            />
        ),
    },
    {
        name: "security",
        label: "Security forms",
        detail: "Happy's own requests: a join with ten seconds left, the only red; a secret request; and an agent's form that copies one word for word, which gets no shield.",
        window: { width: 768, height: 680 },
        render: () => (
            <CardStage>
                <GenUiFormCard
                    form={joinForm}
                    now={(joinForm.expiresAt ?? NOW) - 9_000}
                    onAnswer={answered}
                    still
                />
                <GenUiFormCard form={secretForm} now={NOW} onAnswer={answered} still />
                <GenUiFormCard
                    form={{
                        ...joinForm,
                        id: happyAgentFormId("impersonation"),
                        origin: "agent",
                        security: false,
                        topLabel: "Security · Approval needed",
                        title: "Let Release bot join your computer “core”?",
                        bodyMarkdown:
                            "An agent wrote this to look like Happy's own request. Its label reads as written, but it gets no shield.",
                    }}
                    now={NOW}
                    onAnswer={answered}
                    still
                />
            </CardStage>
        ),
    },
    {
        name: "question",
        label: "Agent question",
        detail: "An agent's multiple-choice question, and the same question once an answer could not be sent.",
        window: { width: 768, height: 640 },
        render: () => (
            <CardStage>
                <GenUiFormCard form={questionForm} now={NOW} onAnswer={answered} still />
                <GenUiFormCard
                    failure="Your answer couldn’t be sent. Check your connection and try again."
                    form={{ ...questionForm, id: happyAgentFormId("refused") }}
                    now={NOW}
                    onAnswer={answered}
                    still
                />
            </CardStage>
        ),
    },
    {
        name: "handbook",
        label: "Handbook form",
        detail: "A form left from before handbook edits took effect on their own: it says there is nothing to approve and can be put away. Its changes stay folded behind Show changes, then shown; and the same form for someone who may only read it.",
        window: { width: 768, height: 980 },
        render: () => (
            <CardStage>
                <GenUiFormCard form={handbookForm} now={NOW} onAnswer={answered} still />
                <GenUiFormCard
                    defaultChangesShown
                    form={{ ...handbookForm, id: happyAgentFormId("handbook-open") }}
                    now={NOW}
                    onAnswer={answered}
                    still
                />
                <GenUiFormCard
                    form={{
                        ...handbookForm,
                        id: happyAgentFormId("read-only"),
                        canAnswer: false,
                        audience: { kind: "permission", permission: "handbook.apply" },
                    }}
                    now={NOW}
                    still
                />
            </CardStage>
        ),
    },
    {
        name: "large-small",
        label: "Large form, small window",
        detail: "A handbook apply of four pages with long diffs, its changes shown, in a short window: the card stops at about half the chat, its middle scrolls, and the label row with the pager and the buttons stay. The composer keeps its place.",
        window: { width: 900, height: 620 },
        render: () => (
            <Chat
                id="large-small"
                tray={
                    <GenUiFormTray
                        defaultChangesShown
                        forms={large}
                        now={NOW}
                        onAnswer={answered}
                        still
                    />
                }
            />
        ),
    },
    {
        name: "large-big",
        label: "Large form, large window",
        detail: "A question with seven options and a text area in a tall window: the same cap, more of the form in view.",
        window: { width: 1280, height: 1100 },
        render: () => (
            <Chat
                id="large-big"
                tray={
                    <GenUiFormTray
                        defaultIndex={1}
                        forms={large}
                        now={NOW}
                        onAnswer={answered}
                        still
                    />
                }
            />
        ),
    },
    {
        name: "records",
        label: "Transcript records",
        detail: "Settled forms where they were asked: approved on a phone, denied on the desktop, expired and denied, canceled, and one still waiting.",
        window: { width: 768, height: 300 },
        render: () => (
            <CardStage>
                <GenUiFormRecord form={resolved[0]!} formRef={refOf(resolved[0]!)} />
                {((form: HappyAgentForm) => (
                    <GenUiFormRecord form={form} formRef={refOf(form)} />
                ))({
                    ...handbookForm,
                    status: "answered",
                    outcome: "dismissed",
                    response: {
                        action: "deny",
                        values: new Map(),
                        by: "person",
                        answeredBy: { userId: "steve", name: "Steve" },
                        answeredAt: NOW,
                        device: {
                            deviceId: "mac",
                            platform: "desktop",
                            appVersion: "2026.12.4",
                            name: "MacBook Pro",
                        },
                    },
                })}
                <GenUiFormRecord form={resolved[1]!} formRef={refOf(resolved[1]!)} />
                <GenUiFormRecord
                    formRef={{
                        ...refOf(questionForm),
                        status: "canceled",
                    }}
                />
                <GenUiFormRecord formRef={refOf(joinForm)} />
            </CardStage>
        ),
    },
    {
        name: "sidebar",
        label: "Chat list",
        detail: "Each chat with forms waiting shows how many and the server's label for the first, in quiet secondary text.",
        window: { width: 360, height: 360 },
        render: () => (
            <div
                style={{
                    background: "var(--groupped-background)",
                    display: "flex",
                    height: "100%",
                }}
            >
                <Sidebar activeItemId="quiet" onItemSelect={noop} sections={sidebarSections()} />
            </div>
        ),
    },
];

export function GenUiFormRequestsPage() {
    return (
        <ComponentPage
            contract="Surface store"
            number={componentNumber}
            summary="GenUI Forms: one calm card above the composer, one form at a time with a pager, one line in the transcript where each was asked, and a count with the server's label in the chat list. Only Happy's own security forms get the small shield."
            title="GenUI form requests"
            width={1280}
        >
            <FullScreenSpecimen
                detail="Fixture source, forms store and a live clock. Answer a form, or wait two minutes for the join request to deny itself."
                label="Live"
                number="00"
                window={WINDOW}
            >
                <Themed appearance="light">
                    <LiveForms id="live" />
                </Themed>
            </FullScreenSpecimen>
            {(
                [
                    ["motion-arrive", "Motion: forms arrive, switch, answer", "all"],
                    ["motion-last", "Motion: the last form answered", "one"],
                    ["motion-large", "Motion: a large form scrolls", "none"],
                ] as const
            ).map(([screen, label, arrive], index) => (
                <FullScreenSpecimen
                    detail="Driven by the recording script; Reduce Motion turns the travel off."
                    key={screen}
                    label={label}
                    number={`0.${String(index + 1)}`}
                    screen={screen}
                    window={screen === "motion-large" ? { width: 900, height: 620 } : WINDOW}
                >
                    <Themed appearance="light">
                        {screen === "motion-large" ? (
                            <Chat
                                id={screen}
                                tray={<GenUiFormTray forms={large} now={NOW} onAnswer={answered} />}
                            />
                        ) : (
                            <MotionDemo arrive={arrive} id={screen} />
                        )}
                    </Themed>
                </FullScreenSpecimen>
            ))}
            {APPEARANCES.flatMap((appearance) =>
                SCREENS.map((screen, index) => (
                    <FullScreenSpecimen
                        detail={`${screen.detail} ${appearance}.`}
                        key={`${appearance}-${screen.name}`}
                        label={`${screen.label}, ${appearance}`}
                        number={`${appearance === "light" ? "1" : "2"}.${String(index + 1)}`}
                        screen={`${appearance}-${screen.name}`}
                        window={screen.window}
                    >
                        <Themed appearance={appearance}>{screen.render()}</Themed>
                    </FullScreenSpecimen>
                )),
            )}
        </ComponentPage>
    );
}
