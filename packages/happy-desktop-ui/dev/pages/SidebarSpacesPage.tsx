import { useState } from "react";
import {
    Sidebar,
    type SidebarCardTint,
    type SidebarItem,
    type SidebarSection,
} from "../../src/Sidebar";
import { SidebarIconGrid } from "../../src/SidebarIconGrid";
import { SidebarSpaceBar, type SidebarSpaceBarSpace } from "../../src/SidebarSpaceBar";
import { FeedbackFixture } from "../feedbackFixtures";
import { SidebarFooter } from "../../src/SidebarFooter";
import { commandShortcut } from "../../src/keyboardShortcut";
import { ComponentPage, Specimen } from "../kit";

export const componentNumber = "C-408";
const noop = () => undefined;

const icons: SidebarItem[] = [
    {
        id: "chief",
        kind: "agent",
        label: "Chief of Staff",
        initials: "CS",
        placeholderSeed: "chief",
        status: "working",
    },
    { id: "release", kind: "agent", label: "Release coordinator", placeholderSeed: "release" },
    { id: "general", kind: "project", label: "general", icon: "hash", unread: true },
    { id: "qa", kind: "agent", label: "QA tester", placeholderSeed: "qa", status: "working" },
    { id: "growth", kind: "agent", label: "Growth seeker", placeholderSeed: "growth", badge: 2 },
];

const iconsFill: SidebarItem[] = [
    { icon: "inbox", tint: "blue", id: "fill-inbox", kind: "project", label: "Inbox" },
    { icon: "doc", tint: "purple", id: "fill-artifacts", kind: "project", label: "Artifacts" },
    ...icons.map((item) => ({ ...item, id: `fill-${item.id}`, status: undefined })),
];

const avatars: SidebarItem[] = [
    {
        id: "chief-large",
        kind: "agent",
        label: "Chief of Staff",
        placeholderSeed: "chief",
        status: "working",
    },
    {
        id: "support-large",
        kind: "agent",
        label: "Support",
        placeholderSeed: "support",
        unread: true,
    },
    { id: "writer-large", kind: "agent", label: "Writer", placeholderSeed: "writer" },
];

const pinned: SidebarItem[] = [
    { icon: "feed", tint: "red", id: "activity", kind: "project", label: "Activity" },
    { icon: "doc", tint: "purple", id: "artifacts", kind: "project", label: "Artifacts" },
    {
        id: "task-pinned",
        kind: "project",
        label: "Release checklist",
        placeholderSeed: "tp",
        changeStats: { added: 42, deleted: 7 },
    },
];

const recents: SidebarItem[] = [
    {
        id: "draft-0",
        kind: "project",
        label: "New Tab",
        labelPlaceholder: true,
        placeholderSeed: "draft-0",
        meta: "Draft",
        trailingWidth: 32,
    },
    {
        id: "task-1",
        kind: "project",
        label: "Ship the sidebar spaces",
        placeholderSeed: "t1",
        status: "working",
        changeStats: { added: 318, deleted: 96 },
    },
    { id: "dm-anna", kind: "project", label: "Anna", initials: "A", unread: true },
    {
        id: "task-2",
        kind: "project",
        label: "Fix flaky login test",
        placeholderSeed: "t2",
        changeStats: { added: 12, deleted: 3 },
    },
    { id: "random", kind: "project", label: "random", icon: "hash" },
    { id: "space-1", kind: "project", label: "Launch dashboard", icon: "space", tint: "indigo" },
];

const spaces: SidebarSpaceBarSpace[] = [
    { id: "home", name: "Home" },
    { id: "work", name: "Release" },
    { id: "fun", name: "Side projects" },
];

/** Every entry wears the control that takes it out of the sidebar. */
const removable = (item: SidebarItem): SidebarItem => ({
    ...item,
    action: { icon: "close", label: "Remove from sidebar", reveal: "hover" },
});

function moveIn(items: readonly SidebarItem[], moved: SidebarItem, afterId: string | null) {
    const rest = items.filter((item) => item.id !== moved.id);
    const at = afterId === null ? 0 : rest.findIndex((item) => item.id === afterId) + 1;
    return [...rest.slice(0, at), moved, ...rest.slice(at)];
}

type Lists = Readonly<
    Record<"avatars" | "icons" | "pinned" | "later" | "recents", readonly SidebarItem[]>
>;

function SpacesSidebar(props: { readonly spaceId: string }) {
    const [active, setActive] = useState(props.spaceId);
    const [lists, setLists] = useState<Lists>({
        avatars,
        icons,
        pinned,
        later: [],
        recents,
    });
    const [hidden, setHidden] = useState<readonly SidebarItem[]>([]);
    const [drafts, setDrafts] = useState(0);
    const sections: SidebarSection[] = [
        {
            id: "avatars",
            layout: "avatars",
            acceptsDrops: lists.avatars.length < 3,
            items: lists.avatars.map(removable),
        },
        { id: "icons", layout: "icons", acceptsDrops: true, items: lists.icons.map(removable) },
        { id: "pinned", acceptsDrops: true, items: lists.pinned.map(removable) },
        // An empty pinned list: drawn as nothing, still a place to drop a row.
        { id: "later", acceptsDrops: true, items: lists.later.map(removable) },
        { id: "recents", acceptsDrops: true, items: lists.recents.map(removable) },
    ];
    const take = (id: string): SidebarItem | undefined =>
        [
            ...lists.avatars,
            ...lists.icons,
            ...lists.pinned,
            ...lists.later,
            ...lists.recents,
            ...hidden,
        ].find((item) => item.id === id);
    const without = (id: string): Lists => ({
        avatars: lists.avatars.filter((item) => item.id !== id),
        icons: lists.icons.filter((item) => item.id !== id),
        pinned: lists.pinned.filter((item) => item.id !== id),
        later: lists.later.filter((item) => item.id !== id),
        recents: lists.recents.filter((item) => item.id !== id),
    });
    return (
        <Sidebar
            activeItemId="task-1"
            brand={false}
            composeBeforeSectionId="recents"
            rowSize="roomy"
            composeLabel="New Tab"
            composeShortcut={commandShortcut("n")}
            footer={
                <SidebarFooter
                    feedback={<FeedbackFixture />}
                    onSettingsOpen={noop}
                    theme={{ appearance: "light", mode: "system", onModeSelect: noop }}
                />
            }
            itemDragAcrossSections
            onCompose={() => {
                // A new thread, draft first, lands on top of the recents.
                const id = `draft-${String(drafts + 1)}`;
                setDrafts(drafts + 1);
                setLists({
                    ...lists,
                    recents: [
                        {
                            id,
                            kind: "project",
                            label: "New Tab",
                            labelPlaceholder: true,
                            placeholderSeed: id,
                            meta: "Draft",
                            trailingWidth: 32,
                        },
                        ...lists.recents,
                    ],
                });
            }}
            onItemAction={(id) => {
                const item = take(id);
                if (!item) return;
                setLists(without(id));
                setHidden([...hidden.filter((entry) => entry.id !== id), item]);
            }}
            searchField={{
                placeholder: "Search",
                shortcut: commandShortcut("k"),
                extraItems: hidden,
                onSearchEverywhere: noop,
            }}
            onItemReorder={(sectionId, move) => {
                const moved = take(move.id);
                if (!moved) return;
                const key = sectionId as keyof Lists;
                const next = without(move.id);
                setHidden(hidden.filter((entry) => entry.id !== move.id));
                setLists({ ...next, [key]: moveIn(next[key], moved, move.afterId) });
            }}
            onItemSelect={(id) => {
                // Opening an entry taken out of the sidebar brings it back on top.
                const item = hidden.find((entry) => entry.id === id);
                if (!item) return;
                setHidden(hidden.filter((entry) => entry.id !== id));
                setLists({ ...lists, recents: [item, ...lists.recents] });
            }}
            onSpaceSwipe={(direction) => {
                const index = spaces.findIndex((entry) => entry.id === active);
                const next = spaces[index + direction];
                if (next) setActive(next.id);
            }}
            sections={sections}
            spaceBar={
                <SidebarSpaceBar
                    activeId={active}
                    createItems={[{ kind: "item", id: "space", label: "New space", icon: "plus" }]}
                    onActivate={setActive}
                    onCreateSelect={noop}
                    onRename={noop}
                    onSpaceMenuSelect={noop}
                    spaceMenuItems={[
                        { kind: "item", id: "list", label: "Add pinned list", icon: "list" },
                        { kind: "item", id: "icons", label: "Add pinned icons", icon: "pin" },
                        {
                            kind: "item",
                            id: "avatars",
                            label: "Add large bot avatars",
                            icon: "pin",
                        },
                    ]}
                    spaces={spaces}
                />
            }
            style={{ height: "100%", width: "100%" }}
        />
    );
}

const splitChecklist: SidebarItem = {
    id: "split-checklist",
    kind: "project",
    label: "Release checklist",
    placeholderSeed: "tp",
};
const splitAnna: SidebarItem = {
    id: "split-anna",
    kind: "project",
    label: "Anna",
    initials: "A",
    unread: true,
};
const splitBuild: SidebarItem = {
    id: "split-build",
    kind: "project",
    label: "Ship the sidebar spaces",
    placeholderSeed: "t1",
    status: "working",
};
const splitDashboard: SidebarItem = {
    id: "split-dashboard",
    kind: "project",
    label: "Launch dashboard",
    icon: "space",
    tint: "indigo",
};
const splitRest: readonly SidebarItem[] = [
    { id: "split-login", kind: "project", label: "Fix flaky login test", placeholderSeed: "t2" },
    { id: "split-random", kind: "project", label: "random", icon: "hash" },
    { id: "split-notes", kind: "project", label: "Release notes draft", placeholderSeed: "t3" },
];

/** Two entries as one row, named by the two it joins so either order is the same row. */
function splitOf(leading: SidebarItem, trailing: SidebarItem): SidebarItem {
    return {
        id: `split:${[leading.id, trailing.id].sort().join("+")}`,
        kind: "split",
        label: `${leading.label}, ${trailing.label}`,
        halves: [removable(leading), removable(trailing)],
    };
}

/** A list whose rows join into splits, come apart and move, as the app's do. */
function SplitSidebar(props: { readonly focusedHalfId?: string }) {
    const [rows, setRows] = useState<readonly SidebarItem[]>([
        splitOf(splitChecklist, splitAnna),
        splitOf(splitBuild, splitDashboard),
        ...splitRest.map(removable),
    ]);
    const [openId, setOpenId] = useState(props.focusedHalfId ?? "split-login");
    const entryOf = (id: string): SidebarItem | undefined =>
        rows.flatMap((row) => [row, ...(row.halves ?? [])]).find((row) => row.id === id);
    /** The rows without one entry; the half it leaves takes the split's place. */
    const without = (id: string): readonly SidebarItem[] =>
        rows.flatMap((row) => {
            if (row.id === id) return [];
            const other = row.halves?.some((half) => half.id === id)
                ? row.halves.find((half) => half.id !== id)
                : undefined;
            return [other ?? row];
        });
    return (
        <Sidebar
            activeItemId={
                rows.find((row) => row.halves?.some((half) => half.id === openId))?.id ?? openId
            }
            brand={false}
            itemDragAcrossSections
            itemMenuItems={(item) =>
                item.kind === "split" || rows.some((row) => row.halves?.includes(item))
                    ? [
                          { kind: "item", id: "separate", label: "Separate tabs", icon: "unlink" },
                          { kind: "item", id: "swap", label: "Swap sides", icon: "swap" },
                      ]
                    : []
            }
            keyboardNavigation
            onItemAction={(id) => setRows(without(id))}
            onItemMenuSelect={(item, actionId) =>
                setRows(
                    rows.flatMap((row) => {
                        if (!row.halves || (row.id !== item.id && !row.halves.includes(item)))
                            return [row];
                        const [leading, trailing] = row.halves;
                        return actionId === "swap"
                            ? [splitOf(trailing, leading)]
                            : [leading, trailing];
                    }),
                )
            }
            onItemReorder={(_, move) => {
                const moved = entryOf(move.id);
                const joined = rows.find((row) => row.halves?.some((half) => half.id === move.id));
                const left = joined?.halves?.find((half) => half.id !== move.id);
                const afterId = left && move.afterId === joined?.id ? left.id : move.afterId;
                if (moved) setRows(moveIn(without(move.id), moved, afterId));
            }}
            onItemSelect={(id) => setOpenId(entryOf(id)?.halves?.[0].id ?? id)}
            onItemSplit={(id, ontoId, side) => {
                const moved = entryOf(id);
                if (!moved) return;
                setRows(
                    without(id).map((row) =>
                        row.id === ontoId
                            ? side === "leading"
                                ? splitOf(moved, row)
                                : splitOf(row, moved)
                            : row,
                    ),
                );
            }}
            rowSize="roomy"
            sections={[
                {
                    id: "rows",
                    acceptsDrops: true,
                    items: rows.map((row) =>
                        row.halves?.some((half) => half.id === openId)
                            ? { ...row, focusedHalfId: openId }
                            : row,
                    ),
                },
            ]}
            style={{ height: "100%", width: "100%" }}
        />
    );
}

const folderPicture = new URL("../assets/cloud-web-server-picture.webp", import.meta.url).href;

interface BlueprintFolder {
    readonly id: string;
    readonly name: string;
    /** The picture the folder was given; without one it draws no icon. */
    readonly imageUrl?: string;
    /** Says it wears an icon, art or an emoji. */
    readonly imageTile?: SidebarItem["imageTile"];
    /** The tint of its card; neutral without one. */
    readonly tint?: SidebarCardTint;
    readonly items: readonly SidebarItem[];
    /** Someone shared it with the reader, who has not opened it since. */
    readonly sharedBy?: string;
}

/**
 * Folders among rows, as the app draws them: a folder's row and its items on
 * one card. Tap a folder to fold it; hold a row over a folder's row to put it
 * in, drag inside to reorder, past the folder's rows to take it out.
 */
function FolderSidebar(props: { readonly folded?: readonly string[] }) {
    // The top-level entries in order: a folder with its items, or a row of its own.
    const [entries, setEntries] = useState<readonly (BlueprintFolder | SidebarItem)[]>([
        {
            id: "folder:launch",
            name: "Launch",
            imageUrl: folderPicture,
            items: [splitChecklist, splitDashboard].map(removable),
        },
        {
            id: "folder:people",
            name: "People",
            tint: "teal",
            items: [splitAnna, splitBuild].map(removable),
            sharedBy: "Anna",
        },
        {
            id: "folder:party",
            name: "Party",
            imageTile: { emoji: "🎉" },
            items: [],
        },
        ...splitRest.map(removable),
    ]);
    const [folded, setFolded] = useState<ReadonlySet<string>>(new Set(props.folded));
    const folderOf = (entry: BlueprintFolder | SidebarItem): BlueprintFolder | undefined =>
        "items" in entry ? entry : undefined;
    const rows: SidebarItem[] = entries.flatMap((entry): SidebarItem[] => {
        const folder = folderOf(entry);
        if (!folder) return [entry as SidebarItem];
        return [
            {
                id: folder.id,
                kind: "folder",
                label: folder.name,
                ...(folder.imageUrl || folder.imageTile
                    ? { imageUrl: folder.imageUrl, imageTile: folder.imageTile }
                    : { iconless: true }),
                ...(folder.tint ? { cardTint: folder.tint } : {}),
                ...(folded.has(folder.id) ? { collapsed: true } : {}),
                ...(folder.sharedBy
                    ? {
                          unread: true,
                          tag: "New",
                          mark: { icon: "users", label: `Shared by ${folder.sharedBy}` },
                      }
                    : {}),
                action: { icon: "close", label: "Remove from sidebar", reveal: "hover" },
            },
            ...folder.items.map((item) => ({ ...item, depth: 1 })),
        ];
    });
    const entryOf = (id: string): BlueprintFolder | SidebarItem | undefined =>
        entries
            .flatMap((entry) => [entry, ...(folderOf(entry)?.items ?? [])])
            .find((entry) => entry.id === id);
    /** The entries with `id` taken out, wherever it stood. */
    const without = (id: string) =>
        entries.flatMap((entry) => {
            if (entry.id === id) return [];
            const folder = folderOf(entry);
            return folder
                ? [{ ...folder, items: folder.items.filter((item) => item.id !== id) }]
                : [entry];
        });
    const toggle = (id: string) =>
        setFolded((was) => {
            const next = new Set(was);
            if (!next.delete(id)) next.add(id);
            return next;
        });
    return (
        <Sidebar
            activeItemId="split-login"
            brand={false}
            folderItemsLeave
            itemDragAcrossSections
            keyboardNavigation
            onItemCollapseToggle={toggle}
            onItemDropInto={(id, folderId) => {
                const moved = entryOf(id);
                if (!moved || folderOf(moved)) return;
                setEntries(
                    without(id).map((entry) => {
                        const folder = folderOf(entry);
                        return folder && folder.id === folderId
                            ? { ...folder, items: [...folder.items, moved as SidebarItem] }
                            : entry;
                    }),
                );
            }}
            onItemReorder={(_, move) => {
                const moved = entryOf(move.id);
                if (!moved) return;
                // Along inside its folder, or anywhere among the top-level entries.
                if (move.parentId !== undefined) {
                    setEntries(
                        entries.map((entry) => {
                            const folder = folderOf(entry);
                            return folder && folder.id === move.parentId
                                ? {
                                      ...folder,
                                      items: moveIn(
                                          folder.items,
                                          moved as SidebarItem,
                                          move.afterId,
                                      ),
                                  }
                                : entry;
                        }),
                    );
                    return;
                }
                const rest = without(move.id);
                const at =
                    move.afterId === null
                        ? 0
                        : rest.findIndex((entry) => entry.id === move.afterId) + 1;
                setEntries([...rest.slice(0, at), moved, ...rest.slice(at)]);
            }}
            onItemSelect={(id) => {
                if (entries.some((entry) => folderOf(entry)?.id === id)) toggle(id);
            }}
            rowSize="roomy"
            sections={[{ id: "rows", acceptsDrops: true, items: rows }]}
            style={{ height: "100%", width: "100%" }}
        />
    );
}

const cardTints: readonly (SidebarCardTint | undefined)[] = [
    undefined,
    "blue",
    "teal",
    "green",
    "orange",
    "red",
    "purple",
];

const cardTintNames = {
    neutral: "Neutral",
    blue: "Blue",
    teal: "Teal",
    green: "Green",
    orange: "Orange",
    red: "Red",
    purple: "Purple",
};

/** One folder among loose rows, in each state its card has to carry. */
function FolderCardSidebar(props: {
    readonly tint?: SidebarCardTint;
    readonly activeItemId?: string;
    readonly folded?: boolean;
    readonly iconless?: boolean;
    readonly long?: boolean;
}) {
    const [folded, setFolded] = useState(props.folded === true);
    const [tint, setTint] = useState(props.tint);
    const folder: SidebarItem = {
        id: "folder:cluster",
        kind: "folder",
        label: props.long ? "Cluster, regions and everything that runs in them" : "Cluster",
        ...(props.iconless ? { iconless: true } : { imageUrl: folderPicture }),
        ...(folded ? { collapsed: true } : {}),
        ...(tint ? { cardTint: tint } : {}),
        action: { icon: "close", label: "Remove from sidebar", reveal: "hover" },
    };
    const held: SidebarItem[] = [
        {
            id: "card-monitoring",
            kind: "project",
            label: props.long
                ? "Production monitoring for every region we run in"
                : "Production Monitoring",
            icon: "terminal",
            tint: "blue",
        },
        {
            id: "card-metrics",
            kind: "project",
            label: "Production metrics",
            icon: "space",
            tint: "purple",
            unread: true,
        },
        {
            id: "card-changes",
            kind: "project",
            label: "Critical Production Changes",
            icon: "check",
            tint: "red",
            changeStats: { added: 7120, deleted: 451 },
        },
    ];
    return (
        <Sidebar
            activeItemId={props.activeItemId ?? ""}
            brand={false}
            keyboardNavigation
            itemMenuItems={(item) =>
                item.id === folder.id
                    ? [
                          { kind: "label", label: "Background" },
                          ...cardTints.map((choice) => ({
                              kind: "item" as const,
                              id: choice ?? "neutral",
                              label: cardTintNames[choice ?? "neutral"],
                              swatch: choice ?? ("gray" as const),
                              checked: choice === tint,
                          })),
                      ]
                    : []
            }
            onItemAction={noop}
            onItemCollapseToggle={() => setFolded(!folded)}
            onItemMenuSelect={(_, actionId) =>
                setTint(cardTints.find((choice) => choice === actionId))
            }
            onItemSelect={(id) => {
                if (id === folder.id) setFolded(!folded);
            }}
            rowSize="roomy"
            sections={[
                {
                    id: "rows",
                    items: [
                        splitRest[0]!,
                        folder,
                        ...held.map((item) => removable({ ...item, depth: 1 })),
                        splitRest[1]!,
                        splitRest[2]!,
                    ],
                },
            ]}
            style={{ height: "100%", width: "100%" }}
        />
    );
}

export function SidebarSpacesPage() {
    return (
        <ComponentPage
            number={componentNumber}
            title="Sidebar spaces"
            summary="Several sidebars a person swipes between: a search field, pinned widgets — rows, icon-only tiles four to a row, or up to three bots as large avatars with their names — then New Tab over an unlabelled list of recents, and one footer holding the strip of spaces and the window’s controls."
        >
            <Specimen
                label="Spaces"
                detail="Drag rows between the pinned list and recents, drag tiles among themselves, type in Search to filter in place, remove an entry with its ✕, click a dot or swipe sideways to switch space."
                number="01"
                stage="surface"
            >
                <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
                    {spaces.map(({ id }) => (
                        <div
                            data-screen={`spaces-${id}`}
                            key={id}
                            style={{
                                display: "flex",
                                flexDirection: "column",
                                width: 288,
                                height: 640,
                            }}
                        >
                            <SpacesSidebar spaceId={id} />
                        </div>
                    ))}
                </div>
            </Specimen>
            <Specimen
                label="Icon tiles"
                detail="The open entry, an unread one and a counted one; large avatars with their names; an empty grid says how to fill it."
                number="02"
                stage="chrome"
            >
                <div style={{ display: "flex", gap: 24 }}>
                    <div style={{ width: 276 }}>
                        <SidebarIconGrid activeItemId="release" items={icons} onSelect={noop} />
                    </div>
                    <div style={{ width: 276 }}>
                        <SidebarIconGrid
                            activeItemId="support-large"
                            items={avatars}
                            large
                            onSelect={noop}
                        />
                    </div>
                    <div style={{ width: 276 }}>
                        <SidebarIconGrid
                            activeItemId=""
                            emptyLabel="Pin entries here with Pin as icon."
                            items={[]}
                            onSelect={noop}
                        />
                    </div>
                </div>
            </Specimen>
            <Specimen
                label="Renaming a tile"
                detail="Rename… edits a large tile's name in place under its face, and a small tile's in a field over the tiles below; Enter keeps it, Escape leaves it."
                number="03"
                stage="chrome"
            >
                <div style={{ display: "flex", gap: 24 }}>
                    <div style={{ width: 276, paddingBottom: 40 }}>
                        <SidebarIconGrid
                            activeItemId="release"
                            items={icons}
                            onSelect={noop}
                            rename={{
                                id: icons[1]!.id,
                                initialValue: icons[1]!.label,
                                onCancel: noop,
                                onSubmit: noop,
                            }}
                        />
                    </div>
                    <div style={{ width: 276 }}>
                        <SidebarIconGrid
                            activeItemId="support-large"
                            items={avatars}
                            large
                            onSelect={noop}
                            rename={{
                                id: avatars[0]!.id,
                                initialValue: avatars[0]!.label,
                                onCancel: noop,
                                onSubmit: noop,
                            }}
                        />
                    </div>
                </div>
            </Specimen>
            <Specimen
                label="Split rows"
                detail="Two entries joined into one row, half its width each. Hold a row over the middle of another and let go to join them, on the side the pointer is over; drag a half out to take it back, or the seam to move the pair. The open pair is selected whole, and the half the keyboard is in a step darker."
                number="04"
                stage="chrome"
            >
                <div style={{ display: "flex", gap: 24 }}>
                    <div
                        data-screen="split-rows"
                        style={{ display: "flex", width: 288, height: 300 }}
                    >
                        <SplitSidebar />
                    </div>
                    <div
                        data-screen="split-rows-open"
                        style={{ display: "flex", width: 288, height: 300 }}
                    >
                        <SplitSidebar focusedHalfId="split-dashboard" />
                    </div>
                </div>
            </Specimen>
            <Specimen
                label="Icon tiles fill their row"
                detail="Up to four to a row. However many a row holds, they share its whole width equally, the last row too; the face keeps its size in the middle."
                number="05"
                stage="chrome"
            >
                <div
                    data-screen="icons-fill"
                    style={{ display: "flex", flexWrap: "wrap", gap: 24 }}
                >
                    {[1, 2, 3, 4, 5, 6].map((count) => (
                        <div data-count={count} key={count} style={{ width: 276 }}>
                            <SidebarIconGrid
                                activeItemId=""
                                items={iconsFill.slice(0, count)}
                                onSelect={noop}
                            />
                        </div>
                    ))}
                </div>
            </Specimen>
            <Specimen
                label="Folders"
                detail="Tabs grouped under one row that travels with them, all on one card. A folder wears the icon it was given, or none; tap it to fold it. Hold a row over a folder's row to put it in, drag inside to reorder, past the folder's rows to take it out."
                number="06"
                stage="chrome"
            >
                <div style={{ display: "flex", gap: 24 }}>
                    <div data-screen="folders" style={{ display: "flex", width: 288, height: 420 }}>
                        <FolderSidebar />
                    </div>
                    <div
                        data-screen="folders-folded"
                        style={{ display: "flex", width: 288, height: 420 }}
                    >
                        <FolderSidebar folded={["folder:people"]} />
                    </div>
                </div>
            </Specimen>
            <Specimen
                label="Folder cards"
                detail="Open, shut, with a row selected, without an icon, and with names too long for a narrow sidebar."
                number="07"
                stage="chrome"
            >
                <div style={{ display: "flex", flexWrap: "wrap", gap: 24 }}>
                    {(
                        [
                            ["expanded", {}, 288],
                            ["collapsed", { folded: true }, 288],
                            ["selected", { activeItemId: "card-monitoring" }, 288],
                            ["no-icon", { iconless: true }, 288],
                            ["no-icon-collapsed", { iconless: true, folded: true }, 288],
                            [
                                "narrow-long",
                                { long: true, iconless: true, activeItemId: "card-monitoring" },
                                226,
                            ],
                        ] as const
                    ).map(([name, state, width]) => (
                        <div
                            data-screen={`card-${name}`}
                            key={name}
                            style={{ display: "flex", width, height: 320 }}
                        >
                            <FolderCardSidebar {...state} />
                        </div>
                    ))}
                </div>
            </Specimen>
            <Specimen
                label="Folder card tints"
                detail="Neutral, then each tint, with a selected row, an unread one and a diff on the card. Right-click a folder to change its tint."
                number="08"
                stage="chrome"
            >
                <div
                    data-screen="card-tints"
                    style={{ display: "flex", flexWrap: "wrap", gap: 24 }}
                >
                    {cardTints.map((tint) => (
                        <div
                            data-tint={tint ?? "neutral"}
                            key={tint ?? "neutral"}
                            style={{ display: "flex", width: 288, height: 320 }}
                        >
                            <FolderCardSidebar
                                activeItemId="card-monitoring"
                                {...(tint ? { tint } : {})}
                            />
                        </div>
                    ))}
                </div>
            </Specimen>
        </ComponentPage>
    );
}
