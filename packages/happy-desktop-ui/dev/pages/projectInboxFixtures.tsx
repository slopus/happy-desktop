import type {
    HappyAgentProjectDecision,
    HappyAgentProjectInboxDraft,
    HappyAgentProjectInboxEntry,
    HappyAgentProjectInboxItem,
} from "happy-desktop-state";
import { HappyAgentProjectInbox } from "../../src/pages/projectInbox/HappyAgentProjectInbox";

const noop = () => undefined;
/** Saturday, 2 January 2027, 10:40. */
const NOW = Date.UTC(2027, 0, 2, 10, 40);
const MINUTE = 60_000;
const DAY = 86_400_000;

const PEOPLE: Readonly<Record<string, string>> = {
    maya: "Maya Okafor",
    jonas: "Jonas Lind",
    priya: "Priya Raman",
};

const HOST = {
    now: NOW,
    zone: { timeZone: "UTC" },
    viewerId: "maya",
    personName: (userId: string) => PEOPLE[userId],
    agentName: (_: string, title: string | null) => title ?? "Coordinator",
    onAgentOpen: noop,
};

const question = (
    id: string,
    header: string,
    text: string,
    options: readonly (readonly [string, string])[] = [],
    multiSelect = false,
) => ({
    id,
    header,
    question: text,
    multiSelect,
    required: true,
    options: options.map(([label, description]) => ({ label, description })),
});

const item = (
    id: string,
    agent: string,
    minutes: number,
    userId: string,
    ask: HappyAgentProjectInboxItem["ask"],
): HappyAgentProjectInboxItem => ({
    id,
    agentId: id,
    title: agent,
    forUserIds: [userId],
    canAnswer: true,
    blocking: true,
    createdAt: NOW - minutes * MINUTE,
    expiresAt: null,
    ask,
});

const asks = (
    id: string,
    questions: readonly ReturnType<typeof question>[],
    context?: string,
): HappyAgentProjectInboxItem["ask"] => ({
    kind: "question",
    request: {
        requestId: id,
        toolCallId: id,
        questions,
        ...(context === undefined ? {} : { context }),
    },
});

const entry = (
    of: HappyAgentProjectInboxItem,
    rest: Partial<HappyAgentProjectInboxEntry> = {},
): HappyAgentProjectInboxEntry => ({
    item: of,
    yours: of.forUserIds.includes("maya"),
    drafts: new Map(),
    sending: false,
    ...rest,
});

const draft = (selected: readonly string[], text = ""): HappyAgentProjectInboxDraft => ({
    selected,
    text,
});

const FORM = item(
    "address",
    "Address form with autocomplete",
    12,
    "maya",
    asks(
        "address",
        [
            question("lookup", "Address lookup", "Which service should suggest addresses?", [
                ["Google Places", "Best coverage, about $280 a month at today’s traffic"],
                ["Loqate", "Strong in the UK and Germany, about $190 a month"],
            ]),
            question("fallback", "When it fails", "What should the form say when nothing matches?"),
        ],
        "The form is ready but for its address lookup. Both services pass the **12 test addresses**.",
    ),
);

const COUNTRIES = item(
    "wallets",
    "Apple Pay and Google Pay",
    4,
    "jonas",
    asks("wallets", [
        question(
            "countries",
            "Countries",
            "Where do wallets go live first?",
            [
                ["Ireland", "Smallest market, easy to watch"],
                ["Germany", "42% of orders"],
                ["Norway", ""],
            ],
            true,
        ),
    ]),
);

const APPROVAL: HappyAgentProjectInboxItem = item(
    "load",
    "Load test before the release",
    31,
    "maya",
    {
        kind: "approval",
        form: {
            title: "Let “Load test before the release” use your computer Studio Mac?",
        } as Extract<HappyAgentProjectInboxItem["ask"], { kind: "approval" }>["form"],
    },
);

const TONE = item(
    "copy",
    "Error messages, one tone",
    58,
    "maya",
    asks("copy", [
        question("tone", "Tone", "How should a declined card sound?", [
            ["Plain", "“Your bank declined this card.”"],
            ["Warm", "“That card didn’t go through. Want to try another?”"],
        ]),
    ]),
);

const decision = (
    id: string,
    topic: string | null,
    text: string,
    by: string,
    ago: number,
    agentTitle: string,
    rest: Partial<HappyAgentProjectDecision> = {},
): HappyAgentProjectDecision => ({
    id,
    topic,
    decision: text,
    quote: null,
    decidedBy: { userId: by, name: PEOPLE[by]! },
    decidedAt: NOW - ago,
    agentId: id,
    agentTitle,
    source: "answer",
    secondHand: false,
    replaces: null,
    replacedBy: null,
    editedBy: null,
    editedAt: null,
    version: 1,
    ...rest,
});

const DECISIONS = [
    decision(
        "release",
        "Release date",
        "Ship on 14 January, without wallets in Norway",
        "maya",
        42 * MINUTE,
        "Coordinator",
        {
            source: "agent",
            secondHand: true,
            quote: "Let’s not wait for Norway. The 14th stands, they follow in February.",
            replaces: "before",
        },
    ),
    decision(
        "steps",
        "Which step comes first, address or payment?",
        "Address first",
        "maya",
        3 * 60 * MINUTE,
        "Address form with autocomplete",
    ),
    decision(
        "guest",
        "Can people pay without an account?",
        "Yes, and offer the account after the order",
        "priya",
        DAY,
        "Where people drop out today",
        { editedBy: { userId: "maya", name: PEOPLE.maya! }, editedAt: NOW - DAY / 2, version: 2 },
    ),
    decision(
        "before",
        "Release date",
        "Ship on 14 January in every country",
        "jonas",
        3 * DAY,
        "Coordinator",
        { source: "agent", replacedBy: "release" },
    ),
];

const inbox = (
    entries: readonly HappyAgentProjectInboxEntry[],
    decisions: readonly HappyAgentProjectDecision[] = DECISIONS,
    part: "questions" | "decisions" = "questions",
) => (
    <HappyAgentProjectInbox
        decisionActions={{
            queryUpdate: noop,
            moreLoad: noop,
            decisionCorrect: () => Promise.resolve(true),
            decisionConfirm: noop,
            decisionRemove: noop,
            failureDismiss: noop,
        }}
        decisions={{ decisions, query: "", more: false, loadingMore: false }}
        host={HOST}
        inbox={{
            entries,
            yours: entries.filter((one) => one.yours && !one.settled).length,
            others: entries.filter((one) => !one.yours && !one.settled).length,
        }}
        onOptionToggle={noop}
        onSettledDismiss={noop}
        onSubmit={noop}
        onTextChange={noop}
        part={part}
        writable
    />
);

/** Two that wait for the reader, one of them to approve, and one for somebody else. */
export const inboxOpen = () => inbox([entry(APPROVAL), entry(FORM), entry(COUNTRIES)]);

/** One on its way, one the reader answered, and one somebody else was first with. */
export const inboxAnswering = () =>
    inbox([
        entry(TONE, {
            drafts: new Map([["tone", draft([], "Warm, but never a question.")]]),
            settled: {
                answers: { tone: ["Plain"] },
                userId: "jonas",
                mine: false,
            },
        }),
        entry(FORM, {
            drafts: new Map([
                ["lookup", draft(["Loqate"])],
                ["fallback", draft([], "We can’t find that address. You can type it in yourself.")],
            ]),
            sending: true,
        }),
    ]);

export const inboxDecisions = () => inbox([], DECISIONS, "decisions");
export const inboxEmpty = () => inbox([], []);
