import { useState, type CSSProperties } from "react";
import type {
    HappyAgentTaskContextItem,
    HappyAgentTaskContextPlace,
    HappyAgentTaskContextSnapshot,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { Banner } from "./Banner";
import { ContextMenu } from "./ContextMenu";
import { EmptyState } from "./EmptyState";
import { fileMenuItems } from "./FileMenu";
import type { LocalTimeZone } from "./localTime";
import { VaultItemList } from "./pages/surfaces/vault/VaultItemList";
import { VaultPathBar } from "./pages/surfaces/vault/VaultPathBar";

export interface HappyAgentContextBrowserProps {
    /** The Context as its store holds it; absent until the task is known, which reads as loading. */
    context?: HappyAgentTaskContextSnapshot;
    /** The file in front of the reader, which is marked until they pick another row. */
    frontPath?: string;
    /** Why files cannot be opened now; folders already read still can be. */
    filesUnavailable?: string;
    /** Now, in epoch milliseconds, for "Today" and "Yesterday". */
    now: number;
    /** Whose clock times are told on; the viewer's own by default. */
    zone?: LocalTimeZone;
    onFolderOpen: (folder: string | null) => void;
    onSelect: (path: string | undefined) => void;
    onFileOpen: (path: string) => void;
    /** Saves a file to this machine; absent where the host cannot. */
    onFileDownload?: (path: string) => void;
    /** The reader came to a row, so what it opens may be read ahead. */
    onApproach?: (item: HappyAgentTaskContextItem) => void;
    /** Where the reader was in this folder, and where they are now. */
    placeRead: (context: HappyAgentTaskContextSnapshot) => HappyAgentTaskContextPlace | undefined;
    placeWrite: (
        context: HappyAgentTaskContextSnapshot,
        place: HappyAgentTaskContextPlace | undefined,
    ) => void;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

/**
 * C-434 HappyAgentContextBrowser — the files a task's agents share, browsed as
 * a vault is: one folder at a time, its folders and then its files as the rows
 * of one card, a press on a folder going in and a bar over the card leading
 * out. It is the vault's own list and path bar, so the two stay alike.
 *
 * It only shows and opens. Agents write these files, so nothing here uploads,
 * renames, moves or deletes one.
 */
export function HappyAgentContextBrowser(props: HappyAgentContextBrowserProps) {
    const context = props.context;
    const words = t().surfaces.vault.page;
    const name = t().conversation.activityPanel.context;
    const [menu, setMenu] = useState<{ item: HappyAgentTaskContextItem; x: number; y: number }>();
    const steps = (context?.crumbs ?? []).map((crumb) => ({
        id: crumb.id,
        name: crumb.id === null ? name : crumb.name,
    }));
    const parent = steps.at(-2);
    // What the reader picked, until another file comes to the front.
    const picked = context?.selection;
    const selectedId =
        picked !== undefined &&
        (picked.front === props.frontPath || picked.path === props.frontPath)
            ? picked.path
            : props.frontPath;
    const open = (item: HappyAgentTaskContextItem) => {
        if (item.kind === "folder") props.onFolderOpen(item.id);
        else if (props.filesUnavailable === undefined) props.onFileOpen(item.id);
    };
    const notice =
        props.filesUnavailable ??
        (context?.stale && context.rows.length > 0 ? t().app.files.loadFailed : undefined);
    return (
        <div
            className={["happy-vault", "happy-context-browser", props.className]
                .filter(Boolean)
                .join(" ")}
            data-happy-desktop-ui="happy-agent-context-browser"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {parent === undefined ? null : (
                <VaultPathBar
                    back={{
                        label: words.backTo({ name: parent.name }),
                        go: () => props.onFolderOpen(parent.id),
                    }}
                    onFolderOpen={props.onFolderOpen}
                    steps={steps}
                />
            )}
            <VaultItemList<HappyAgentTaskContextItem>
                artifactsPlain
                empty={
                    context?.status === "failed" ? (
                        <EmptyState icon="alert" size="panel" title={t().app.files.loadFailed} />
                    ) : context?.status === "ready" ? (
                        <EmptyState
                            icon="folder"
                            size="panel"
                            title={
                                context.folder === null
                                    ? t().conversation.activityPanel.contextEmpty
                                    : words.folderEmpty
                            }
                        />
                    ) : (
                        <EmptyState
                            description={words.openingDescription}
                            icon="folder"
                            size="panel"
                            title={t().common.state.loading}
                        />
                    )
                }
                label={steps.at(-1)?.name ?? name}
                mode={{ kind: "folder" }}
                now={props.now}
                {...(props.onApproach ? { onApproach: props.onApproach } : {})}
                onMenu={(item, x, y) => setMenu({ item, x, y })}
                onOpen={open}
                onSelect={props.onSelect}
                {...(context === undefined
                    ? {}
                    : {
                          place: {
                              key: context.placeKey,
                              read: () => props.placeRead(context),
                              write: (place) => props.placeWrite(context, place),
                          },
                      })}
                rows={context?.rows ?? []}
                {...(selectedId === undefined ? {} : { selectedId })}
                zone={props.zone ?? {}}
            />
            {/* Under the list, where it comes and goes without moving a row: a
                folder is read every few seconds and one read may fail. */}
            {notice === undefined ? null : (
                <div className="happy-vault__notices">
                    <Banner icon="clock" tone="neutral">
                        {notice}
                    </Banner>
                </div>
            )}
            {menu ? (
                <ContextMenu
                    items={[
                        {
                            kind: "item",
                            id: "open",
                            label: t().common.action.open,
                            icon: "eye",
                            ...(menu.item.kind === "file" && props.filesUnavailable !== undefined
                                ? { disabled: true }
                                : {}),
                        },
                        ...(menu.item.kind === "file" &&
                        props.onFileDownload &&
                        props.filesUnavailable === undefined
                            ? fileMenuItems({ save: () => Promise.resolve() })
                            : []),
                    ]}
                    onClose={() => setMenu(undefined)}
                    onSelect={(id) => {
                        setMenu(undefined);
                        if (id === "open") open(menu.item);
                        else props.onFileDownload?.(menu.item.id);
                    }}
                    x={menu.x}
                    y={menu.y}
                />
            ) : null}
        </div>
    );
}
