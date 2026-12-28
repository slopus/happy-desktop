import type { ReactNode } from "react";
import {
    agentAuthor,
    happyAgentOwnerAuthor,
    happyAgentVaultRows,
    HAPPY_AGENT_VAULT_RETENTION_PRESETS,
    type ComposerSnapshot,
    type ConversationEntry,
    type ConversationMessageEntry,
    type HappyAgentArtifactId,
    type HappyAgentShareTarget,
    type HappyAgentSurfaceId,
    type HappyAgentVaultItem,
    type HappyAgentVaultItemId,
    type HappyAgentVaultSnapshot,
    type HappyLinkPreview,
    type HappyMessagingChannel,
    type HappyMessagingChannelId,
    type HappyMessagingChannelSnapshot,
    type HappyMessagingFile,
    type HappyMessagingFileDigest,
    type HappyMessagingMessage,
    type HappyMessagingMessageId,
    type HappyMessagingPerson,
    type HappyReference,
    type LinkPreviewsSnapshot,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { AppShell } from "../../src/AppShell";
import type { CommandPaletteResultsSection } from "../../src/CommandPaletteResults";
import { ConversationDock } from "../../src/ConversationDock";
import { ConversationView } from "../../src/ConversationView";
import type { MenuItem } from "../../src/Menu";
import type { MessageReferences, MessageReferenceView } from "../../src/messageReferences";
import { ShareButton, shareMenuItem } from "../../src/shareMenu";
import { ShareOpenContext } from "../../src/ShareOpenContext";
import { Sidebar, type SidebarItem, type SidebarSection } from "../../src/Sidebar";
import { TabbedPane } from "../../src/TabbedPane";
import { ViewerStack } from "../../src/ViewerStack";
import { HappyAgentArtifactsPage } from "../../src/pages/artifacts/HappyAgentArtifactsPage";
import { HappyAgentArtifactViewer } from "../../src/pages/artifacts/HappyAgentArtifactViewer";
import { HappyMessagingChannelPage } from "../../src/pages/messaging/HappyMessagingChannelPage";
import { HappyAgentUserProfilePage } from "../../src/pages/people/HappyAgentUserProfilePage";
import { HappyAgentMembersSettings } from "../../src/pages/settings/HappyAgentMembersSettings";
import { HappyAgentSettingsShell } from "../../src/pages/settings/HappyAgentSettingsShell";
import { HappyAgentShareDialog } from "../../src/pages/shares/HappyAgentShareDialog";
import { HappyAgentVaultSurfacePage } from "../../src/pages/surfaces/vault/HappyAgentVaultSurfacePage";
import type { HappyAgentSurfaceView } from "../../src/pages/surfaces/surfacePresentation";
import { ComponentPage, FullScreenSpecimen } from "../kit";
import {
    artifact,
    catalogBase,
    file as artifactFile,
    labels,
    link as artifactLink,
    pageHandlers,
    sources,
    version,
    viewerHandlers,
    viewerOf,
} from "./HappyAgentArtifactsBlueprintPage";
import { HAPPY_CLOUD_OWNER_SETTINGS_CATEGORIES } from "./happyAgentSettingsFixtures";
import { handlers as vaultHandlers, NOW as VAULT_NOW, ZONE } from "./HappyAgentVaultBlueprintPage";

export const componentNumber = "P-071";

/*
 * Every way to share something on Desktop, on one fixture shared with iOS and
 * Android: the server Acme, its task, bot, subtask, automaton, #general, Ann
 * Lee, Q4 report, Launch dashboard, the Files vault and the Roadmap document.
 * Each screen is named as the screenshot it is captured to. Opened with
 * `?screen=<name>`, the page draws that one screen alone over the whole
 * window, so a capture is the window and nothing else.
 */

const noop = () => undefined;
const shareNoop = (_target: HappyAgentShareTarget) => undefined;
const WINDOW = { width: 1100, height: 720 };
const WEB = "https://acme.happybases.com";
/** Today at 9:40, so every message reads as today's. */
const TIME = new Date().setHours(9, 40, 0, 0);

const ID = {
    task: "agt_fixlogin",
    bot: "agt_releasebot",
    subtask: "agt_writemigration",
    automaton: "agt_dailydigest",
    general: "ch_general" as HappyMessagingChannelId,
    dm: "dm_annlee" as HappyMessagingChannelId,
    ann: "u_annlee",
    ben: "u_benortiz",
    viewer: "u_samrivera",
    report: "art_q4report",
    roadmap: "art_roadmap",
    space: "spc_launchdash",
    vault: "vlt_files",
    message: "msg_monday" as HappyMessagingMessageId,
} as const;

/** A flat picture drawn inline: nothing is fetched. */
function picture(back: string, front: string, mark: string): string {
    return `data:image/svg+xml,${encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400"><path fill="${back}" d="M0 0h640v400H0z"/><path fill="${front}" d="M0 270 150 120l90 110 110-150 170 160 120-90v250H0z"/><circle cx="500" cy="90" r="46" fill="${mark}"/></svg>`,
    )}`;
}
/** A face drawn inline: a disc and the initials on it. */
function face(color: string, initials: string): string {
    return `data:image/svg+xml,${encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="${color}"/><text x="48" y="60" font-family="Helvetica, Arial" font-size="40" font-weight="600" text-anchor="middle" fill="#fff">${initials}</text></svg>`,
    )}`;
}
const ANN_PHOTO = new URL("../assets/user-profile-photo.webp", import.meta.url).href;
const PICTURES = {
    task: face("#e0663f", "FL"),
    bot: face("#3d7be0", "RB"),
    space: face("#7a52cc", "LD"),
    reportCover: picture("#f3efe6", "#c9b99a", "#b3473a"),
    photo: picture("#d6ded5", "#7e9b99", "#426f75"),
    poster: picture("#cadbe5", "#7294ad", "#3a586f"),
};

/* ---- The links each thing is shared by --------------------------------- */

const LINK = {
    task: `${WEB}/agents/${ID.task}`,
    bot: `${WEB}/agents/${ID.bot}`,
    general: `${WEB}/surfaces/${ID.general}`,
    dm: `${WEB}/surfaces/${ID.dm}`,
    ann: `${WEB}/users/${ID.ann}`,
    report: `${WEB}/artifacts/${ID.report}`,
    space: `${WEB}/spaces/${ID.space}`,
    plan: `${WEB}/surfaces/${ID.vault}/files/docs/plan.md`,
    message: `${WEB}/channels/${ID.general}/messages/${ID.message}`,
    settings: "happy://settings/members",
    hidden: `${WEB}/agents/agt_privatetask`,
};
const channelMessageLink = LINK.message;

/* ---- The sidebar -------------------------------------------------------- */

const ROW = {
    task: "row-task",
    subtask: "row-subtask",
    bot: "row-bot",
    automaton: "row-automaton",
    space: "row-space",
    general: "row-general",
    dm: "row-dm",
} as const;

const SECTIONS: SidebarSection[] = [
    {
        id: "top",
        items: [
            { icon: "inbox", id: "activity", kind: "view", label: "Activity" },
            { icon: "spark", id: "artifacts", kind: "view", label: "Artifacts" },
        ],
    },
    {
        id: "bots",
        label: "Bots",
        items: [
            {
                id: ROW.bot,
                kind: "workspace",
                label: "Release Bot",
                imageUrl: PICTURES.bot,
                initials: "RB",
            },
        ],
    },
    {
        id: "tasks",
        label: "Tasks",
        items: [
            {
                id: ROW.task,
                kind: "workspace",
                label: "Fix login crash",
                status: "working",
                imageUrl: PICTURES.task,
                initials: "FL",
            },
            { depth: 1, id: ROW.subtask, kind: "workspace", label: "Write migration" },
        ],
    },
    {
        id: "automations",
        label: "Automations",
        items: [{ icon: "zap", id: ROW.automaton, kind: "view", label: "Daily digest" }],
    },
    {
        id: "spaces",
        label: "Spaces",
        items: [
            {
                id: ROW.space,
                kind: "view",
                label: "Launch dashboard",
                imageUrl: PICTURES.space,
                initials: "LD",
            },
        ],
    },
    {
        id: "channels",
        label: t().app.messaging.channels,
        items: [{ id: ROW.general, kind: "channel", label: "general" }],
    },
    {
        id: "dms",
        label: t().app.messaging.directMessages,
        items: [
            { id: ROW.dm, initials: "AL", imageUrl: ANN_PHOTO, kind: "person", label: "Ann Lee" },
        ],
    },
];

const SHARE: MenuItem = shareMenuItem();
const SEPARATOR: MenuItem = { kind: "separator" };
const item = (id: string, label: string, icon?: MenuItem extends never ? never : string) =>
    ({ kind: "item", id, label, ...(icon ? { icon } : {}) }) as MenuItem;
const windowOpen = item("window", t().app.menu.openInNewWindow, "open-external");

/** Each row's menu, as the app gives it: its window, Share, then its own items. */
function rowMenu(row: SidebarItem): MenuItem[] {
    const words = t().app.menu;
    const messaging = t().app.messaging;
    switch (row.id) {
        case ROW.task:
            return [
                windowOpen,
                SHARE,
                SEPARATOR,
                item("rename", words.renameTask, "edit"),
                item("leave", words.leaveTask),
                item("archive", words.archiveTask, "archive"),
            ];
        case ROW.subtask:
            return [windowOpen, SHARE, SEPARATOR, item("archive", words.archiveSubtask, "archive")];
        case ROW.bot:
            return [
                windowOpen,
                SHARE,
                SEPARATOR,
                item("rename", words.renameBot, "edit"),
                item("settings", words.botSettings, "settings"),
                item("mute", words.muteBot),
                item("archive", words.archiveBot, "archive"),
            ];
        case ROW.automaton:
            return [SHARE, SEPARATOR, item("hide", messaging.hideFromSidebar)];
        case ROW.space:
            return [SHARE, SEPARATOR, item("icon", words.changeIcon)];
        case ROW.general:
            return [
                windowOpen,
                SEPARATOR,
                SHARE,
                SEPARATOR,
                item("settings", messaging.channelSettings, "settings"),
                item("members", messaging.members, "users"),
                item("unread", messaging.markUnread),
                item("hide", messaging.hideFromSidebar),
                item("leave", messaging.leaveChannel),
            ];
        case ROW.dm:
            return [
                windowOpen,
                SEPARATOR,
                SHARE,
                SEPARATOR,
                item("unread", messaging.markUnread),
                item("hide", messaging.hideFromSidebar),
            ];
        default:
            return [];
    }
}

/** The window every screen stands in: Acme's sidebar, and what is open beside it. */
function Window(props: { active: string; children: ReactNode }) {
    return (
        <ShareOpenContext value={shareNoop}>
            <AppShell
                navigationChrome="integrated"
                sidebar={
                    <Sidebar
                        activeItemId={props.active}
                        itemMenuItems={rowMenu}
                        onItemMenuSelect={noop}
                        onItemSelect={noop}
                        sections={SECTIONS}
                    />
                }
                sidebarDefaultWidth={250}
                windowControls
            >
                {props.children}
            </AppShell>
        </ShareOpenContext>
    );
}

/* ---- People, channels and messages ------------------------------------ */

const people: readonly HappyMessagingPerson[] = [
    { id: ID.ann, name: "Ann Lee", imageUrl: ANN_PHOTO },
    { id: ID.ben, name: "Ben Ortiz" },
    { id: ID.viewer, name: "Sam Rivera" },
];
const directory = new Map(people.map((person) => [person.id, person]));

function channelOf(id: HappyMessagingChannelId, dm: boolean): HappyMessagingChannel {
    return {
        id,
        kind: dm ? "dm" : "channel",
        name: dm ? "" : "general",
        topic: dm ? "" : "Company-wide news and launches",
        visibility: "public",
        dmUserIds: dm ? [ID.ann, ID.viewer] : null,
        createdBy: ID.ann,
        createdAt: TIME,
        updatedAt: TIME,
        archivedAt: null,
        lastSeq: 4,
        lastMessageAt: TIME,
        memberCount: dm ? 2 : 14,
        isDefault: !dm,
        agentsWorking: [],
        avatar: null,
        version: "1",
    };
}

function digest(char: string): HappyMessagingFileDigest {
    return `sha256:${char.repeat(64)}` as HappyMessagingFileDigest;
}
const PHOTO: HappyMessagingFile = {
    kind: "photo",
    name: "Launch banner.jpg",
    mime: "image/jpeg",
    size: 1_842_000,
    digest: digest("a"),
    photo: { width: 1280, height: 800, thumbhash: "1QcSHQRnh493V4dIh4eXh1h4kJUI", preview: null },
};
const VIDEO: HappyMessagingFile = {
    kind: "video",
    name: "Release walkthrough.mp4",
    mime: "video/mp4",
    size: 67_108_864,
    digest: digest("c"),
    video: {
        width: 1280,
        height: 720,
        durationMs: 83_250,
        codec: "h264",
        hasAudio: true,
        poster: {
            digest: digest("d"),
            mime: "image/jpeg",
            width: 1280,
            height: 720,
            thumbhash: "1QcSHQRnh493V4dIh4eXh1h4kJUI",
        },
    },
} as HappyMessagingFile;
const PDF: HappyMessagingFile = {
    kind: "document",
    name: "Q4 report.pdf",
    mime: "application/pdf",
    size: 1_560_000,
    digest: digest("e"),
    document: { pages: 8 },
};
const MEDIA = new Map<string, string>([
    [PHOTO.digest, PICTURES.photo],
    [VIDEO.digest, PICTURES.poster],
    [digest("d"), PICTURES.poster],
]);

interface Said {
    readonly author: string;
    readonly text: string;
    readonly attachments?: readonly HappyMessagingFile[];
    readonly id?: HappyMessagingMessageId;
}

function messagesOf(
    channelId: HappyMessagingChannelId,
    said: readonly Said[],
): HappyMessagingMessage[] {
    return said.map((message, index) => ({
        id: message.id ?? (`${channelId}-${String(index)}` as HappyMessagingMessageId),
        channelId,
        seq: index + 1,
        authorUserId: message.author,
        service: null,
        call: null,
        agent: null,
        replyToId: null,
        forwardedFrom: null,
        embeds: [],
        summonsHappy: false,
        text: message.text,
        mentions: [],
        mentionsChannel: false,
        status: "active",
        createdAt: TIME + index * 60_000,
        editedAt: null,
        deletedAt: null,
        attachments: [...(message.attachments ?? [])],
        version: "1",
    }));
}

function snapshotOf(
    channelId: HappyMessagingChannelId,
    said: readonly Said[],
    draft = "",
): HappyMessagingChannelSnapshot {
    const dm = channelId === ID.dm;
    const messages = messagesOf(channelId, said);
    return {
        channelId,
        status: "ready",
        channel: { ...channelOf(channelId, dm), lastSeq: messages.length },
        membership: { role: "member", joinedAt: TIME, notify: "mentions", hidden: false },
        read: {
            readSeq: messages.length,
            lastSeq: messages.length,
            unread: 0,
            mentions: 0,
            markedUnread: false,
            updatedAt: TIME,
        },
        members: people.map(({ id }) => ({ userId: id, joinedAt: TIME, role: "member" })),
        people: directory,
        viewerId: ID.viewer,
        messages,
        sending: [],
        arrivals: new Map(),
        older: "none",
        draft,
        draftAttachments: [],
        mentionCandidates: [],
    };
}

const GENERAL: readonly Said[] = [
    { author: ID.ben, text: "Morning all! The new build is on the preview channel." },
    {
        author: ID.ann,
        text: "Shall we launch on Monday?",
        attachments: [PHOTO],
        id: ID.message,
    },
    { author: ID.viewer, text: "Here's the walkthrough.", attachments: [VIDEO] },
    { author: ID.ben, text: "And the numbers.", attachments: [PDF] },
];

/** What the window knows of each thing a link names, for the words in a message. */
const VIEWS: Record<string, MessageReferenceView> = {
    [`agent/${ID.task}`]: { type: "link", label: "Fix login crash", busy: true },
    [`agent/${ID.bot}`]: { type: "link", label: "Release Bot", busy: false },
    [`agent/agt_privatetask`]: { type: "text", label: "a task" },
    [`surface/${ID.general}`]: { type: "link", label: "#general", busy: false },
    [`surface/${ID.dm}`]: { type: "link", label: "Ann Lee", busy: false },
    [`surface/${ID.vault}`]: { type: "link", label: "Files", busy: false },
    [`user/${ID.ann}`]: {
        type: "person",
        label: "@Ann Lee",
        name: "Ann Lee",
        imageUrl: ANN_PHOTO,
        role: "Admin",
        self: false,
    },
    [`artifact/${ID.report}`]: { type: "link", label: "Q4 report", busy: false },
};
const references: MessageReferences = {
    webOrigin: WEB,
    view: (reference: HappyReference) =>
        VIEWS[`${reference.kind}/${reference.id}`] ?? { type: "text", label: reference.id },
    open: noop,
    spaceOpen: noop,
    messageLinkOpen: noop,
};

const channelHandlers = {
    onDraftChange: noop,
    onDraftSubmit: noop,
    onAttachmentsAdd: noop,
    onAttachmentRemove: noop,
    onAttachmentRetry: noop,
    onAttachmentDownload: async () => undefined,
    onMentionSelect: noop,
    onChannelMentionSelect: noop,
    onOlderLoad: noop,
    onBottomVisibleChange: noop,
    onMessageEditStart: noop,
    onMessageEditTextChange: noop,
    onMessageEditCommit: noop,
    onMessageEditCancel: noop,
    onMessageDelete: noop,
    onMessageUnreadMark: noop,
    onFailureDismiss: noop,
    onJoin: noop,
};

function Channel(props: {
    channel: HappyMessagingChannelSnapshot;
    previews?: LinkPreviewsSnapshot;
    header?: ReactNode;
}) {
    const dm = props.channel.channel?.kind === "dm";
    return (
        <TabbedPane
            activeId="channel"
            onSelect={noop}
            size="medium"
            tabSizing="content"
            tabs={[{ id: "channel", closable: false, label: dm ? "Ann Lee" : "#general" }]}
            trailing={props.header}
        >
            <HappyMessagingChannelPage
                {...channelHandlers}
                attachmentMediaSource={(digest) => MEDIA.get(digest)}
                channel={props.channel}
                focusOnType
                onImageCopy={async () => undefined}
                onMessageLinkCopy={noop}
                onMessageShare={noop}
                references={references}
                {...(props.previews ? { linkPreviews: props.previews } : {})}
            />
        </TabbedPane>
    );
}

/* ---- An agent's conversation -------------------------------------------- */

function said(
    index: number,
    human: boolean,
    text: string,
    who = "Sam Rivera",
): ConversationMessageEntry {
    const id = String(index + 1).padStart(3, "0");
    return {
        kind: "message",
        source: "server",
        delivery: "sent",
        message: {
            id: `m${id}`,
            chatId: "share-ui",
            sequence: id,
            changePts: id,
            sender: human
                ? { id: ID.viewer, displayName: who, username: "sam", kind: "human" }
                : {
                      id: "happy-agent:agent",
                      displayName: "Happy",
                      username: "happy",
                      kind: "agent",
                      agentRole: "default",
                  },
            text,
            attachments: [],
            reactions: [],
            createdAt: "2026-12-21T17:40:00.000Z",
        },
    };
}

const TASK_CHAT: readonly ConversationEntry[] = [
    said(0, true, "Users on iOS 18 crash right after signing in. Can you find out why?"),
    said(
        1,
        false,
        "Found it: the session refresh runs before the keychain is unlocked, so the token read returns nil and the app force-unwraps it. I'm moving the refresh behind the unlock callback.",
    ),
];
const SUBTASK_CHAT: readonly ConversationEntry[] = [
    said(0, true, "Write the migration that moves sessions to the new keychain group."),
    said(1, false, "The migration is written and runs in 40 ms on a large account."),
];
const DM: readonly Said[] = [
    { author: ID.ann, text: "Do you have the Q4 numbers?" },
    { author: ID.viewer, text: "One sec." },
];
const BOT_CHAT: readonly ConversationEntry[] = [
    said(0, true, "What's left before Monday's release?"),
    said(1, false, "Two things: the release notes and the store screenshots. Both are drafts."),
];

const APPENDED = `Can you check this\n\n[Q4 report](${LINK.report})`;

function composerOf(text: string, scope: string): ComposerSnapshot {
    return {
        agentUserIds: [],
        attachments: [],
        capabilities: { commands: [], mentions: false, shellMode: false },
        focused: text !== "",
        mentionCandidates: [],
        revision: 0,
        scopeId: scope,
        submission: { status: "idle" },
        text,
    };
}

const TAB_MENU: MenuItem[] = [windowOpen, SHARE, SEPARATOR, item("close", t().common.action.close)];

function Agent(props: {
    title: string;
    entries: readonly ConversationEntry[];
    draft?: string;
    secondTab?: boolean;
    header?: ReactNode;
    previews?: LinkPreviewsSnapshot;
}) {
    return (
        <TabbedPane
            activeId="chat"
            onSelect={noop}
            onTabMenuSelect={noop}
            size="medium"
            tabMenuItems={() => TAB_MENU}
            tabSizing="content"
            tabs={[
                { id: "chat", label: props.title },
                ...(props.secondTab ? [{ id: "report", label: "Q4 report" }] : []),
            ]}
            trailing={props.header}
        >
            <ConversationView
                agentAuthor={agentAuthor}
                conversationId={`share-ui-${props.title}`}
                dock={
                    <ConversationDock
                        composer={composerOf(props.draft ?? "", `share-ui-${props.title}`)}
                        composerFocusOnType
                        composerPlaceholder={`Message ${props.title}…`}
                        onComposerSend={noop}
                        onComposerValueChange={noop}
                        running={false}
                    />
                }
                entries={props.entries}
                onToolMediaOpen={noop}
                references={references}
                running={false}
                style={{ flex: "1 1 auto", minWidth: 0 }}
                viewerId={happyAgentOwnerAuthor.id}
                {...(props.previews ? { linkPreviews: props.previews } : {})}
            />
        </TabbedPane>
    );
}

/** Every chat header: Share, then who else is here. */
const chatHeader = (
    <>
        <ShareButton onClick={noop} />
        <ViewerStack
            compact
            now={TIME}
            viewers={[
                {
                    id: ID.ann,
                    name: "Ann Lee",
                    imageUrl: ANN_PHOTO,
                    tier: "here",
                    lastSeenAt: TIME,
                },
                { id: ID.ben, name: "Ben Ortiz", tier: "recent", lastSeenAt: TIME - 600_000 },
            ]}
        />
    </>
);

/** A header's Share control: a small menu of Copy link and Send to…. */
const shareButton = <ShareButton onClick={noop} />;

/* ---- Artifacts ---------------------------------------------------------- */

const report = artifact(ID.report, "document", "Q4 report", {
    entry: artifactFile("Q4 report.pdf", "application/pdf", 1_560_000),
    updatedAt: 1_760_100_000_000,
});
const roadmap = artifact(ID.roadmap, "markdown", "Roadmap", { latestVersion: 2 });
const roadmapFiles = [artifactFile("index.md", "text/markdown", 2_048)];
const roadmapViewer = viewerOf(
    roadmap,
    [version(roadmap, 2, roadmapFiles)],
    {
        type: "markdown",
        entryPath: "index.md",
        text: [
            "# Roadmap",
            "",
            "## December",
            "",
            "- Fix the iOS 18 sign-in crash",
            "- Ship Share to people, channels, tasks and bots",
            "",
            "## January",
            "",
            "- Launch dashboard for the whole team",
            "- Q4 report review",
        ].join("\n"),
        files: new Map([["index.md", "about:blank"]]),
    },
    roadmapFiles.map((entry) => artifactLink(ID.roadmap, 2, entry)),
);

/* ---- The Files vault ---------------------------------------------------- */

const VAULT_ID = ID.vault as unknown as HappyAgentSurfaceId;
const FILES_SURFACE: HappyAgentSurfaceView = {
    name: "Files",
    type: { kind: "vault" },
    members: [
        { key: ID.ann, name: "Ann Lee" },
        { key: ID.viewer, name: "Sam Rivera" },
    ],
};
function vaultItem(
    id: string,
    name: string,
    parentId: string | null,
    kind: "file" | "folder",
    hoursAgo: number,
): HappyAgentVaultItem {
    const at = VAULT_NOW - hoursAgo * 3_600_000;
    const base = {
        id: id as HappyAgentVaultItemId,
        surfaceId: VAULT_ID,
        parentId: parentId === null ? null : (parentId as HappyAgentVaultItemId),
        name,
        createdAt: at - 86_400_000,
        createdBy: { userId: ID.ann, agentId: null },
        updatedAt: at,
        updatedBy: { userId: ID.ann, agentId: null },
        deletedAt: null,
        version: `r-${id}`,
    };
    return kind === "folder"
        ? { ...base, kind: "folder", role: null }
        : ({
              ...base,
              kind: "file",
              size: 2_400,
              mediaType: "text/markdown",
              digest: `sha256:${"b".repeat(64)}`,
              latestVersion: 1,
              pinnedVersions: [],
          } as unknown as HappyAgentVaultItem);
}
const VAULT_ITEMS = [
    vaultItem("docs", "docs", null, "folder", 2),
    vaultItem("brand", "brand", null, "folder", 30),
    vaultItem("readme", "README.md", null, "file", 5),
    vaultItem("plan", "plan.md", "docs", "file", 1),
    vaultItem("notes", "notes.md", "docs", "file", 26),
];
function vaultOf(folder: string | null): HappyAgentVaultSnapshot {
    const items = new Map(VAULT_ITEMS.map((entry) => [entry.id, entry]));
    const children = new Map<HappyAgentVaultItemId | null, HappyAgentVaultItem[]>();
    for (const entry of VAULT_ITEMS)
        children.set(entry.parentId, [...(children.get(entry.parentId) ?? []), entry]);
    const folderId = folder as HappyAgentVaultItemId | null;
    return {
        surfaceId: VAULT_ID,
        status: "ready",
        items,
        children,
        location: { kind: "folder", folderId },
        crumbs: [
            { id: null, name: "Files" },
            ...(folderId === null ? [] : [{ id: folderId, name: "docs" }]),
        ],
        rows: happyAgentVaultRows(items, folderId, children.get(folderId) ?? [], []),
        trash: { status: "loading" },
        uploads: [],
        settings: {
            status: "ready",
            retention: { ...HAPPY_AGENT_VAULT_RETENTION_PRESETS.timeMachine, trashDays: 30 },
            defaultVault: true,
        },
        folderRoles: false,
        people: new Map([
            [ID.ann, { name: "Ann Lee", photo: null }],
            [ID.viewer, { name: "Sam Rivera", photo: null }],
        ]),
        agents: new Map(),
    } as HappyAgentVaultSnapshot;
}

function Vault(props: { folder: string | null }) {
    return (
        <HappyAgentVaultSurfacePage
            {...vaultHandlers}
            now={VAULT_NOW}
            surface={FILES_SURFACE}
            vault={vaultOf(props.folder)}
            viewers={shareButton}
            zone={ZONE}
        />
    );
}

/* ---- The Share sheet ---------------------------------------------------- */

const avatar = (initials: string, imageUrl?: string, icon?: "hash") => ({
    initials,
    type: "agent" as const,
    ...(imageUrl ? { imageUrl } : {}),
    ...(icon ? { icon } : {}),
});
const RECENT: CommandPaletteResultsSection[] = [
    {
        id: "pinned",
        caption: t().surfaces.messaging.forward.pinned,
        rows: [
            {
                kind: "command",
                id: "general",
                title: "# general",
                avatar: avatar("#", undefined, "hash"),
                preview: "Ben: And the numbers.",
                time: "9:43 AM",
            },
        ],
    },
    {
        id: "recent",
        caption: t().surfaces.messaging.forward.recent,
        rows: [
            {
                kind: "command",
                id: "dm",
                title: "Ann Lee",
                avatar: avatar("AL", ANN_PHOTO),
                preview: "Ann: Shall we launch on Monday?",
                time: "9:41 AM",
            },
            {
                kind: "command",
                id: "bot",
                title: "Release Bot",
                avatar: avatar("RB", PICTURES.bot),
                preview: null,
                time: "9:30 AM",
            },
            {
                kind: "command",
                id: "subtask",
                title: "Write migration",
                avatar: avatar("W"),
                preview: null,
                time: "Yesterday",
            },
            {
                kind: "command",
                id: "automaton",
                title: "Daily digest",
                avatar: avatar("DD"),
                preview: null,
                time: "Mon",
            },
        ],
    },
];
const FOUND: CommandPaletteResultsSection[] = [
    {
        id: "chats",
        rows: [
            {
                kind: "command",
                id: "dm",
                title: "Ann Lee",
                avatar: avatar("AL", ANN_PHOTO),
                preview: "Ann: Shall we launch on Monday?",
                time: "9:41 AM",
            },
        ],
    },
];

function Sheet(props: {
    title?: string;
    copied?: boolean;
    query?: string;
    sections?: CommandPaletteResultsSection[];
}) {
    return (
        <HappyAgentShareDialog
            activeIndex={0}
            copied={props.copied ?? false}
            onCopy={noop}
            onActiveIndexChange={noop}
            onChoose={noop}
            onClose={noop}
            onQueryChange={noop}
            onSelectionMove={noop}
            query={props.query ?? ""}
            sections={props.sections ?? RECENT}
            title={props.title ?? "Fix login crash"}
        />
    );
}

/* ---- What the server says of each link --------------------------------- */

function happy(
    url: string,
    preview: Omit<HappyLinkPreview, "url" | "access"> & { readonly access?: boolean },
): LinkPreviewsSnapshot {
    return new Map([[url, { status: "happy", preview: { url, access: true, ...preview } }]]);
}
const square = (url: string) => ({ url, width: 96, height: 96 });

interface CardCase {
    readonly name: string;
    readonly text: string;
    readonly previews: LinkPreviewsSnapshot;
}
const CARDS: readonly CardCase[] = [
    {
        name: "30-card-task",
        text: `Take a look: ${LINK.task}`,
        previews: happy(LINK.task, {
            type: "agent",
            title: "Fix login crash",
            subtitle: "Task · Working",
            agentRole: "task",
            status: "working",
            image: square(PICTURES.task),
        }),
    },
    {
        name: "31-card-bot",
        text: `Ask ${LINK.bot}`,
        previews: happy(LINK.bot, {
            type: "agent",
            title: "Release Bot",
            subtitle: "Bot · Idle",
            agentRole: "bot",
            status: "idle",
            image: square(PICTURES.bot),
        }),
    },
    {
        name: "32-card-channel",
        text: `Join us in ${LINK.general}`,
        previews: happy(LINK.general, {
            type: "channel",
            title: "#general",
            subtitle: "Channel · 14 members",
        }),
    },
    {
        name: "33-card-dm",
        text: `We talked it over in ${LINK.dm}`,
        previews: happy(LINK.dm, {
            type: "channel",
            title: "Ann Lee",
            subtitle: "Direct message",
            image: square(ANN_PHOTO),
        }),
    },
    {
        name: "34-card-person",
        text: `Ask ${LINK.ann}, she runs the launch.`,
        previews: happy(LINK.ann, {
            type: "user",
            title: "Ann Lee",
            subtitle: "Admin",
            image: square(ANN_PHOTO),
        }),
    },
    {
        name: "35-card-artifact",
        text: `The numbers are in ${LINK.report}`,
        previews: happy(LINK.report, {
            type: "artifact",
            title: "Q4 report",
            subtitle: "Artifact · PDF",
            image: { url: PICTURES.reportCover, width: 1600, height: 900 },
        }),
    },
    {
        name: "36-card-space",
        text: `Live numbers: ${LINK.space}`,
        previews: happy(LINK.space, {
            type: "space",
            title: "Launch dashboard",
            subtitle: "App",
            image: square(PICTURES.space),
        }),
    },
    {
        name: "37-card-vault-file",
        text: `The plan: ${LINK.plan}`,
        previews: happy(LINK.plan, {
            type: "vaultFile",
            title: "plan.md",
            subtitle: "File in Files",
        }),
    },
    {
        name: "38-card-message",
        text: `About this: ${LINK.message}`,
        previews: happy(LINK.message, {
            type: "message",
            title: "Ann Lee",
            subtitle: "Message in #general",
            snippet: "Shall we launch on Monday?",
        }),
    },
    {
        name: "39-card-photo-message",
        text: `This one: ${channelMessageLink}`,
        previews: happy(channelMessageLink, {
            type: "message",
            title: "Ann Lee",
            subtitle: "Message in #general",
            snippet: "Shall we launch on Monday?",
            image: { url: PICTURES.photo, width: 1280, height: 800 },
        }),
    },
    {
        name: "40-card-settings",
        text: `Add yourself here: ${LINK.settings}`,
        previews: happy(LINK.settings, {
            type: "settings",
            title: "Members",
            subtitle: "Settings",
        }),
    },
    {
        name: "41-card-no-access",
        text: `See ${LINK.hidden}`,
        previews: new Map([
            [
                LINK.hidden,
                {
                    status: "happy",
                    preview: { url: LINK.hidden, type: "agent", access: false },
                },
            ],
        ]),
    },
];

const AGENT_CARD_LINK = LINK.report;
const AGENT_CARD: readonly ConversationEntry[] = [
    said(0, true, "Publish the Q4 report as an artifact, please."),
    said(1, false, `Done: [Q4 report](${AGENT_CARD_LINK}) is published, 8 pages.`),
];

/* ---- Settings ------------------------------------------------------------ */

function Settings() {
    return (
        <HappyAgentSettingsShell
            activeCategoryId="members"
            categories={HAPPY_CLOUD_OWNER_SETTINGS_CATEGORIES}
            onCategorySelect={noop}
            onClose={noop}
            title="Members"
            trailing={shareButton}
        >
            <HappyAgentMembersSettings
                bots={[]}
                externalUsers={[]}
                inviteEmail=""
                invites={[]}
                loading={false}
                manage
                manageTeams={false}
                members={[
                    {
                        id: "m-sam",
                        userId: ID.viewer,
                        name: "Sam Rivera",
                        teams: [],
                        owner: true,
                        joined: "Joined Oct 2",
                        self: true,
                        saving: false,
                    },
                    {
                        id: "m-ann",
                        userId: ID.ann,
                        name: "Ann Lee",
                        imageUrl: ANN_PHOTO,
                        teams: [],
                        owner: true,
                        joined: "Joined Oct 2",
                        self: false,
                        saving: false,
                    },
                    {
                        id: "m-ben",
                        userId: ID.ben,
                        name: "Ben Ortiz",
                        teams: [],
                        owner: false,
                        joined: "Joined Nov 14",
                        self: false,
                        saving: false,
                    },
                ]}
                onBotOpen={noop}
                onExternalUserRemove={noop}
                onInviteEmailChange={noop}
                onInviteEmailCreate={noop}
                onInviteLinkCreate={noop}
                onInviteNoticeDismiss={noop}
                onInviteResend={noop}
                onInviteRevoke={noop}
                onLeave={() => Promise.resolve()}
                onProfileOpen={noop}
                onRemove={noop}
                onTeamsChange={noop}
                owner
                serverName="acme"
                teams={[]}
            />
        </HappyAgentSettingsShell>
    );
}

/* ---- The screens ---------------------------------------------------------- */

interface Screen {
    readonly name: string;
    readonly detail: string;
    readonly render: () => ReactNode;
}

const taskWindow = (active: string, extra?: { secondTab?: boolean; header?: ReactNode }) => (
    <Window active={active}>
        <Agent entries={TASK_CHAT} title="Fix login crash" {...extra} />
    </Window>
);
const generalWindow = (said: readonly Said[] = GENERAL, draft = "") => (
    <Window active={ROW.general}>
        <Channel channel={snapshotOf(ID.general, said, draft)} />
    </Window>
);

const SCREENS: readonly Screen[] = [
    { name: "01-entry-task", detail: "Task row menu", render: () => taskWindow(ROW.task) },
    {
        name: "02-entry-bot",
        detail: "Bot row menu",
        render: () => (
            <Window active={ROW.bot}>
                <Agent entries={BOT_CHAT} title="Release Bot" />
            </Window>
        ),
    },
    {
        name: "03-entry-subtask",
        detail: "Subtask row menu",
        render: () => (
            <Window active={ROW.subtask}>
                <Agent entries={SUBTASK_CHAT} title="Write migration" />
            </Window>
        ),
    },
    {
        name: "04-entry-automaton",
        detail: "Automaton row menu",
        render: () => taskWindow(ROW.task),
    },
    { name: "05-entry-channel", detail: "Channel row menu", render: () => generalWindow() },
    {
        name: "06-entry-dm",
        detail: "Direct message row menu",
        render: () => (
            <Window active={ROW.dm}>
                <Channel channel={snapshotOf(ID.dm, DM)} />
            </Window>
        ),
    },
    {
        name: "07-entry-person",
        detail: "Share beside Message on a profile",
        render: () => (
            <Window active={ROW.dm}>
                <HappyAgentUserProfilePage
                    loading={false}
                    onMessage={noop}
                    onShare={noop}
                    onTaskOpen={noop}
                    profile={{
                        name: "Ann Lee",
                        photo: {
                            imageUrl: ANN_PHOTO,
                            thumbhash: "lygKFwTqpkl5endwmLeHl3d4ilBHB4kB",
                        },
                        placeholderSeed: ID.ann,
                        jobTitle: "Head of launches",
                        serverRole: "Admin",
                        tasks: { total: 12, active: 2 },
                        activeDays: 18,
                        lastActive: "4m",
                        tokens: {
                            hour: 84_200,
                            day: 1_418_000,
                            week: 9_960_000,
                            month: 31_300_000,
                        },
                        recentTasks: [
                            { id: "t1", name: "Fix login crash", meta: "Working · 4m" },
                            { id: "t2", name: "Launch checklist", meta: "Yesterday" },
                        ],
                    }}
                />
            </Window>
        ),
    },
    {
        name: "08-entry-artifact",
        detail: "Artifact row menu in Artifacts",
        render: () => (
            <Window active="artifacts">
                <HappyAgentArtifactsPage
                    {...pageHandlers}
                    catalog={{
                        ...catalogBase,
                        artifacts: [report, roadmap, ...catalogBase.artifacts.slice(0, 3)],
                        hasMore: false,
                    }}
                    labels={labels}
                    sources={sources}
                />
            </Window>
        ),
    },
    {
        name: "09-entry-space",
        detail: "Space row menu",
        render: () => taskWindow(ROW.task),
    },
    {
        name: "10-entry-vault",
        detail: "Share in the vault's header",
        render: () => (
            <Window active="files">
                <Vault folder={null} />
            </Window>
        ),
    },
    {
        name: "11-entry-vault-file",
        detail: "A vault file's menu",
        render: () => (
            <Window active="files">
                <Vault folder="docs" />
            </Window>
        ),
    },
    {
        name: "12-entry-document",
        detail: "A document's More menu",
        render: () => (
            <Window active="artifacts">
                <HappyAgentArtifactViewer
                    {...viewerHandlers}
                    labels={labels}
                    viewer={roadmapViewer}
                />
            </Window>
        ),
    },
    {
        name: "13-entry-message",
        detail: "A message's menu",
        render: () => generalWindow(GENERAL.slice(0, 2)),
    },
    {
        name: "14-entry-photo",
        detail: "A photo's menu",
        render: () => generalWindow(GENERAL.slice(0, 2)),
    },
    {
        name: "15-entry-video",
        detail: "A video's menu",
        render: () => generalWindow([GENERAL[0]!, GENERAL[2]!]),
    },
    {
        name: "16-entry-file",
        detail: "A file's menu",
        render: () => generalWindow([GENERAL[0]!, GENERAL[3]!]),
    },
    {
        name: "17-entry-settings",
        detail: "Share in a settings page's header",
        render: () => <Settings />,
    },
    {
        name: "18-entry-tab",
        detail: "A tab's menu",
        render: () => taskWindow(ROW.task, { secondTab: true, header: shareButton }),
    },
    {
        name: "20-sheet",
        detail: "The Share dialog: Copy link, then the chats to send it to",
        render: () => (
            <>
                {taskWindow(ROW.task, { header: shareButton })}
                <Sheet />
            </>
        ),
    },
    {
        name: "27-copied",
        detail: "Copy link pressed: the button says Copied for a moment; the link is never shown",
        render: () => (
            <>
                {taskWindow(ROW.task, { header: shareButton })}
                <Sheet copied />
            </>
        ),
    },
    {
        name: "50-modal-bot",
        detail: "Share from a bot's row: the same dialog and the same chats",
        render: () => (
            <>
                <Window active={ROW.bot}>
                    <Agent entries={BOT_CHAT} title="Release Bot" />
                </Window>
                <Sheet title="Release Bot" />
            </>
        ),
    },
    {
        name: "51-modal-task",
        detail: "Share from the task's header",
        render: () => (
            <>
                {taskWindow(ROW.task, { header: shareButton })}
                <Sheet />
            </>
        ),
    },
    {
        name: "22-sendto-search",
        detail: "The Share dialog, typing “ann”",
        render: () => (
            <>
                {taskWindow(ROW.task)}
                <Sheet query="ann" sections={FOUND} />
            </>
        ),
    },
    {
        name: "60-header-task",
        detail: "A task's header: Share, then who is here",
        render: () => taskWindow(ROW.task, { header: chatHeader }),
    },
    {
        name: "61-header-channel",
        detail: "A channel's header",
        render: () => (
            <Window active={ROW.general}>
                <Channel channel={snapshotOf(ID.general, GENERAL)} header={chatHeader} />
            </Window>
        ),
    },
    {
        name: "62-header-dm",
        detail: "A direct message's header",
        render: () => (
            <Window active={ROW.dm}>
                <Channel channel={snapshotOf(ID.dm, DM)} header={chatHeader} />
            </Window>
        ),
    },
    {
        name: "63-header-bot",
        detail: "A bot's header, with Share as every chat has it",
        render: () => (
            <Window active={ROW.bot}>
                <Agent entries={BOT_CHAT} header={chatHeader} title="Release Bot" />
            </Window>
        ),
    },
    {
        name: "23-appended-task",
        detail: "The task opened with the link after its draft",
        render: () => (
            <Window active={ROW.task}>
                <Agent draft={APPENDED} entries={TASK_CHAT} title="Fix login crash" />
            </Window>
        ),
    },
    {
        name: "24-appended-bot",
        detail: "The bot opened with the link after its draft",
        render: () => (
            <Window active={ROW.bot}>
                <Agent draft={APPENDED} entries={BOT_CHAT} title="Release Bot" />
            </Window>
        ),
    },
    {
        name: "25-appended-channel",
        detail: "#general opened with the link after its draft",
        render: () => generalWindow(GENERAL.slice(0, 2), APPENDED),
    },
    {
        name: "26-appended-dm",
        detail: "Ann Lee's direct message opened with the link after its draft",
        render: () => (
            <Window active={ROW.dm}>
                <Channel channel={snapshotOf(ID.dm, DM, APPENDED)} />
            </Window>
        ),
    },
    ...CARDS.map(
        (card): Screen => ({
            name: card.name,
            detail: "The server's card for the link",
            render: () => (
                <Window active={ROW.general}>
                    <Channel
                        channel={snapshotOf(ID.general, [
                            GENERAL[0]!,
                            { author: ID.ann, text: card.text },
                        ])}
                        previews={card.previews}
                    />
                </Window>
            ),
        }),
    ),
    {
        name: "42-card-in-agent-message",
        detail: "The server's card in an agent's message",
        render: () => (
            <Window active={ROW.task}>
                <Agent
                    entries={AGENT_CARD}
                    previews={happy(AGENT_CARD_LINK, {
                        type: "artifact",
                        title: "Q4 report",
                        subtitle: "Artifact · PDF",
                        image: { url: PICTURES.reportCover, width: 1600, height: 900 },
                    })}
                    title="Fix login crash"
                />
            </Window>
        ),
    },
];

/** A screen alone over the whole window, as a capture takes it. */
function Alone(props: { screen: Screen }) {
    return (
        <div
            data-share-screen={props.screen.name}
            style={{
                position: "fixed",
                inset: 0,
                zIndex: 2_147_483_000,
                display: "flex",
                background: "var(--surface)",
            }}
        >
            {props.screen.render()}
        </div>
    );
}

export function ShareUiPage() {
    const only = new URLSearchParams(location.search).get("screen");
    const alone = only === null ? undefined : SCREENS.find((screen) => screen.name === only);
    if (alone) return <Alone screen={alone} />;
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Every way to share on Desktop, on the fixture iOS and Android use: where Share appears, the Share sheet and Send to…, a chat with the link written after its draft, and the server's cards for Happy links."
            title="Share anything"
            width={1368}
        >
            {SCREENS.map((screen) => (
                <FullScreenSpecimen
                    detail={screen.detail}
                    key={screen.name}
                    label={screen.name}
                    number={screen.name.slice(0, 2)}
                    screen={screen.name}
                    window={WINDOW}
                >
                    <div style={{ display: "flex", flex: 1, transform: "translateZ(0)" }}>
                        {screen.render()}
                    </div>
                </FullScreenSpecimen>
            ))}
        </ComponentPage>
    );
}
