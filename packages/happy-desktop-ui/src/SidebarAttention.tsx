import { Icon } from "./Icon";
import { Avatar } from "./Avatar";
import type { SidebarItem } from "./Sidebar";

export interface SidebarTargets {
    people: SidebarItem | undefined;
    agent: SidebarItem | undefined;
}

export function SidebarAttention({
    targets,
    reveal,
    edge,
}: {
    targets: SidebarTargets;
    reveal: (id: string) => void;
    edge: "top" | "bottom";
}) {
    if (!targets.people && !targets.agent) return null;
    const button = (row: SidebarItem, human: boolean) => {
        const ask = human ? row.messagePreview : row.agentMention?.preview;
        const label = human ? "New messages" : "Agent mention";
        return (
            <button
                type="button"
                aria-label={`Scroll ${edge === "top" ? "up" : "down"} to ${row.label}. ${label}. ${ask ?? ""}`}
                title={`${row.label} · ${ask ?? label}`}
                data-happy-desktop-ui="sidebar-new-messages"
                data-group={human ? "people" : "agents"}
                className="happy-sidebar__new-messages"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => reveal(row.id)}
            >
                <Icon name={edge === "top" ? "arrow-up" : "arrow-down"} size={14} />
                <Avatar
                    size="xs"
                    type={human ? "human" : "agent"}
                    initials={row.initials ?? ""}
                    {...(row.imageUrl
                        ? { imageUrl: row.imageUrl }
                        : row.placeholderSeed
                          ? { placeholderSeed: row.placeholderSeed }
                          : { icon: row.icon ?? (human ? "users" : "agents") })}
                />
                <span className="happy-sidebar__jump-label">{ask ?? label}</span>
            </button>
        );
    };
    return (
        <div className="happy-sidebar__messages-anchor" data-edge={edge}>
            {targets.people && button(targets.people, true)}
            {targets.agent && button(targets.agent, false)}
        </div>
    );
}
