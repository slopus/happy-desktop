/*
 * A task's shared layout (happy-cluster docs/task-layout.md) is not in the
 * protocol package, so it is read whole here, at the boundary, and carried
 * typed from here on. Anything that is not the documented shape is no layout
 * the client can draw, and is treated as the server not having said.
 */

/** One thing a pane shows: a chat, an artifact at a version, or a browser page. */
export type TaskLayoutTab =
    | { readonly id: string; readonly kind: "chat"; readonly agentId: string }
    | {
          readonly id: string;
          readonly kind: "artifact";
          readonly artifactId: string;
          /** The version it is held at; null follows the latest. */
          readonly version: number | null;
      }
    | {
          readonly id: string;
          readonly kind: "browser";
          readonly agentId: string;
          readonly url: string;
      };

/** A pane's tabs, never empty, and the one of them it shows. */
export interface TaskLayoutPane {
    readonly tabs: readonly TaskLayoutTab[];
    readonly active: string;
}

/**
 * How a split shares its room: whole-number parts that follow the window, or
 * the side pane held at a pixel width with main taking the rest.
 */
export type TaskLayoutSplitSize =
    | { readonly kind: "ratio"; readonly main: number; readonly side: number }
    | { readonly kind: "fixed"; readonly side: number };

/** What a task shows beyond its plain chat. A task without one is that chat. */
export type TaskLayout =
    | { readonly kind: "single"; readonly main: TaskLayoutPane }
    | {
          readonly kind: "overlay";
          readonly main: TaskLayoutPane;
          /** The chat floated over main. */
          readonly agentId: string;
      }
    | {
          readonly kind: "split";
          readonly main: TaskLayoutPane;
          readonly side: TaskLayoutPane;
          /** Null until someone sizes it. */
          readonly size: TaskLayoutSplitSize | null;
          readonly sideCollapsed: boolean;
      };

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function wholeNumber(value: unknown): value is number {
    return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function tabRead(value: unknown): TaskLayoutTab | undefined {
    const tab = recordOf(value);
    if (tab === undefined || typeof tab.id !== "string") return undefined;
    if (tab.kind === "chat" && typeof tab.agentId === "string")
        return { id: tab.id, kind: "chat", agentId: tab.agentId };
    if (
        tab.kind === "artifact" &&
        typeof tab.artifactId === "string" &&
        (tab.version === null || wholeNumber(tab.version))
    )
        return { id: tab.id, kind: "artifact", artifactId: tab.artifactId, version: tab.version };
    if (tab.kind === "browser" && typeof tab.agentId === "string" && typeof tab.url === "string")
        return { id: tab.id, kind: "browser", agentId: tab.agentId, url: tab.url };
    return undefined;
}

function paneRead(value: unknown): TaskLayoutPane | undefined {
    const pane = recordOf(value);
    if (pane === undefined || typeof pane.active !== "string" || !Array.isArray(pane.tabs))
        return undefined;
    const tabs: TaskLayoutTab[] = [];
    for (const entry of pane.tabs) {
        const tab = tabRead(entry);
        if (tab === undefined) return undefined;
        tabs.push(tab);
    }
    if (!tabs.some((tab) => tab.id === pane.active)) return undefined;
    return { tabs, active: pane.active };
}

function sizeRead(value: unknown): TaskLayoutSplitSize | null | undefined {
    if (value === null) return null;
    const size = recordOf(value);
    if (size?.kind === "ratio" && wholeNumber(size.main) && wholeNumber(size.side))
        return { kind: "ratio", main: size.main, side: size.side };
    if (size?.kind === "fixed" && wholeNumber(size.side)) return { kind: "fixed", side: size.side };
    return undefined;
}

/**
 * The layout a task view carries. `null` is the plain chat; `undefined` is a
 * server that keeps no layouts, or a layout this client cannot read, and
 * either way nothing about layouts is offered for the task.
 */
export function taskLayoutRead(value: unknown): TaskLayout | null | undefined {
    if (value === null) return null;
    const layout = recordOf(value);
    if (layout === undefined) return undefined;
    const main = paneRead(layout.main);
    if (main === undefined) return undefined;
    if (layout.kind === "single") return { kind: "single", main };
    if (layout.kind === "overlay" && typeof layout.agentId === "string")
        return { kind: "overlay", main, agentId: layout.agentId };
    if (layout.kind === "split" && typeof layout.sideCollapsed === "boolean") {
        const side = paneRead(layout.side);
        const size = sizeRead(layout.size);
        if (side === undefined || size === undefined) return undefined;
        return { kind: "split", main, side, size, sideCollapsed: layout.sideCollapsed };
    }
    return undefined;
}

/** The layout of a task as the server stated it; see `taskLayoutRead`. */
export function taskLayoutOf(task: object): TaskLayout | null | undefined {
    return taskLayoutRead((task as { readonly layout?: unknown }).layout);
}

function tabSame(left: TaskLayoutTab, right: TaskLayoutTab): boolean {
    if (left.id !== right.id || left.kind !== right.kind) return false;
    if (left.kind === "chat") return left.agentId === (right as typeof left).agentId;
    if (left.kind === "artifact") {
        const other = right as typeof left;
        return left.artifactId === other.artifactId && left.version === other.version;
    }
    const other = right as typeof left;
    return left.agentId === other.agentId && left.url === other.url;
}

function paneSame(left: TaskLayoutPane, right: TaskLayoutPane): boolean {
    return (
        left.active === right.active &&
        left.tabs.length === right.tabs.length &&
        left.tabs.every((tab, index) => tabSame(tab, right.tabs[index]!))
    );
}

function sizeSame(left: TaskLayoutSplitSize | null, right: TaskLayoutSplitSize | null): boolean {
    if (left === null || right === null) return left === right;
    if (left.kind === "ratio")
        return right.kind === "ratio" && left.main === right.main && left.side === right.side;
    return right.kind === "fixed" && left.side === right.side;
}

/** Whether two layouts say the same thing, field for field. */
export function taskLayoutSame(left: TaskLayout | null, right: TaskLayout | null): boolean {
    if (left === null || right === null) return left === right;
    if (left.kind !== right.kind || !paneSame(left.main, right.main)) return false;
    if (left.kind === "overlay") return left.agentId === (right as typeof left).agentId;
    if (left.kind === "split") {
        const other = right as typeof left;
        return (
            paneSame(left.side, other.side) &&
            sizeSame(left.size, other.size) &&
            left.sideCollapsed === other.sideCollapsed
        );
    }
    return true;
}
