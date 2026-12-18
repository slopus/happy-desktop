import { useState } from "react";
import { Sidebar, type SidebarItem, type SidebarSection } from "../../src/Sidebar";
import { SidebarIconGrid } from "../../src/SidebarIconGrid";
import { SidebarSpaceBar, type SidebarSpaceBarSpace } from "../../src/SidebarSpaceBar";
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
    },
    { id: "release", kind: "agent", label: "Release coordinator", placeholderSeed: "release" },
    { id: "general", kind: "project", label: "general", icon: "hash", unread: true },
    { id: "qa", kind: "agent", label: "QA tester", placeholderSeed: "qa" },
    { id: "growth", kind: "agent", label: "Growth seeker", placeholderSeed: "growth", badge: 2 },
];

const pinned: SidebarItem[] = [
    { icon: "feed", tint: "red", id: "activity", kind: "project", label: "Activity" },
    { icon: "doc", tint: "purple", id: "artifacts", kind: "project", label: "Artifacts" },
    { icon: "zap", tint: "orange", id: "automations", kind: "project", label: "Automations" },
];

const recents: SidebarItem[] = [
    { id: "task-1", kind: "agent", label: "Ship the sidebar spaces", placeholderSeed: "t1" },
    { id: "dm-anna", kind: "project", label: "Anna", initials: "A", unread: true },
    { id: "task-2", kind: "agent", label: "Fix flaky login test", placeholderSeed: "t2" },
    { id: "random", kind: "project", label: "random", icon: "hash" },
    { id: "space-1", kind: "project", label: "Launch dashboard", icon: "space", tint: "indigo" },
];

const spaces: SidebarSpaceBarSpace[] = [
    { id: "home", name: "Home" },
    { id: "work", name: "Release" },
    { id: "fun", name: "Side projects" },
];

function moveIn(items: readonly SidebarItem[], id: string, afterId: string | null) {
    const moved = items.find((item) => item.id === id);
    if (!moved) return [...items];
    const rest = items.filter((item) => item.id !== id);
    const at = afterId === null ? 0 : rest.findIndex((item) => item.id === afterId) + 1;
    return [...rest.slice(0, at), moved, ...rest.slice(at)];
}

function SpacesSidebar(props: { readonly spaceId: string }) {
    const [active, setActive] = useState(props.spaceId);
    const [grid, setGrid] = useState(icons);
    const [list, setList] = useState(pinned);
    const [recent, setRecent] = useState(recents);
    const sections: SidebarSection[] = [
        { id: "icons", layout: "icons", acceptsDrops: false, items: grid },
        { id: "pinned", acceptsDrops: true, items: list },
        { id: "recents", acceptsDrops: true, items: recent },
    ];
    return (
        <Sidebar
            activeItemId="task-1"
            brand={false}
            composeLabel="New thread"
            composeShortcut={commandShortcut("n")}
            footer={<SidebarFooter onSettingsOpen={noop} />}
            itemDragAcrossSections
            onCompose={noop}
            searchRow={{ label: "Search", onOpen: noop, shortcut: commandShortcut("k") }}
            onItemReorder={(sectionId, move) => {
                const all = [...grid, ...list, ...recent];
                const moved = all.find((item) => item.id === move.id);
                if (!moved) return;
                const without = (items: SidebarItem[]) => items.filter((i) => i.id !== move.id);
                if (sectionId === "icons") setGrid(moveIn(grid, move.id, move.afterId));
                else {
                    setGrid(without(grid));
                    const place = (items: SidebarItem[]) =>
                        moveIn([...without(items), moved], move.id, move.afterId);
                    if (sectionId === "pinned") {
                        setList(place(list));
                        setRecent(without(recent));
                    } else {
                        setRecent(place(recent));
                        setList(without(list));
                    }
                }
            }}
            onItemSelect={noop}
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
                    ]}
                    spaces={spaces}
                />
            }
            style={{ height: "100%", width: "100%" }}
        />
    );
}

export function SidebarSpacesPage() {
    return (
        <ComponentPage
            number={componentNumber}
            title="Sidebar spaces"
            summary="Several sidebars a person swipes between: pinned widgets — rows, or icon-only tiles four to a row — above an unlabelled list of recents, and a strip of spaces at the foot."
        >
            <Specimen
                label="Spaces"
                detail="Drag rows between the pinned list and recents, drag tiles among themselves, click a dot or swipe sideways to switch space."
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
                                height: 560,
                            }}
                        >
                            <SpacesSidebar spaceId={id} />
                        </div>
                    ))}
                </div>
            </Specimen>
            <Specimen
                label="Icon tiles"
                detail="The open entry, an unread one and a counted one; an empty grid says how to fill it."
                number="02"
                stage="chrome"
            >
                <div style={{ display: "flex", gap: 24 }}>
                    <div style={{ width: 276 }}>
                        <SidebarIconGrid activeItemId="release" items={icons} onSelect={noop} />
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
        </ComponentPage>
    );
}
