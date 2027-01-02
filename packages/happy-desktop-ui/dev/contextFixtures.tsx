import { useRef, useState } from "react";
import type {
    HappyAgentTaskContextItem,
    HappyAgentTaskContextPlace,
    HappyAgentTaskContextSnapshot,
} from "happy-desktop-state";
import { HappyAgentContextBrowser } from "../src/HappyAgentContextBrowser";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
export const CONTEXT_NOW = new Date(2026, 11, 29, 14, 20).getTime();

const file = (
    path: string,
    size: number,
    ago: number,
    mediaType: string,
): HappyAgentTaskContextItem => ({
    kind: "file",
    id: `/context/${path}`,
    name: path.slice(path.lastIndexOf("/") + 1),
    size,
    mediaType,
    updatedAt: CONTEXT_NOW - ago,
    deletedAt: null,
});

const folder = (path: string, ago: number): HappyAgentTaskContextItem => ({
    kind: "folder",
    role: null,
    id: `/context/${path}`,
    name: path.slice(path.lastIndexOf("/") + 1),
    updatedAt: CONTEXT_NOW - ago,
    deletedAt: null,
});

/** What a task's agents share, in a vault's order within each folder. */
export const CONTEXT_ITEMS: readonly HappyAgentTaskContextItem[] = [
    folder("address-form", 12 * MINUTE),
    folder("copy", 3 * HOUR),
    folder("funnel", DAY),
    folder("wallets", 4 * DAY),
    file("brief.md", 4_310, 2 * DAY, "text/markdown"),
    file("launch-plan.pdf", 1_482_000, 5 * HOUR, "application/pdf"),
    file(
        "notes-from-the-call-with-the-payments-team-about-refunds.md",
        9_870,
        26 * HOUR,
        "text/markdown",
    ),
    file("release-check.ts", 2_140, 50 * MINUTE, "text/typescript"),
    folder("address-form/screens", 20 * MINUTE),
    file("address-form/design.md", 12_400, 12 * MINUTE, "text/markdown"),
    file("address-form/field-mapping.csv", 3_070, 40 * MINUTE, "text/csv"),
    file("address-form/prototype.png", 824_000, 2 * HOUR, "image/png"),
    file("address-form/screens/step-1.png", 412_000, 20 * MINUTE, "image/png"),
    file("address-form/screens/step-2.png", 398_000, 21 * MINUTE, "image/png"),
    file("copy/error-messages.md", 1_930, 3 * HOUR, "text/markdown"),
    file("funnel/drop-off-by-step.csv", 18_600, DAY, "text/csv"),
    file("funnel/findings.md", 6_020, DAY, "text/markdown"),
];

const parentOf = (path: string) => path.slice(0, path.lastIndexOf("/"));

/** The Context `items` make up, standing in `folder`, as the store projects it. */
export function contextSnapshot(
    items: readonly HappyAgentTaskContextItem[],
    folder: string | null,
    options: Partial<HappyAgentTaskContextSnapshot> = {},
): HappyAgentTaskContextSnapshot {
    const at = folder ?? "/context";
    const names = at.slice("/context".length).split("/").filter(Boolean);
    return {
        agentId: "agent" as HappyAgentTaskContextSnapshot["agentId"],
        folder,
        crumbs: [
            { id: null, name: "" },
            ...names.map((name, index) => ({
                id: `/context/${names.slice(0, index + 1).join("/")}`,
                name,
            })),
        ],
        status: "ready",
        rows: items
            .filter((item) => parentOf(item.id) === at)
            .map((item) => ({ kind: "item", id: item.id, item })),
        placeKey: at,
        ...options,
    };
}

/** A task's Context to walk about in, as Activity shows it. */
export function ContextFixture(props: {
    folder?: string | null;
    items?: readonly HappyAgentTaskContextItem[];
    filesUnavailable?: string;
    snapshot?: Partial<HappyAgentTaskContextSnapshot>;
    /** The file in front of the reader. */
    front?: string;
}) {
    const [folder, setFolder] = useState(props.folder ?? null);
    const [front, setFront] = useState(props.front);
    const [selection, setSelection] = useState<HappyAgentTaskContextSnapshot["selection"]>();
    const places = useRef(new Map<string, HappyAgentTaskContextPlace>());
    return (
        <HappyAgentContextBrowser
            context={contextSnapshot(props.items ?? CONTEXT_ITEMS, folder, {
                ...(selection === undefined ? {} : { selection }),
                ...props.snapshot,
            })}
            {...(props.filesUnavailable === undefined
                ? {}
                : { filesUnavailable: props.filesUnavailable })}
            {...(front === undefined ? {} : { frontPath: front })}
            now={CONTEXT_NOW}
            onFileDownload={() => undefined}
            onFileOpen={setFront}
            onFolderOpen={(next) => {
                setFolder(next);
                setSelection(undefined);
            }}
            onSelect={(path) =>
                setSelection(
                    path === undefined
                        ? undefined
                        : { path, ...(front === undefined ? {} : { front }) },
                )
            }
            placeRead={(context) => places.current.get(context.placeKey)}
            placeWrite={(context, place) => {
                if (place === undefined) places.current.delete(context.placeKey);
                else places.current.set(context.placeKey, place);
            }}
        />
    );
}
