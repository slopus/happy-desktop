import { t } from "happy-desktop-i18n";
import { use, useSyncExternalStore } from "react";
import type {
    HappyAgentClockStore,
    HappyAgentHandbookComparison,
    HappyAgentHandbookDraftSnapshot,
    HappyAgentHandbookDraftStore,
    HappyAgentHandbookFolderId,
    HappyAgentHandbookHistoryEntry,
    HappyAgentHandbookHistorySnapshot,
    HappyAgentHandbookHistoryStore,
    HappyAgentHandbookItem,
    HappyAgentHandbookItemId,
    HappyAgentHandbookMetadataChange,
    HappyAgentHandbookReviewItem,
    HappyAgentHandbookStore,
    HappyAgentSessionListSnapshot,
    HappyAgentTeamRoster,
    HappyAgentWorkspaceStore,
    Loadable,
} from "happy-desktop-state";
import {
    happyAgentHandbookAccessOf,
    happyAgentHandbookApplicable,
    happyAgentHandbookSecurityHeld,
    happyAgentHandbookSecurityLocked,
} from "happy-desktop-state";
import {
    HappyAgentHandbookHeader,
    HappyAgentHandbookPage,
    handbookPath,
    handbookTreeOf,
    localAgoTime,
    localClockTime,
    localDayTime,
    type DocumentEditorUser,
    type HappyAgentHandbookComparisonView,
    type HappyAgentHandbookEditorContent,
    type HappyAgentHandbookEditorProps,
    type HappyAgentHandbookFolderDialogProps,
    type HappyAgentHandbookPageProps,
    type HappyAgentHandbookHistoryPanelProps,
    type HappyAgentHandbookHistoryRow,
    type HappyAgentHandbookMetadataChangeView,
    type HappyAgentHandbookPerson,
    type HappyAgentHandbookReviewEntry,
    type HappyAgentHandbookReviewSheetProps,
} from "happy-desktop-ui";
import { botFace, taskFace } from "../agentFaces";
import { messageReferenceEntities } from "../messageReferences";
import { WindowPlaceContext, windowPlaceHold } from "../windowPlace";

/** Stands in for the draft and history stores while no item asks for one, so hooks stay unconditional. */
const DRAFT_NONE_SNAPSHOT: HappyAgentHandbookDraftSnapshot = {
    itemId: "" as HappyAgentHandbookItemId,
    status: "missing",
};
const DRAFT_NONE: HappyAgentHandbookDraftStore = {
    get: () => DRAFT_NONE_SNAPSHOT,
    subscribe: () => () => undefined,
    presenceUpdate: () => undefined,
    pointerPressUpdate: () => undefined,
    viewUpdate: () => undefined,
    [Symbol.dispose]: () => undefined,
};
const HISTORY_NONE_SNAPSHOT: HappyAgentHandbookHistorySnapshot = {
    itemId: "" as HappyAgentHandbookItemId,
    status: "loading",
    entries: [],
    more: false,
    loadingMore: false,
    expanded: new Map(),
};
const HISTORY_NONE: HappyAgentHandbookHistoryStore = {
    get: () => HISTORY_NONE_SNAPSHOT,
    subscribe: () => () => undefined,
    sessionsMore: () => undefined,
    entryToggle: () => undefined,
    entryRestore: () => undefined,
    [Symbol.dispose]: () => undefined,
};

function metadataLabels(): Record<HappyAgentHandbookMetadataChange["field"], string> {
    const words = t().app.handbook;
    return {
        title: words.title,
        description: t().common.word.description,
        alwaysInContext: words.alwaysInContext,
        security: words.security,
    };
}

/** A member by the name the team knows them by, the reader as "You". */
function personOf(
    team: HappyAgentTeamRoster | undefined,
    userId: string,
): HappyAgentHandbookPerson {
    if (userId === team?.viewerId) {
        const self = team.members.find((member) => member.id === userId);
        return {
            id: userId,
            userId,
            name: t().app.who.you,
            ...(self?.imageUrl ? { imageUrl: self.imageUrl } : {}),
        };
    }
    const member = team?.members.find((entry) => entry.id === userId);
    return {
        id: userId,
        userId,
        name: member?.name ?? t().app.who.aPerson,
        ...(member?.imageUrl ? { imageUrl: member.imageUrl } : {}),
    };
}

/**
 * An agent by the name and face the window knows it by: its bot's, its
 * task's, or its conversation's title on the placeholder its ID picks, as
 * the feed draws an agent. One this window does not list is "An agent".
 */
function agentOf(
    list: HappyAgentSessionListSnapshot | undefined,
    agentId: string,
): HappyAgentHandbookPerson {
    const bot = list?.bots.find((entry) => entry.conversation.id === agentId);
    if (bot) return { id: agentId, kind: "agent", name: bot.name, ...botFace(bot) };
    const task = list?.tasks.find((entry) => entry.conversation.id === agentId);
    if (task) {
        const face = taskFace(task);
        return {
            id: agentId,
            kind: "agent",
            name: task.name,
            ...(face.imageUrl === undefined ? {} : { imageUrl: face.imageUrl }),
            ...(face.imageTile === undefined ? {} : { imageTile: face.imageTile }),
            ...(face.placeholderSeed === undefined
                ? {}
                : { placeholderSeed: face.placeholderSeed }),
            ...(face.grayscale === undefined ? {} : { grayscale: face.grayscale }),
        };
    }
    const title = messageReferenceEntities(list).agents.get(agentId)?.label;
    return {
        id: agentId,
        kind: "agent",
        name: title ?? t().app.who.anAgent,
        placeholderSeed: agentId,
    };
}

function comparisonView(
    comparison: Loadable<HappyAgentHandbookComparison> | undefined,
): HappyAgentHandbookComparisonView {
    if (comparison?.type === "ready")
        return { kind: "ready", before: comparison.value.before, after: comparison.value.after };
    if (comparison?.type === "error") return { kind: "error", message: comparison.error.message };
    return { kind: "loading" };
}

function metadataValue(value: string | boolean): string {
    if (typeof value === "boolean") return value ? t().common.state.on : t().common.state.off;
    return value === "" ? t().app.handbook.empty : value;
}

/**
 * The team's handbook on one Happy Cloud server: its items, the one the
 * address opens with its live draft and history, and the apply review. Each
 * part stays current on its own from the server's handbook events.
 *
 * It is a page of the window, a tab like any other: its header names the
 * handbook on its home, and on an open page the path `Handbook › folders ›
 * page` with the page's own controls. Every page opened is an address, so
 * the window's Back and Forward walk them.
 */
export function HappyAgentHandbookSurface(props: {
    readonly handbook: HappyAgentHandbookStore;
    /** The page the address opens; the home when none is named. */
    readonly itemId?: string;
    readonly clock: HappyAgentClockStore;
    /** Names whose edits these are; without it they are "A person". */
    readonly team?: HappyAgentTeamRoster;
    /** Names and pictures the agents that write in drafts, as the sidebar lists them. */
    readonly workspace: HappyAgentWorkspaceStore;
    /** The reader as everyone else in a draft sees their caret. */
    readonly user: DocumentEditorUser;
    onItemOpen(itemId?: string): void;
}) {
    const handbook = props.handbook;
    const windowPlace = use(WindowPlaceContext);
    const snapshot = useSyncExternalStore(handbook.subscribe, handbook.get, handbook.get);
    const now = useSyncExternalStore(props.clock.subscribe, props.clock.get, props.clock.get);
    const team = props.team;
    const workspace = useSyncExternalStore(
        props.workspace.subscribe,
        props.workspace.get,
        props.workspace.get,
    );
    const list = workspace.list;
    const people = (userIds: readonly string[]) => userIds.map((userId) => personOf(team, userId));
    /** People and the agents that wrote for them, agents after the people. */
    const editors = (userIds: readonly string[], agentIds: readonly string[]) => [
        ...people(userIds),
        ...agentIds.map((agentId) => agentOf(list, agentId)),
    ];
    const selected: HappyAgentHandbookItem | undefined =
        props.itemId === undefined
            ? undefined
            : snapshot.items.find((item) => item.id === props.itemId);
    const folders = snapshot.folders.map((folder) => ({
        id: folder.id,
        parentId: folder.parentId,
        name: folder.name,
        icon: folder.icon,
        private: folder.private,
    }));
    /** A security document the reader could apply, but for being one: only an owner can. */
    const ownerApplies = (item: HappyAgentHandbookItem): boolean =>
        snapshot.securityPages &&
        happyAgentHandbookSecurityHeld(item) &&
        !happyAgentHandbookApplicable(snapshot.access, item);
    const items = snapshot.items.map((item) => ({
        id: item.id,
        title: snapshot.edits.get(item.id)?.title ?? item.title,
        description: snapshot.edits.get(item.id)?.description ?? item.description,
        folderId: item.folderId,
        alwaysInContext: snapshot.edits.get(item.id)?.alwaysInContext ?? item.alwaysInContext,
        pending: item.pending,
        revision: item.applied?.revision ?? null,
        pendingPeople: editors(item.pendingUserIds, item.pendingAgentIds),
        private: item.private,
        security: snapshot.edits.get(item.id)?.security ?? item.security,
        ownerApplies: ownerApplies(item),
    }));
    const tree = handbookTreeOf(folders, items);
    const draftStore = selected ? handbook.draft(selected.id) : DRAFT_NONE;
    const draft = useSyncExternalStore(draftStore.subscribe, draftStore.get, draftStore.get);
    const historyStore =
        selected && snapshot.historyOpen ? handbook.history(selected.id) : HISTORY_NONE;
    const history = useSyncExternalStore(
        historyStore.subscribe,
        historyStore.get,
        historyStore.get,
    );
    const canEdit = snapshot.access.edit;
    const canApply = snapshot.access.apply;
    // In the reader's private tree every tool is theirs, whatever their role.
    const pageAccess = happyAgentHandbookAccessOf(snapshot.access, selected);

    const editor = ((): HappyAgentHandbookEditorProps | undefined => {
        if (!selected) return undefined;
        const edit = snapshot.edits.get(selected.id);
        const content = ((): HappyAgentHandbookEditorContent => {
            if (draft.status !== "live") return { kind: draft.status };
            return {
                kind: "live",
                ydoc: draft.ydoc,
                user: props.user,
                presence: draft.presence,
                onPresence: draftStore.presenceUpdate,
                onPointerPress: draftStore.pointerPressUpdate,
                sync: draft.sync,
                ...(draft.failure === undefined ? {} : { failure: draft.failure.message }),
            };
        })();
        const itemId = selected.id;
        const securityLocked = happyAgentHandbookSecurityLocked(snapshot.access, selected);
        return {
            itemId,
            // The draft's first heading is the title, as everyone writing sees it now.
            title:
                (draft.status === "live" ? draft.heading : undefined) ??
                edit?.title ??
                selected.title,
            description: edit?.description ?? selected.description,
            alwaysInContext: edit?.alwaysInContext ?? selected.alwaysInContext,
            revision: selected.applied?.revision ?? null,
            pending: selected.pending,
            pendingPeople: editors(selected.pendingUserIds, selected.pendingAgentIds),
            editedLabel: t().app.handbook.edited({ when: localAgoTime(selected.updatedAt, now) }),
            ...(edit?.error === undefined ? {} : { metadataError: edit.error.message }),
            canEdit: pageAccess.edit,
            canApply: pageAccess.apply,
            ...(snapshot.securityPages
                ? {
                      security: {
                          value: edit?.security ?? selected.security,
                          ...(securityLocked === undefined ? {} : { locked: securityLocked }),
                          onChange: (value: boolean) => handbook.securityUpdate(itemId, value),
                      },
                      ownerApplies: ownerApplies(selected),
                  }
                : {}),
            private: selected.private,
            content,
            historyOpen: snapshot.historyOpen,
            ...(draft.status === "live"
                ? {
                      view: draft.view,
                      onViewChange: draftStore.viewUpdate,
                      ...(draft.comparison === undefined
                          ? {}
                          : { comparison: comparisonView(draft.comparison) }),
                  }
                : {}),
            onDescriptionChange: (value) => handbook.descriptionUpdate(itemId, value),
            onAlwaysInContextChange: (value) => handbook.alwaysInContextUpdate(itemId, value),
            onHistoryToggle: handbook.historyToggle,
            onApply: () => handbook.reviewOpen([itemId]),
            onDiscard: () => handbook.itemDiscard(itemId),
            onMove: () => handbook.moveOpen({ kind: "item", itemId }),
            onHandbookOpen: () => props.onItemOpen(),
            breadcrumb: handbookPath(tree, selected.folderId),
            onRemove: () => {
                const stillHere = windowPlaceHold(windowPlace);
                void handbook.itemRemove(itemId).then((removed) => {
                    if (removed && stillHere()) props.onItemOpen();
                });
            },
        };
    })();

    const historyPanel = ((): HappyAgentHandbookHistoryPanelProps | undefined => {
        if (!selected || !snapshot.historyOpen) return undefined;
        const appliedRevision = selected.applied?.revision ?? null;
        const row = (entry: HappyAgentHandbookHistoryEntry): HappyAgentHandbookHistoryRow => {
            if (entry.kind === "revision") {
                const revision = entry.revision;
                return {
                    kind: "revision",
                    key: entry.key,
                    revision: revision.revision,
                    appliedBy: personOf(team, revision.appliedBy),
                    when: localAgoTime(revision.appliedAt, now),
                    ...(revision.note === null ? {} : { note: revision.note }),
                    contributors: editors(revision.contributors, revision.contributorAgentIds),
                    current: revision.revision === appliedRevision,
                    security: revision.security,
                    // The first revision has nothing before it; a new security page is marked by its badge.
                    ...(entry.securityBefore === null || entry.securityBefore === revision.security
                        ? {}
                        : {
                              metadata: [
                                  {
                                      label: metadataLabels().security,
                                      from: metadataValue(entry.securityBefore),
                                      to: metadataValue(revision.security),
                                  },
                              ],
                          }),
                };
            }
            const session = entry.session;
            const actor = session.actor;
            const person = actor.userId === null ? undefined : personOf(team, actor.userId);
            // An agent's session is the agent's, written for its person: "Joy edited for Kirill".
            const author: HappyAgentHandbookPerson =
                actor.agentId === null
                    ? (person ?? { id: entry.key, name: "Someone" })
                    : agentOf(list, actor.agentId);
            const forPerson = actor.agentId === null ? undefined : person;
            const start = localDayTime(session.startedAt, now);
            const sameMinute =
                localClockTime(session.startedAt) === localClockTime(session.endedAt);
            return {
                kind: "session",
                key: entry.key,
                author,
                ...(forPerson === undefined ? {} : { forPerson }),
                when: sameMinute ? start : `${start}–${localClockTime(session.endedAt)}`,
                changes: session.changes,
            };
        };
        return {
            status: history.status,
            ...(history.error === undefined ? {} : { error: history.error.message }),
            rows: history.entries.map(row),
            expanded: new Map(
                [...history.expanded].map(([key, comparison]) => [key, comparisonView(comparison)]),
            ),
            more: history.more,
            loadingMore: history.loadingMore,
            ...(history.restoring === undefined ? {} : { restoring: history.restoring }),
            ...(history.restoreError === undefined
                ? {}
                : { restoreError: history.restoreError.message }),
            canEdit: pageAccess.edit,
            onToggle: historyStore.entryToggle,
            onRestore: historyStore.entryRestore,
            onMore: historyStore.sessionsMore,
            onClose: handbook.historyToggle,
        };
    })();

    const review = ((): HappyAgentHandbookReviewSheetProps | undefined => {
        const open = snapshot.review;
        if (!open) return undefined;
        const entry = (item: HappyAgentHandbookReviewItem): HappyAgentHandbookReviewEntry => ({
            id: item.itemId,
            title: item.title,
            revision: item.applied?.revision ?? null,
            security: snapshot.items.find((entry) => entry.id === item.itemId)?.security === true,
            contributors: editors(item.contributorIds, item.contributorAgentIds),
            metadata:
                item.metadata.type === "ready"
                    ? {
                          kind: "ready",
                          changes: item.metadata.value.map(
                              (change): HappyAgentHandbookMetadataChangeView => ({
                                  label: metadataLabels()[change.field],
                                  from: metadataValue(change.from),
                                  to: metadataValue(change.to),
                              }),
                          ),
                      }
                    : item.metadata.type === "error"
                      ? { kind: "error", message: item.metadata.error.message }
                      : { kind: "loading" },
            comparison: comparisonView(item.comparison),
            editing: people(item.editingUserIds),
            changedSinceOpened: item.changedSinceOpened,
        });
        return {
            entries: open.items.map(entry),
            note: open.note,
            applying: open.applying,
            ...(open.error === undefined ? {} : { error: open.error.message }),
            withheld: open.withheld.map(
                (itemId) =>
                    snapshot.edits.get(itemId)?.title ??
                    snapshot.items.find((item) => item.id === itemId)?.title ??
                    "",
            ),
            onNoteChange: handbook.reviewNoteUpdate,
            onApply: handbook.reviewSubmit,
            onClose: handbook.reviewClose,
        };
    })();

    const folderEdit = snapshot.folderEdit;
    const folderDialog = ((): HappyAgentHandbookFolderDialogProps | undefined => {
        if (!folderEdit) return undefined;
        const target = folderEdit.target;
        const parentId =
            target.kind === "create"
                ? target.parentId
                : (snapshot.folders.find((folder) => folder.id === target.folderId)?.parentId ??
                  null);
        return {
            mode: target.kind,
            topLevel: parentId === null,
            ...(target.kind === "create" && parentId !== null
                ? { parentPath: handbookPath(tree, parentId).join(" › ") }
                : {}),
            name: folderEdit.name,
            icon: folderEdit.icon,
            saving: folderEdit.saving,
            ...(folderEdit.error === undefined ? {} : { error: folderEdit.error.message }),
            onNameChange: handbook.folderNameUpdate,
            onIconChange: handbook.folderIconUpdate,
            onSubmit: handbook.folderSubmit,
            onClose: handbook.folderEditClose,
        };
    })();

    const moving = snapshot.move;
    const move = ((): HappyAgentHandbookPageProps["move"] => {
        if (!moving) return undefined;
        const target = moving.target;
        const item =
            target.kind === "item"
                ? snapshot.items.find((entry) => entry.id === target.itemId)
                : undefined;
        const folder =
            target.kind === "folder"
                ? snapshot.folders.find((entry) => entry.id === target.folderId)
                : undefined;
        const shown = item
            ? {
                  target: {
                      kind: "item" as const,
                      id: item.id,
                      title: snapshot.edits.get(item.id)?.title ?? item.title,
                      private: item.private,
                  },
                  current: item.folderId,
              }
            : folder
              ? {
                    target: {
                        kind: "folder" as const,
                        id: folder.id,
                        title: folder.name,
                        private: folder.private,
                    },
                    current: folder.parentId,
                }
              : undefined;
        if (!shown) return undefined;
        return {
            ...shown,
            ...(moving.moving === undefined ? {} : { moving: moving.moving }),
            ...(moving.error === undefined ? {} : { error: moving.error.message }),
            onMove: (folderId) =>
                handbook.moveSubmit(folderId as HappyAgentHandbookFolderId | null),
            onClose: handbook.moveClose,
        };
    })();

    const asFolder = (folderId: string) => folderId as HappyAgentHandbookFolderId;
    const folderCreate = (parentId: string | null) =>
        handbook.folderCreateOpen(parentId === null ? null : asFolder(parentId));
    // A refusal stands in the page's failure banner.
    const itemCreate = (folderId: string | null) => {
        const stillHere = windowPlaceHold(windowPlace);
        void handbook
            .itemCreate(t().app.references.untitled, folderId === null ? null : asFolder(folderId))
            .then(
                (itemId) => {
                    if (stillHere()) props.onItemOpen(itemId);
                },
                () => undefined,
            );
    };
    return (
        <HappyAgentHandbookPage
            header={
                <HappyAgentHandbookHeader
                    canEdit={canEdit}
                    {...(editor ? { editor } : {})}
                    onFolderCreate={folderCreate}
                    onHome={() => props.onItemOpen()}
                    onItemCreate={itemCreate}
                    {...(editor && selected
                        ? {
                              page: {
                                  title: editor.title,
                                  // A private page's first step is the reader's private folder.
                                  path: (editor.breadcrumb ?? []).map((label, index) => ({
                                      label,
                                      ...(selected.private && index === 0
                                          ? { icon: "lock" as const }
                                          : {}),
                                  })),
                              },
                          }
                        : {
                              subtitle: t().content.handbook.pages({
                                  count: snapshot.items.length,
                              }),
                          })}
                />
            }
            canApply={canApply}
            canEdit={canEdit}
            {...(editor ? { editor } : {})}
            {...(snapshot.error === undefined ? {} : { error: snapshot.error.message })}
            {...(snapshot.failure === undefined ? {} : { failure: snapshot.failure.message })}
            {...(folderDialog ? { folderDialog } : {})}
            folders={folders}
            {...(historyPanel ? { history: historyPanel } : {})}
            items={items}
            {...(move ? { move } : {})}
            onFailureDismiss={handbook.failureDismiss}
            onFolderCreate={folderCreate}
            onFolderDelete={(folderId) => handbook.folderDelete(asFolder(folderId))}
            onFolderEdit={(folderId) => handbook.folderEditOpen(asFolder(folderId))}
            onFolderMove={(folderId) =>
                handbook.moveOpen({ kind: "folder", folderId: asFolder(folderId) })
            }
            onHome={() => props.onItemOpen()}
            onItemCreate={itemCreate}
            onItemSelect={props.onItemOpen}
            onSearchChange={handbook.searchUpdate}
            agentDraftsOnly={snapshot.agentDraftsOnly}
            onAgentDraftsOnlyChange={handbook.agentDraftsOnlyUpdate}
            {...(review ? { review } : {})}
            search={snapshot.search}
            {...(selected ? { selectedId: selected.id } : {})}
            status={snapshot.status}
        />
    );
}
