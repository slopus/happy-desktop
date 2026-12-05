import type {
    HappyAgentSpaceActor,
    HappyAgentSpaceAgent,
    HappyAgentSpaceChange,
    HappyAgentSpaceRole,
} from "happy-desktop-state";

/** How a Space's pages name people, agents and times; the host knows the names and the clock. */
export interface SpaceLabels {
    /** Who made a change: the agent's title, else the person's name. */
    readonly actor: (actor: HappyAgentSpaceActor) => string;
    /** When something happened, relative to now. */
    readonly time: (at: number) => string;
}

export const SPACE_ROLE_LABEL: Record<HappyAgentSpaceRole, string> = {
    view: "Can view",
    edit: "Can edit",
    admin: "Admin",
};

/** Where an agent on the canvas stands, in a word, and whether it is busy. */
export function spaceAgentStatus(agent: HappyAgentSpaceAgent | null): {
    readonly label: string;
    readonly tone: "busy" | "idle" | "archived" | "unknown";
} {
    if (agent === null) return { label: "Connecting…", tone: "unknown" };
    if (agent.archived) return { label: "Archived", tone: "archived" };
    switch (agent.status) {
        case "idle":
            return { label: "Idle", tone: "idle" };
        case "thinking":
            return { label: "Thinking", tone: "busy" };
        case "working":
        case "generating_tools":
        case "running_tools":
            return { label: "Working", tone: "busy" };
    }
}

/** What kind of change it was, as a history row heads it. */
export function spaceChangeTitle(change: HappyAgentSpaceChange): string {
    switch (change.op) {
        case "create":
            return "Created";
        case "update":
            return "Changed";
        case "layout":
            return "Moved";
        case "delete":
            return "Deleted";
    }
}

/** A change's own words, or what it did where nobody said. */
export function spaceChangeDescription(change: HappyAgentSpaceChange): string {
    if (change.description !== null && change.description.trim() !== "") return change.description;
    switch (change.op) {
        case "create":
            return "Added to the canvas.";
        case "layout":
            return "Moved or resized.";
        case "delete":
            return "Removed from the canvas.";
        case "update":
            return change.fields.length > 0
                ? `Changed ${change.fields.join(", ")}.`
                : "Changed this node.";
    }
}
