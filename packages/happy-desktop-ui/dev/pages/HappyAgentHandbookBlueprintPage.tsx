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
import { HappyAgentHandbookHeader } from "../../src/pages/handbook/HappyAgentHandbookHeader";
import { ComponentPage, FullScreenSpecimen } from "../kit";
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
/** Steve, as the app names the reader. */
const YOU: HappyAgentHandbookPerson = { ...STEVE, name: "You" };

/** Steve's own Joy, who writes in his private handbook for him. */
const JOY_STEVE: HappyAgentHandbookPerson = {
    ...JOY,
    id: "a_joy_steve",
    placeholderSeed: "a_joy_steve",
};

export const STEVE_WRITING: DocumentEditorUser = { name: "Steve", tone: "ocean" };
const KIRILL_WRITING: DocumentEditorUser = { name: "Kirill", tone: "ember" };

const EARLIER_DEPLOYS = `# Deploys

Deploy straight to production after CI passes.

- Desktop previews ship from \`main\` through the release workflow.
- Never deploy on a Friday afternoon.
`;

export const DEPLOYS = `# Deploys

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
        }
    >
> = {
    Deploys: {
        id: "hb_deploys",
        description: "How and when we ship each service",
    },
    "Incident comms": {
        id: "hb_incident",
        description: "Who says what, where, while an incident is open",
    },
    "Renewal playbook": {
        id: "hb_renewal",
        description: "Ninety days out: health check, champion, then the quote",
    },
    "Code style": { id: "hb_style", alwaysInContext: true },
    Secrets: {
        id: "hb_secrets",
        description: "Where credentials live, and what an agent may never read",
        security: true,
    },
    "On-call": { id: "hb_oncall" },
    "Release notes": {
        id: "hb_release",
        description: "What changed, for people rather than for the code",
    },
    "Kickoff call": {
        id: "hb_kickoff",
        description: "The first meeting with a new customer: agenda and owners",
    },
    "First 30 days": {
        id: "hb_first-30",
        description: "Milestones a new customer should reach in their first month of onboarding",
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
            private: true,
        },
        {
            id: "hb_private_priorities",
            title: "Weekly priorities",
            description: "",
            folderId: PRIVATE_NOTES,
            alwaysInContext: false,
            private: true,
        },
        {
            id: "hb_private_prefs",
            title: "How I like to work",
            description: "Short answers, links over pastes, no meetings before ten",
            folderId: PRIVATE,
            alwaysInContext: true,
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
        },
        {
            id: SECURITY_POLICY,
            title: "Security policy",
            description: "What the Auto reviewer allows, from the team's old SECURITY.md",
            folderId: null,
            alwaysInContext: false,
            security: true,
        },
    );
    return { folders, items };
})();

const RELIABILITY = "hf_engineering-reliability";
const TREE = handbookTreeOf(LIBRARY.folders, LIBRARY.items);

export const PAGE: HappyAgentHandbookPageProps = {
    status: "ready",
    folders: LIBRARY.folders,
    items: LIBRARY.items,
    selectedId: "hb_deploys",
    canEdit: true,
    canOrganize: true,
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
};

/** The home, with its search typed into for real. */
function Home(props: Partial<HappyAgentHandbookPageProps>) {
    const [search, setSearch] = useState(props.search ?? "");
    return (
        <HappyAgentHandbookPage
            {...PAGE}
            selectedId={undefined}
            {...props}
            onSearchChange={setSearch}
            search={search}
        />
    );
}

/** An open page under the header the window gives it: where it is filed, and its own controls. */
function OpenPage(
    props: HappyAgentHandbookPageProps & { readonly editor: HappyAgentHandbookEditorProps },
) {
    const editor = props.editor;
    return (
        <HappyAgentHandbookPage
            {...props}
            header={
                <HappyAgentHandbookHeader
                    canEdit={props.canEdit}
                    canOrganize={props.canOrganize}
                    editor={editor}
                    onFolderCreate={noop}
                    onHome={noop}
                    onItemCreate={noop}
                    page={{
                        title: editor.title,
                        path: (editor.breadcrumb ?? []).map((label, index) => ({
                            label,
                            ...(editor.private === true && index === 0
                                ? { icon: "lock" as const }
                                : {}),
                        })),
                    }}
                />
            }
        />
    );
}

export function editorFor(
    window: DocumentWindow,
    change: Partial<HappyAgentHandbookEditorProps> = {},
): HappyAgentHandbookEditorProps {
    return {
        itemId: "hb_deploys",
        title: "Deploys",
        description: "How and when we ship each service",
        alwaysInContext: false,
        editedLabel: "Edited 2 min ago",
        canEdit: true,
        canRemove: true,
        security: { value: false, onChange: noop },
        content: { kind: "live", ...window },
        historyOpen: false,
        onDescriptionChange: noop,
        onAlwaysInContextChange: noop,
        onHistoryToggle: noop,
        onRemove: noop,
        onMove: noop,
        onHandbookOpen: noop,
        breadcrumb: ["Engineering", "Reliability"],
        ...change,
    };
}

const HISTORY_ROWS: readonly HappyAgentHandbookHistoryRow[] = [
    {
        kind: "revision",
        key: "r:6",
        revision: 6,
        appliedBy: KIRILL,
        when: "Today 18:52",
        contributors: [KIRILL, STEVE, JOY],
        current: true,
    },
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
        current: false,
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

export const HISTORY: HappyAgentHandbookHistoryPanelProps = {
    status: "ready",
    rows: HISTORY_ROWS,
    expanded: new Map([
        ["s:42-45", { kind: "ready", before: EARLIER_DEPLOYS, after: DEPLOYS } as const],
    ]),
    more: true,
    loadingMore: false,
    canEdit: true,
    onToggle: noop,
    onRestore: noop,
    onMore: noop,
    onClose: noop,
};

function SeveralEditors() {
    const [steve, kirill] = useDocumentPair(DEPLOYS, [STEVE_WRITING, KIRILL_WRITING]);
    return (
        <>
            <FullScreenSpecimen
                detail="Steve and Kirill write in the same page at once, each with their own caret; every change merges as it arrives, is saved as it is typed and takes effect on its own. There is nothing to apply, so the header says only when it last changed."
                label="Several editors, Steve's window"
                number="02"
                screen="02-several-editors-steve-1280x792"
                window={WINDOW}
            >
                <OpenPage {...PAGE} editor={editorFor(steve)} />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The same page in Kirill's window, a moment later: his change is still on its way, and saving says nothing."
                label="Several editors, Kirill's window"
                number="02b"
                screen="02b-several-editors-kirill-1280x792"
                window={WINDOW}
            >
                <OpenPage {...PAGE} editor={editorFor({ ...kirill, sync: "saving" })} />
            </FullScreenSpecimen>
        </>
    );
}

function WithHistory() {
    const window = useDocumentAlone(DEPLOYS, STEVE_WRITING);
    return (
        <>
            <FullScreenSpecimen
                detail="A page with its history open: revision 6, which agents follow, the sessions it published, and the revisions before it. Steve's session is open to its exact change, with Restore."
                label="A page, with history"
                number="03"
                screen="03-page-history-1280x792"
                window={WINDOW}
            >
                <OpenPage
                    {...PAGE}
                    editor={editorFor(window, { historyOpen: true })}
                    history={HISTORY}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The same at Happy's smallest window."
                label="A page, smallest window"
                number="03b"
                screen="03b-page-760x670"
                window={MINIMUM}
            >
                <OpenPage {...PAGE} editor={editorFor(window)} />
            </FullScreenSpecimen>
        </>
    );
}

function ReadOnly() {
    const window = useDocumentAlone(DEPLOYS, STEVE_WRITING);
    return (
        <FullScreenSpecimen
            detail="A member who may not edit the handbook reads everything, but nothing is editable and there is no New page, New folder, Move to… or Delete."
            label="Read only"
            number="06"
            screen="06-read-only-1280x792"
            window={WINDOW}
        >
            <OpenPage
                {...PAGE}
                canEdit={false}
                canOrganize={false}
                editor={editorFor(window, {
                    canEdit: false,
                    canRemove: false,
                    onMove: undefined,
                    security: { value: false, locked: "owner", onChange: noop },
                })}
            />
        </FullScreenSpecimen>
    );
}

/** Text agents do not follow yet, for a reason the server gives and for one it does not. */
function NotFollowed() {
    const window = useDocumentAlone(DEPLOYS, STEVE_WRITING);
    return (
        <>
            <FullScreenSpecimen
                detail="Agents can't follow the latest text yet: the always-in-context pages together are too long. A quiet note at the foot says so and why, over the space every page keeps under its last line, so the text never moves for it. There is nothing to press: the next edit that fits takes effect."
                label="Not in effect yet"
                number="04"
                screen="04-not-followed-1280x792"
                window={WINDOW}
            >
                <OpenPage
                    {...PAGE}
                    editor={editorFor(window, {
                        alwaysInContext: true,
                        editedLabel: "Edited just now",
                        notFollowed: {
                            reason: "Items always in context would take 293 KB, more than the 256 KB every agent is given. Turn “Always in context” off for an item first.",
                        },
                    })}
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A page left waiting from before edits took effect on their own: no reason to give, only what will change it."
                label="Not in effect yet, until the next edit"
                number="04b"
                screen="04b-not-followed-until-edit-760x670"
                window={MINIMUM}
            >
                <OpenPage {...PAGE} editor={editorFor(window, { notFollowed: {} })} />
            </FullScreenSpecimen>
        </>
    );
}

/** A page Joy made for Kirill, with Joy's session in its history. */
function AgentPage() {
    const window = useDocumentAlone(
        "## During an incident\n\nPost updates in #incidents every 30 minutes, even when nothing changed.\n",
        STEVE_WRITING,
    );
    return (
        <FullScreenSpecimen
            detail="A page Joy made for Kirill: its history keeps Joy's session apart from Kirill's typing, as “Joy edited for Kirill”."
            label="Made by an agent"
            number="15"
            screen="15-agent-page-1280x792"
            window={WINDOW}
        >
            <OpenPage
                {...PAGE}
                editor={editorFor(window, {
                    itemId: "hb_incident",
                    title: "Incident comms",
                    description: "Who says what, where, while an incident is open",
                    historyOpen: true,
                    editedLabel: "Edited just now",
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

const CHECKLIST = `# My review checklist

## Before I approve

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
                    ? "A plain member who may not edit the team's handbook, in their own private folder: everything works here, edit, Move to… and Delete, while the team's pages still read only."
                    : "A private page: the lock leads its breadcrumb. Its history keeps Steve's typing apart from what his own Joy wrote for him."
            }
            label={plain ? "Private, as a plain member" : "Private page"}
            number={plain ? "17" : "16"}
            screen={plain ? "17-private-plain-member-1280x792" : "16-private-page-1280x792"}
            window={WINDOW}
        >
            <OpenPage
                {...PAGE}
                {...(plain ? { canEdit: false, canOrganize: false } : {})}
                selectedId="hb_private_checklist"
                editor={editorFor(window, {
                    itemId: "hb_private_checklist",
                    title: "My review checklist",
                    description: "What I check before I approve a pull request",
                    private: true,
                    security: { value: false, locked: "private", onChange: noop },
                    breadcrumb: ["Private", "Notes"],
                    historyOpen: !plain,
                    editedLabel: "Edited 4 min ago",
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

const SECURITY_POLICY_TEXT = `# Security policy

## Production

- Never run a command that writes to a production database.
- Reading production logs is allowed; copying them out of the cluster is not.

## Secrets

Ask before reading any file under \`secrets/\`.
`;

/** The team's old SECURITY.md, converted into a security page, for someone who may change it and someone who may not. */
function SecurityPage() {
    const window = useDocumentAlone(SECURITY_POLICY_TEXT, STEVE_WRITING);
    const page = {
        itemId: SECURITY_POLICY,
        title: "Security policy",
        description: "What the Auto reviewer allows, from the team's old SECURITY.md",
        breadcrumb: [],
        editedLabel: "Edited 6 min ago",
    } as const;
    return (
        <>
            <FullScreenSpecimen
                detail="A security document for someone who may change it: “Security document” is on, so the Auto reviewer follows the page. Its history shows revision 2 turning the flag on, beside the badge."
                label="Security document"
                number="19"
                screen="19-security-document-1280x792"
                window={WINDOW}
            >
                <OpenPage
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
                                kind: "revision",
                                key: "r:3",
                                revision: 3,
                                appliedBy: KIRILL,
                                when: "Today 18:47",
                                contributors: [KIRILL],
                                current: true,
                                security: true,
                            },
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
                                current: false,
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
                detail="The same page for someone who may edit the handbook but not its security documents: it reads only, says why at the top, and offers no Delete. Every other page is still theirs to edit."
                label="Security document, read only"
                number="19b"
                screen="19b-security-read-only-1280x792"
                window={WINDOW}
            >
                <OpenPage
                    {...PAGE}
                    selectedId={SECURITY_POLICY}
                    editor={editorFor(window, {
                        ...page,
                        security: { value: true, locked: "owner", onChange: noop },
                        canEdit: false,
                        canRemove: false,
                        securityReadOnly: true,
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
                detail="The pages filed nowhere, then each category as its own section with its icon, name and page count over a list of its folders, and the reader's Private folder last. Customer Success is open in place to its own folders. Hover a folder for its menu."
                label="Home"
                number="09"
                screen="09-home-1280x792"
                window={WINDOW}
            >
                <Home />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The home at Happy's smallest window: the same sections in a narrower column."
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
                detail="Move to… for a page: every folder as a tree under the categories' icons, with where it is now marked. Moving files it at once, and agents are not told."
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
            summary="The team's handbook: pages filed in folders by team, written together and followed by agents as they are written, with a history of every change."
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
                detail="Where the handbook lives: a page of the window, a tab like Widgets or Artifacts, under its own header. Its links open it here, and Back and Forward walk its pages."
                label="As a tab"
                number="01b"
                screen="01b-tab-1280x792"
                window={WINDOW}
            >
                <Home
                    header={
                        <HappyAgentHandbookHeader
                            canEdit
                            canOrganize
                            onFolderCreate={noop}
                            onHome={noop}
                            onItemCreate={noop}
                            subtitle="14 pages"
                        />
                    }
                />
            </FullScreenSpecimen>
            <HomeSpecimens />
            <SeveralEditors />
            <WithHistory />
            <NotFollowed />
            <SecurityPage />
            <ReadOnly />
        </ComponentPage>
    );
}
