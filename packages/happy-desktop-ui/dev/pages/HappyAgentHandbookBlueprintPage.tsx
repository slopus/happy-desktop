import { useState } from "react";
import type { DocumentEditorUser } from "../../src/DocumentEditor";
import type { HappyAgentHandbookPerson } from "../../src/pages/handbook/handbookPresentation";
import { handbookTreeOf } from "../../src/pages/handbook/handbookTree";
import type { HappyAgentHandbookEditorProps } from "../../src/pages/handbook/HappyAgentHandbookEditor";
import { HappyAgentHandbookFolderDialog } from "../../src/pages/handbook/HappyAgentHandbookFolderDialog";
import { HappyAgentHandbookMovePicker } from "../../src/pages/handbook/HappyAgentHandbookMovePicker";
import type {
    HappyAgentHandbookHistoryPanelProps,
    HappyAgentHandbookHistoryRow,
} from "../../src/pages/handbook/HappyAgentHandbookHistoryPanel";
import {
    HappyAgentHandbookPage,
    type HappyAgentHandbookFolderView,
    type HappyAgentHandbookListRow,
    type HappyAgentHandbookPageProps,
} from "../../src/pages/handbook/HappyAgentHandbookPage";
import {
    HappyAgentHandbookReviewSheet,
    type HappyAgentHandbookReviewEntry,
} from "../../src/pages/handbook/HappyAgentHandbookReviewSheet";
import { HappyAgentInstructionsSettings } from "../../src/pages/settings/HappyAgentInstructionsSettings";
import { HappyAgentSettingsShell } from "../../src/pages/settings/HappyAgentSettingsShell";
import { ComponentPage, FullScreenSpecimen, Specimen } from "../kit";
import { useDocumentAlone, useDocumentPair, type DocumentWindow } from "./documentFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "P-050";

const WINDOW = { width: 1280, height: 792 } as const;
const MINIMUM = { width: 760, height: 670 } as const;

const noop = () => undefined;

const STEVE: HappyAgentHandbookPerson = { id: "u_steve", name: "Steve Korshakov" };
const KIRILL: HappyAgentHandbookPerson = { id: "u_kirill", name: "Kirill" };
const ANA: HappyAgentHandbookPerson = { id: "u_ana", name: "Ana Lima" };
/** Kirill's Joy, as the sidebar draws an agent with no picture: the placeholder its ID picks. */
const JOY: HappyAgentHandbookPerson = {
    id: "a_joy_kirill",
    name: "Joy",
    kind: "agent",
    placeholderSeed: "a_joy_kirill",
};
/** An on-call bot, writing for nobody. */
const PAGER: HappyAgentHandbookPerson = {
    id: "a_pager",
    name: "Pager bot",
    kind: "agent",
    placeholderSeed: "a_pager",
};

/** Steve, as the app names the reader. */
const YOU: HappyAgentHandbookPerson = { ...STEVE, name: "You" };

/** Steve's own Joy, who writes in his private handbook for him. */
const JOY_STEVE: HappyAgentHandbookPerson = {
    ...JOY,
    id: "a_joy_steve",
    placeholderSeed: "a_joy_steve",
};

const STEVE_WRITING: DocumentEditorUser = { name: "Steve", tone: "ocean" };
const KIRILL_WRITING: DocumentEditorUser = { name: "Kirill", tone: "ember" };

const APPLIED_DEPLOYS = `## Deploying

Deploy straight to production after CI passes.

- Desktop previews ship from \`main\` through the release workflow.
- Never deploy on a Friday afternoon.
`;

const DRAFT_DEPLOYS = `## Deploying

Deploy to staging first; promote to production after a smoke test.

- Desktop previews ship from \`main\` through the release workflow.
- Never deploy on a Friday afternoon.
- Write the rollback command into the deploy thread before you start.
`;

/** The pages the item specimens open, with the state they show. */
const SPECIAL: Readonly<
    Record<
        string,
        {
            readonly id: string;
            readonly description?: string;
            readonly alwaysInContext?: boolean;
            readonly security?: boolean;
            readonly pending?: boolean;
            readonly revision?: number | null;
            readonly pendingPeople?: readonly HappyAgentHandbookPerson[];
        }
    >
> = {
    Deploys: {
        id: "hb_deploys",
        description: "How and when we ship each service",
        pending: true,
        revision: 5,
        pendingPeople: [KIRILL, STEVE, JOY],
    },
    "Incident comms": {
        id: "hb_incident",
        description: "Who says what, where, while an incident is open",
        pending: true,
        revision: null,
        pendingPeople: [KIRILL, JOY],
    },
    "Renewal playbook": {
        id: "hb_renewal",
        description: "Ninety days out: health check, champion, then the quote",
        pending: true,
        revision: 3,
        pendingPeople: [PAGER],
    },
    "Code style": { id: "hb_style", alwaysInContext: true, revision: 3 },
    Secrets: {
        id: "hb_secrets",
        description: "Where credentials live, and what an agent may never read",
        security: true,
        revision: 2,
    },
    "On-call": { id: "hb_oncall", revision: 2 },
    "Release notes": {
        id: "hb_release",
        description: "What changed, for people rather than for the code",
        pending: true,
        revision: null,
        pendingPeople: [ANA],
    },
    "Kickoff call": {
        id: "hb_kickoff",
        description: "The first meeting with a new customer: agenda and owners",
    },
    "First 30 days": {
        id: "hb_first-30",
        description: "Milestones a new customer should reach in their first month of onboarding",
        pending: true,
        revision: 2,
        pendingPeople: [ANA],
    },
};

/** A category, its folders, and their pages, as a team like Octavius's files them. */
type Shelf = readonly [name: string, icon: string, folders: readonly Folder[]];
type Folder = readonly [name: string, pages: readonly string[], subfolders?: readonly Folder[]];

const SHELVES: readonly Shelf[] = [
    [
        "Sales",
        "trending-up-outline",
        [
            ["Enablement", ["Discovery calls", "Demo script"]],
            ["Forecast", ["Weekly commit", "Pipeline hygiene"]],
            ["Process", ["Deal desk", "Pricing approvals", "Handoff to success"]],
        ],
    ],
    [
        "Marketing",
        "megaphone-outline",
        [
            ["Operations", ["Campaign briefs", "Lead routing"]],
            ["Programs", ["Webinars", "Customer stories"]],
            ["Strategy", ["Positioning", "Messaging", "Launch tiers"]],
        ],
    ],
    [
        "Engineering",
        "code-slash-outline",
        [
            ["Architecture", ["Service map", "Data ownership"]],
            ["Delivery", ["Code review", "Code style"]],
            ["Reliability", ["Deploys", "On-call", "Incident comms"]],
            ["Security", ["Secrets"]],
        ],
    ],
    [
        "Customer Success and Support",
        "headset-outline",
        [
            [
                "Customer Success",
                [],
                [
                    ["Adoption", ["Health scores", "Usage reviews"]],
                    ["Onboarding", ["Kickoff call", "First 30 days"]],
                    ["Renewals", ["Renewal playbook", "Churn risk"]],
                    ["Support", ["Escalations"]],
                ],
            ],
        ],
    ],
    [
        "Operations",
        "settings-outline",
        [
            ["Business Operations", ["Planning cadence", "Vendor reviews"]],
            ["Knowledge Management", ["Where things live", "Writing guide"]],
            ["Revops", ["CRM fields", "Territories", "Comp plans"]],
            ["Risk Management", ["Incident reviews"]],
        ],
    ],
    [
        "Finance",
        "wallet-outline",
        [
            ["Controls", ["Spend approvals", "Expense policy"]],
            ["Planning", ["Budget cycle", "Headcount plan"]],
            ["Reporting", ["Month-end close"]],
            ["Revenue Recognition", ["Contracts", "Usage billing"]],
        ],
    ],
    [
        "People and HR",
        "people-outline",
        [
            ["Compensation", ["Pay bands"]],
            ["Development", ["Career ladders", "Feedback"]],
            ["Talent", ["Interview loops", "Offers"]],
            ["Workplace", ["Remote work", "Travel"]],
        ],
    ],
    [
        "Product and Design",
        "color-palette-outline",
        [
            ["Analytics", ["Event naming"]],
            ["Delivery", ["Specs", "Release notes", "Betas"]],
            ["Discovery", ["Interviews", "Research repository"]],
            ["Strategy", ["Roadmap", "Principles"]],
        ],
    ],
    [
        "General",
        "grid-outline",
        [
            ["Communication", ["Meetings", "Async updates"]],
            ["Company", ["Mission", "Values", "Glossary"]],
            ["Governance", ["Decision records", "Policies"]],
        ],
    ],
];

const slug = (value: string): string => value.toLowerCase().replaceAll(/[^a-z0-9]+/gu, "-");

const PRIVATE = "hf_private";
const SECURITY_POLICY = "hb_security-policy";
const PRIVATE_NOTES = "hf_private-notes";

/** The fixture's folders and pages, with Deploys, Code style and Release notes in their places. */
const LIBRARY = ((): {
    folders: HappyAgentHandbookFolderView[];
    items: HappyAgentHandbookListRow[];
} => {
    const folders: HappyAgentHandbookFolderView[] = [];
    const items: HappyAgentHandbookListRow[] = [];
    const file = (folder: Folder, parentId: string, path: string): void => {
        const id = `hf_${slug(path)}`;
        folders.push({ id, parentId, name: folder[0], icon: null });
        for (const title of folder[1]) {
            const special = SPECIAL[title];
            items.push({
                id: special?.id ?? `hb_${slug(`${path}-${title}`)}`,
                title,
                description: special?.description ?? "",
                folderId: id,
                alwaysInContext: special?.alwaysInContext ?? false,
                ...(special?.security === true ? { security: true } : {}),
                pending: special?.pending ?? false,
                revision: special?.revision === undefined ? 1 : special.revision,
                pendingPeople: special?.pendingPeople ?? [],
            });
        }
        for (const child of folder[2] ?? []) file(child, id, `${path}-${child[0]}`);
    };
    for (const [name, icon, children] of SHELVES) {
        const id = `hf_${slug(name)}`;
        folders.push({ id, parentId: null, name, icon });
        for (const child of children) file(child, id, `${name}-${child[0]}`);
    }
    // The reader's private folder: only they and their agents see it.
    folders.push(
        { id: PRIVATE, parentId: null, name: "Private", icon: "lock", private: true },
        { id: PRIVATE_NOTES, parentId: PRIVATE, name: "Notes", icon: null, private: true },
    );
    items.push(
        {
            id: "hb_private_checklist",
            title: "My review checklist",
            description: "What I check before I approve a pull request",
            folderId: PRIVATE_NOTES,
            alwaysInContext: false,
            pending: true,
            revision: 2,
            pendingPeople: [STEVE, JOY_STEVE],
            private: true,
        },
        {
            id: "hb_private_priorities",
            title: "Weekly priorities",
            description: "",
            folderId: PRIVATE_NOTES,
            alwaysInContext: false,
            pending: false,
            revision: 3,
            pendingPeople: [],
            private: true,
        },
        {
            id: "hb_private_prefs",
            title: "How I like to work",
            description: "Short answers, links over pastes, no meetings before ten",
            folderId: PRIVATE,
            alwaysInContext: true,
            pending: false,
            revision: 1,
            pendingPeople: [],
            private: true,
        },
    );
    items.push(
        {
            id: "hb_instructions",
            title: "Instructions",
            description: "What every agent on the team was told before the handbook",
            folderId: null,
            alwaysInContext: true,
            pending: false,
            revision: 1,
            pendingPeople: [],
        },
        {
            id: SECURITY_POLICY,
            title: "Security policy",
            description: "What the Auto reviewer allows, from the team's old SECURITY.md",
            folderId: null,
            alwaysInContext: false,
            security: true,
            pending: true,
            revision: 1,
            pendingPeople: [KIRILL],
        },
    );
    return { folders, items };
})();

const RELIABILITY = "hf_engineering-reliability";
const TREE = handbookTreeOf(LIBRARY.folders, LIBRARY.items);

const PAGE: HappyAgentHandbookPageProps = {
    status: "ready",
    folders: LIBRARY.folders,
    items: LIBRARY.items,
    selectedId: "hb_deploys",
    canEdit: true,
    canApply: true,
    search: "",
    defaultExpandedIds: ["hf_customer-success-and-support-customer-success"],
    onSearchChange: noop,
    onItemSelect: noop,
    onHome: noop,
    onItemCreate: noop,
    onFolderCreate: noop,
    onFolderEdit: noop,
    onFolderMove: noop,
    onFolderDelete: noop,
    onApplyAll: noop,
};

/** The home, with its search typed into for real. */
function Home(props: Partial<HappyAgentHandbookPageProps>) {
    const [search, setSearch] = useState(props.search ?? "");
    const [agentDrafts, setAgentDrafts] = useState(props.agentDraftsOnly ?? false);
    return (
        <HappyAgentHandbookPage
            {...PAGE}
            selectedId={undefined}
            {...props}
            agentDraftsOnly={agentDrafts}
            onAgentDraftsOnlyChange={setAgentDrafts}
            onSearchChange={setSearch}
            search={search}
        />
    );
}

function editorFor(
    window: DocumentWindow,
    change: Partial<HappyAgentHandbookEditorProps> = {},
): HappyAgentHandbookEditorProps {
    return {
        itemId: "hb_deploys",
        title: "Deploys",
        description: "How and when we ship each service",
        alwaysInContext: false,
        revision: 5,
        pending: true,
        pendingPeople: [KIRILL, STEVE, JOY],
        editedLabel: "edited 2 min ago",
        canEdit: true,
        canApply: true,
        security: { value: false, onChange: noop },
        content: { kind: "live", ...window },
        historyOpen: false,
        onTitleChange: noop,
        onDescriptionChange: noop,
        onAlwaysInContextChange: noop,
        onHistoryToggle: noop,
        onApply: noop,
        onDiscard: noop,
        onRemove: noop,
        onMove: noop,
        onHandbookOpen: noop,
        breadcrumb: ["Engineering", "Reliability"],
        ...change,
    };
}

const HISTORY_ROWS: readonly HappyAgentHandbookHistoryRow[] = [
    {
        kind: "session",
        key: "s:49-49",
        author: JOY,
        forPerson: KIRILL,
        when: "Today 18:52",
        changes: 1,
    },
    {
        kind: "session",
        key: "s:46-48",
        author: KIRILL,
        when: "Today 18:41–18:44",
        changes: 3,
    },
    {
        kind: "session",
        key: "s:42-45",
        author: STEVE,
        when: "Today 18:20–18:35",
        changes: 4,
    },
    {
        kind: "revision",
        key: "r:5",
        revision: 5,
        appliedBy: STEVE,
        when: "Nov 26, 17:02",
        note: "Fridays are off limits",
        contributors: [STEVE, ANA],
        current: true,
    },
    {
        kind: "session",
        key: "s:30-41",
        author: ANA,
        when: "Nov 26, 16:10–16:48",
        changes: 12,
    },
    {
        kind: "revision",
        key: "r:4",
        revision: 4,
        appliedBy: STEVE,
        when: "Nov 20, 11:30",
        contributors: [STEVE],
        current: false,
    },
];

const HISTORY: HappyAgentHandbookHistoryPanelProps = {
    status: "ready",
    rows: HISTORY_ROWS,
    expanded: new Map([
        ["s:42-45", { kind: "ready", before: APPLIED_DEPLOYS, after: DRAFT_DEPLOYS } as const],
    ]),
    more: true,
    loadingMore: false,
    canEdit: true,
    onToggle: noop,
    onRestore: noop,
    onMore: noop,
    onClose: noop,
};

const REVIEW_DEPLOYS: HappyAgentHandbookReviewEntry = {
    id: "hb_deploys",
    title: "Deploys",
    revision: 5,
    contributors: [KIRILL, STEVE, JOY],
    metadata: {
        kind: "ready",
        changes: [
            {
                label: "Description",
                from: "How we ship",
                to: "How and when we ship each service",
            },
        ],
    },
    comparison: { kind: "ready", before: APPLIED_DEPLOYS, after: DRAFT_DEPLOYS },
    editing: [],
    changedSinceOpened: false,
};

const REVIEW_RELEASE: HappyAgentHandbookReviewEntry = {
    id: "hb_release",
    title: "Release notes",
    revision: null,
    contributors: [ANA],
    metadata: { kind: "ready", changes: [] },
    comparison: {
        kind: "ready",
        before: "",
        after: "Every release says what changed for people, not for the code.\n",
    },
    editing: [],
    changedSinceOpened: false,
};

/** Secrets, its draft just made a security document, as an owner reviews it. */
const REVIEW_SECRETS: HappyAgentHandbookReviewEntry = {
    id: "hb_secrets",
    title: "Secrets",
    revision: 1,
    security: true,
    contributors: [STEVE],
    metadata: {
        kind: "ready",
        changes: [{ label: "Security document", from: "Off", to: "On" }],
    },
    comparison: {
        kind: "ready",
        before: "Credentials live in the vault.\n",
        after: "Credentials live in the vault.\n\nNo agent reads `secrets/` without asking first.\n",
    },
    editing: [],
    changedSinceOpened: false,
};

const REVIEW = {
    entries: [REVIEW_DEPLOYS, REVIEW_RELEASE],
    note: "Staging first",
    applying: false,
    onNoteChange: noop,
    onApply: noop,
    onClose: noop,
};

function SeveralEditors() {
    const [steve, kirill] = useDocumentPair(DRAFT_DEPLOYS, [STEVE_WRITING, KIRILL_WRITING]);
    return (
        <>
            <FullScreenSpecimen
                detail="Steve and Kirill write in the same draft at once, each with their own caret; every change merges as it arrives and is saved as it is typed. The page says it is unapplied, with whose edits, under where it is filed."
                label="Several editors, Steve's window"
                number="02"
                screen="02-several-editors-steve-1280x792"
                window={WINDOW}
            >
                <HappyAgentHandbookPage {...PAGE} editor={editorFor(steve)} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The same draft in Kirill's window, a moment later: his change is still on its way."
                label="Several editors, Kirill's window"
                number="02b"
                screen="02b-several-editors-kirill-1280x792"
                window={WINDOW}
            >
                <HappyAgentHandbookPage
                    {...PAGE}
                    editor={editorFor({ ...kirill, sync: "saving" })}
                />
            </FullScreenSpecimen>
        </>
    );
}

function Pending() {
    const window = useDocumentAlone(DRAFT_DEPLOYS, STEVE_WRITING);
    return (
        <>
            <FullScreenSpecimen
                detail="An item with unapplied edits and its history open: Kirill's and Steve's sessions since revision 5, the revision agents follow, and the edits it published. Steve's session is open to its exact change, with Restore to draft."
                label="Pending, with history"
                number="03"
                screen="03-pending-history-1280x792"
                window={WINDOW}
            >
                <HappyAgentHandbookPage
                    {...PAGE}
                    editor={editorFor(window, { historyOpen: true })}
                    history={HISTORY}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The same at Happy's smallest window."
                label="Pending, smallest window"
                number="03b"
                screen="03b-pending-760x670"
                window={MINIMUM}
            >
                <HappyAgentHandbookPage {...PAGE} editor={editorFor(window)} />
            </FullScreenSpecimen>
        </>
    );
}

function ReadOnly() {
    const window = useDocumentAlone(DRAFT_DEPLOYS, STEVE_WRITING);
    return (
        <FullScreenSpecimen
            detail="A member without handbook.edit or handbook.apply reads everything, the drafts included, but nothing is editable and there is no New page, New folder, Move, Apply, Apply all or Remove."
            label="Read only"
            number="06"
            screen="06-read-only-1280x792"
            window={WINDOW}
        >
            <HappyAgentHandbookPage
                {...PAGE}
                canApply={false}
                canEdit={false}
                editor={editorFor(window, { canEdit: false, canApply: false })}
            />
        </FullScreenSpecimen>
    );
}

function ApplyWhileEditing() {
    return (
        <FullScreenSpecimen
            detail="Steve opened the review while Kirill keeps typing. The sheet holds what Steve reviewed (baseSeq) and says that Kirill's later changes stay unapplied."
            label="Apply while someone is editing"
            number="05"
            screen="05-apply-conflict-1280x792"
            window={WINDOW}
        >
            <HappyAgentHandbookReviewSheet
                {...REVIEW}
                entries={[{ ...REVIEW_DEPLOYS, editing: [KIRILL], changedSinceOpened: true }]}
                note=""
            />
        </FullScreenSpecimen>
    );
}

function SettingsLink() {
    const [opened, setOpened] = useState(0);
    return (
        <HappyAgentInstructionsSettings
            documents={[
                {
                    kind: "link",
                    id: "agents",
                    label: "AGENTS.md",
                    description:
                        "Given to every agent on this team, on top of the project's own AGENTS.md.",
                    title: "Instructions are now the Handbook",
                    message:
                        opened === 0
                            ? "The team's instructions are items in its handbook, written together and applied when they're ready."
                            : `Opened the Handbook ${String(opened)} time${opened === 1 ? "" : "s"}.`,
                    action: "Open Handbook",
                    onOpen: () => setOpened(opened + 1),
                },
                {
                    kind: "link",
                    id: "security",
                    label: "SECURITY.md",
                    description:
                        "Applied when this server's agents are reviewed for whether an action is allowed.",
                    title: "Security rules live in the Handbook",
                    message:
                        "The Auto reviewer follows every handbook page marked “Security document”. Owners mark them and apply them there.",
                    action: "Open Handbook",
                    onOpen: () => setOpened(opened + 1),
                },
            ]}
        />
    );
}

/** A page Joy made for Kirill, never applied, with Joy's session in its history. */
function AgentPage() {
    const window = useDocumentAlone(
        "## During an incident\n\nPost updates in #incidents every 30 minutes, even when nothing changed.\n",
        STEVE_WRITING,
    );
    return (
        <FullScreenSpecimen
            detail="A page Joy made for Kirill: it says so beside its state, its unapplied edits are Kirill's and Joy's, and its history keeps Joy's session apart from Kirill's typing, as “Joy edited for Kirill”."
            label="Made by an agent"
            number="15"
            screen="15-agent-page-1280x792"
            window={WINDOW}
        >
            <HappyAgentHandbookPage
                {...PAGE}
                editor={editorFor(window, {
                    itemId: "hb_incident",
                    title: "Incident comms",
                    description: "Who says what, where, while an incident is open",
                    revision: null,
                    pendingPeople: [KIRILL, JOY],
                    creator: JOY,
                    creatorFor: KIRILL,
                    historyOpen: true,
                    editedLabel: "edited just now",
                })}
                history={{
                    ...HISTORY,
                    rows: [
                        {
                            kind: "session",
                            key: "s:3-3",
                            author: KIRILL,
                            when: "Today 19:04",
                            changes: 1,
                        },
                        {
                            kind: "session",
                            key: "s:1-2",
                            author: JOY,
                            forPerson: KIRILL,
                            when: "Today 18:58–19:01",
                            changes: 2,
                        },
                    ],
                    expanded: new Map([
                        [
                            "s:1-2",
                            {
                                kind: "ready",
                                before: "",
                                after: "## During an incident\n\nPost updates in #incidents every 30 minutes.\n",
                            } as const,
                        ],
                    ]),
                    more: false,
                }}
            />
        </FullScreenSpecimen>
    );
}

const CHECKLIST = `## Before I approve

- The description says why, not only what.
- Every new endpoint has a test that calls it.
- Nothing logs a token, even at debug level.
`;

/** Steve's private checklist, as Steve or as a member who can't edit the team's handbook. */
function PrivatePage(props: { readonly plain?: boolean }) {
    const window = useDocumentAlone(CHECKLIST, STEVE_WRITING);
    const plain = props.plain === true;
    return (
        <FullScreenSpecimen
            detail={
                plain
                    ? "A plain member, without handbook.edit or handbook.apply, in their own private folder: everything works here, edit, Move, Apply and Remove, while the team's pages still read only and the header offers no New page, New folder or Apply all."
                    : "A private page: the lock leads its breadcrumb and “Private” heads its state. Its history keeps Steve's typing apart from what his own Joy wrote for him; only Steve applies it, with Apply private."
            }
            label={plain ? "Private, as a plain member" : "Private page"}
            number={plain ? "17" : "16"}
            screen={plain ? "17-private-plain-member-1280x792" : "16-private-page-1280x792"}
            window={WINDOW}
        >
            <HappyAgentHandbookPage
                {...PAGE}
                {...(plain ? { canEdit: false, canApply: false } : {})}
                selectedId="hb_private_checklist"
                editor={editorFor(window, {
                    itemId: "hb_private_checklist",
                    title: "My review checklist",
                    description: "What I check before I approve a pull request",
                    revision: 2,
                    pendingPeople: [STEVE, JOY_STEVE],
                    private: true,
                    security: { value: false, locked: "private", onChange: noop },
                    breadcrumb: ["Private", "Notes"],
                    historyOpen: !plain,
                    editedLabel: "edited 4 min ago",
                })}
                {...(plain
                    ? {}
                    : {
                          history: {
                              ...HISTORY,
                              rows: [
                                  {
                                      kind: "session",
                                      key: "s:9-9",
                                      author: JOY_STEVE,
                                      forPerson: YOU,
                                      when: "Today 18:56",
                                      changes: 1,
                                  },
                                  {
                                      kind: "session",
                                      key: "s:6-8",
                                      author: STEVE,
                                      when: "Today 18:31–18:40",
                                      changes: 3,
                                  },
                                  {
                                      kind: "revision",
                                      key: "r:2",
                                      revision: 2,
                                      appliedBy: STEVE,
                                      when: "Nov 24, 09:12",
                                      contributors: [STEVE],
                                      current: true,
                                  },
                              ],
                              expanded: new Map([
                                  [
                                      "s:9-9",
                                      {
                                          kind: "ready",
                                          before: CHECKLIST.replace(
                                              "\n- Nothing logs a token, even at debug level.",
                                              "",
                                          ),
                                          after: CHECKLIST,
                                      } as const,
                                  ],
                              ]),
                              more: false,
                          },
                      })}
            />
        </FullScreenSpecimen>
    );
}

const SECURITY_POLICY_TEXT = `## Production

- Never run a command that writes to a production database.
- Reading production logs is allowed; copying them out of the cluster is not.

## Secrets

Ask before reading any file under \`secrets/\`.
`;

/** The team's old SECURITY.md, converted into a security page, as an owner and as an editor. */
function SecurityPage() {
    const window = useDocumentAlone(SECURITY_POLICY_TEXT, STEVE_WRITING);
    const page = {
        itemId: SECURITY_POLICY,
        title: "Security policy",
        description: "What the Auto reviewer allows, from the team's old SECURITY.md",
        revision: 1,
        pendingPeople: [KIRILL],
        breadcrumb: [],
        editedLabel: "edited 6 min ago",
    } as const;
    return (
        <>
            <FullScreenSpecimen
                detail="An owner's security document: “Security document” is on, so the Auto reviewer follows the page once it is applied. Kirill's edits wait for an owner's Apply; its history shows revision 2 turning the flag on, beside the badge."
                label="Security document"
                number="19"
                screen="19-security-document-1280x792"
                window={WINDOW}
            >
                <HappyAgentHandbookPage
                    {...PAGE}
                    selectedId={SECURITY_POLICY}
                    editor={editorFor(window, {
                        ...page,
                        security: { value: true, onChange: noop },
                        historyOpen: true,
                    })}
                    history={{
                        ...HISTORY,
                        rows: [
                            {
                                kind: "session",
                                key: "s:2-2",
                                author: KIRILL,
                                when: "Today 18:47",
                                changes: 1,
                            },
                            {
                                kind: "revision",
                                key: "r:2",
                                revision: 2,
                                appliedBy: STEVE,
                                when: "Nov 27, 10:15",
                                contributors: [],
                                current: true,
                                security: true,
                                metadata: [{ label: "Security document", from: "Off", to: "On" }],
                            },
                            {
                                kind: "revision",
                                key: "r:1",
                                revision: 1,
                                appliedBy: STEVE,
                                when: "Nov 26, 09:00",
                                note: "Converted from SECURITY.md",
                                contributors: [STEVE],
                                current: false,
                            },
                            {
                                kind: "session",
                                key: "s:1-1",
                                author: STEVE,
                                when: "Nov 26, 09:00",
                                changes: 1,
                            },
                        ],
                        expanded: new Map(),
                        more: false,
                    }}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The same page for an admin with handbook.edit and handbook.apply but not policy.edit: the draft is theirs to write, the flag is an owner's, and Apply stays off while the page says an owner applies it. Apply all leaves it out."
                label="Security document, not an owner"
                number="19b"
                screen="19b-security-document-editor-1280x792"
                window={WINDOW}
            >
                <HappyAgentHandbookPage
                    {...PAGE}
                    selectedId={SECURITY_POLICY}
                    items={LIBRARY.items.map((item) =>
                        item.security === true ? { ...item, ownerApplies: true } : item,
                    )}
                    editor={editorFor(window, {
                        ...page,
                        security: { value: true, locked: "owner", onChange: noop },
                        ownerApplies: true,
                    })}
                />
            </FullScreenSpecimen>
        </>
    );
}

function HomeSpecimens() {
    return (
        <>
            <FullScreenSpecimen
                detail="The reader's Private folder leads, with its lock and who reads it, then nine categories as tiles, three across: each with its icon, name and page count, then a small tree of its folders with their counts. Customer Success is open in place to its own folders; Instructions, filed nowhere, closes the grid in an unnamed tile. Hover a folder for its menu."
                label="Home"
                number="09"
                screen="09-home-1280x792"
                window={WINDOW}
            >
                <Home />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The home at Happy's smallest window: the grid drops to the columns that fit."
                label="Home, smallest window"
                number="09b"
                screen="09b-home-760x670"
                window={MINIMUM}
            >
                <Home />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Searching filters pages by title, description and folder path, here “onboard”: Onboarding's pages, found by their folder, each with its path and description."
                label="Search"
                number="10"
                screen="10-search-1280x792"
                window={WINDOW}
            >
                <Home search="onboard" />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Move to… for a page: every folder as a tree under the categories' icons, with where it is now marked. Moving files it at once; nothing is applied and agents are not told."
                label="Move to…"
                number="11"
                screen="11-move-1280x792"
                window={WINDOW}
            >
                <HappyAgentHandbookMovePicker
                    current={RELIABILITY}
                    onClose={noop}
                    onMove={noop}
                    target={{ kind: "item", id: "hb_deploys", title: "Deploys" }}
                    tree={TREE}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Moving the Engineering category: it cannot go inside itself, and its two levels rule out folders already three deep, such as Customer Success's. It is on its way into General."
                label="Move a folder"
                number="11b"
                screen="11b-move-folder-1280x792"
                window={WINDOW}
            >
                <HappyAgentHandbookMovePicker
                    current={null}
                    moving="hf_general"
                    onClose={noop}
                    onMove={noop}
                    target={{ kind: "folder", id: "hf_engineering", title: "Engineering" }}
                    tree={TREE}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A new category names itself and picks its icon from the house set."
                label="New category"
                number="12"
                screen="12-new-category-1280x792"
                window={WINDOW}
            >
                <HappyAgentHandbookFolderDialog
                    icon="shield-checkmark-outline"
                    mode="create"
                    name="Legal"
                    onClose={noop}
                    onIconChange={noop}
                    onNameChange={noop}
                    onSubmit={noop}
                    saving={false}
                    topLevel
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Agent drafts lists every page an agent has unapplied edits in, so a reviewer finds what agents proposed: Joy's for Kirill beside people's, and a bot's working for nobody. Each shows whose edits wait."
                label="Agent drafts"
                number="14"
                screen="14-agent-drafts-1280x792"
                window={WINDOW}
            >
                <Home agentDraftsOnly />
            </FullScreenSpecimen>
            <AgentPage />
            <PrivatePage />
            <PrivatePage plain />
            <FullScreenSpecimen
                detail="Search covers the team's pages and the reader's private ones together; a private result wears the lock."
                label="Search, private and team"
                number="10b"
                screen="10b-search-private-1280x792"
                window={WINDOW}
            >
                <Home search="review" />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Move to… for a private page: its own private folders are offered, and every team folder, and the top level, are marked “Private pages stay private”."
                label="Move a private page"
                number="18"
                screen="18-move-private-1280x792"
                window={WINDOW}
            >
                <HappyAgentHandbookMovePicker
                    current={PRIVATE_NOTES}
                    onClose={noop}
                    onMove={noop}
                    target={{
                        kind: "item",
                        id: "hb_private_checklist",
                        title: "My review checklist",
                        private: true,
                    }}
                    tree={TREE}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A refused write says why on the page until it is dismissed: here, deleting a folder that still holds pages."
                label="Refused"
                number="13"
                screen="13-refused-1280x792"
                window={WINDOW}
            >
                <Home
                    failure="Only an empty folder can be deleted. Move its pages and folders out first; removed pages still count."
                    onFailureDismiss={noop}
                />
            </FullScreenSpecimen>
        </>
    );
}

export function HappyAgentHandbookBlueprintPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="The team's handbook: pages filed in folders by team, written together, applied when they're ready, with a review that holds what was read and a history of every change."
            title="Handbook"
            width={WINDOW.width + 64}
        >
            <FullScreenSpecimen
                detail="A team with nothing written yet. Someone who may edit is offered a first page or a first category."
                label="Empty"
                number="01"
                screen="01-empty-1280x792"
                window={WINDOW}
            >
                <Home folders={[]} items={[]} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Where the handbook lives: a category of Settings, under Server, drawn across the whole body. Its links still open it here."
                label="In Settings"
                number="01b"
                screen="01b-settings-1280x792"
                window={WINDOW}
            >
                <HappyAgentSettingsShell
                    activeCategoryId="handbook"
                    body="fill"
                    categories={[
                        { icon: "settings", id: "general", label: "General", tone: "gray" },
                        { icon: "users", id: "account", label: "Account", tone: "blue" },
                        {
                            group: "Server",
                            icon: "users",
                            id: "members",
                            label: "Members",
                            tone: "orange",
                        },
                        {
                            group: "Server",
                            icon: "users",
                            id: "teams",
                            label: "Teams",
                            tone: "green",
                        },
                        {
                            group: "Server",
                            icon: "book",
                            id: "handbook",
                            label: "Handbook",
                            tone: "orange",
                        },
                        {
                            group: "Agents",
                            icon: "doc",
                            id: "instructions",
                            label: "Instructions",
                            tone: "purple",
                        },
                        {
                            group: "Agents",
                            icon: "spark",
                            id: "memory",
                            label: "Memory",
                            tone: "teal",
                        },
                    ]}
                    description="The team's shared pages and its agents' instructions"
                    onCategorySelect={noop}
                    onClose={noop}
                    title="Handbook"
                >
                    <Home />
                </HappyAgentSettingsShell>
            </FullScreenSpecimen>
            <HomeSpecimens />
            <SeveralEditors />
            <Pending />
            <FullScreenSpecimen
                detail="Apply all: one review of every unapplied item, each the change from what agents follow now to the draft as the sheet opened, with the metadata that changes and whose edits it publishes. A new item is all added."
                label="Apply review"
                number="04"
                screen="04-apply-review-1280x792"
                window={WINDOW}
            >
                <HappyAgentHandbookReviewSheet {...REVIEW} />
            </FullScreenSpecimen>
            <ApplyWhileEditing />
            <FullScreenSpecimen
                detail="Someone applied newer edits while the sheet was open, so the server refused this apply; nothing was published."
                label="Apply refused"
                number="05b"
                screen="05b-apply-stale-1280x792"
                window={WINDOW}
            >
                <HappyAgentHandbookReviewSheet
                    {...REVIEW}
                    entries={[REVIEW_DEPLOYS]}
                    error="Someone applied newer edits to “Deploys” since you opened this. Close it and review again."
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="An owner applies a page that becomes a security document: its badge, and “Security document Off → On” among the metadata it publishes, beside an ordinary page."
                label="Apply review, security document"
                number="04b"
                screen="04b-apply-review-security-1280x792"
                window={WINDOW}
            >
                <HappyAgentHandbookReviewSheet
                    {...REVIEW}
                    entries={[REVIEW_SECRETS, REVIEW_RELEASE]}
                    note=""
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Apply all for an admin without policy.edit: a page whose draft or applied revision is a security document is an owner's to apply, so Secrets, flagged only in its draft, and Security policy are both left out, and the sheet says so."
                label="Apply all, not an owner"
                number="04c"
                screen="04c-apply-all-not-owner-1280x792"
                window={WINDOW}
            >
                <HappyAgentHandbookReviewSheet
                    {...REVIEW}
                    entries={[REVIEW_RELEASE]}
                    note=""
                    withheld={["Secrets", "Security policy"]}
                />
            </FullScreenSpecimen>
            <SecurityPage />
            <ReadOnly />
            <Specimen
                detail="On a server with a handbook, Settings › Instructions sends the team's instructions there, and on one with security pages its security policy too: SECURITY.md says the Auto reviewer follows the pages marked “Security document”."
                label="Settings › Instructions"
                number="07"
            >
                <div style={{ width: 720 }}>
                    <SettingsLink />
                </div>
            </Specimen>
            <Specimen
                detail="The review sheet by itself, while it applies."
                label="Review, applying"
                number="08"
            >
                <HappyAgentHandbookReviewSheet {...REVIEW} applying />
            </Specimen>
        </ComponentPage>
    );
}
