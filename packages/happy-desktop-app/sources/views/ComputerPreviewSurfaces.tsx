import { t } from "happy-desktop-i18n";
import { useSyncExternalStore } from "react";
import type {
    HappyAgentPreview,
    HappyAgentPreviewClosedReason,
    HappyAgentPreviewId,
    HappyAgentPreviews,
    HappyAgentPreviewsAgentStore,
} from "happy-desktop-state";
import {
    ComputerPreviewGroup,
    ComputerPreviewHeaderButton,
    EmptyState,
    PaneHeader,
    ScreenPreviewPanel,
    WebPreviewPanel,
    type BrowserContentRenderer,
    type ComputerPreviewItem,
    type PaneHeaderChrome,
} from "happy-desktop-ui";
import { screenMediaOpen, screenPreviewStageSet } from "../previews/screenMedia";

/** A preview as its Activity row and header menu name it. */
function computerPreviewItemOf(preview: HappyAgentPreview): ComputerPreviewItem {
    return {
        id: preview.id,
        kind: preview.kind,
        title: preview.title,
        detail: preview.web
            ? `localhost:${String(preview.web.port)}${preview.web.path}`
            : preview.screen
              ? `${String(preview.screen.width)} × ${String(preview.screen.height)}`
              : "",
        ...(preview.state === "starting" ? { starting: true } : {}),
    };
}

/**
 * The previews an agent opened on its computer, leading its Activity tab.
 * On a server without `capabilities.previews`, or with none open, nothing.
 */
export function ComputerPreviewGroupSurface(props: {
    store: HappyAgentPreviewsAgentStore;
    onOpen: (previewId: HappyAgentPreviewId) => void;
}) {
    const snapshot = useSyncExternalStore(props.store.subscribe, props.store.get, props.store.get);
    if (snapshot.availability !== "available") return null;
    return (
        <ComputerPreviewGroup
            onOpen={(id) => props.onOpen(id as HappyAgentPreviewId)}
            previews={snapshot.items.map(computerPreviewItemOf)}
        />
    );
}

/** The header's way to an agent's open previews: one opens at once, several offer a menu. */
export function ComputerPreviewHeaderButtonSurface(props: {
    store: HappyAgentPreviewsAgentStore;
    onOpen: (previewId: HappyAgentPreviewId) => void;
}) {
    const snapshot = useSyncExternalStore(props.store.subscribe, props.store.get, props.store.get);
    if (snapshot.availability !== "available") return null;
    return (
        <ComputerPreviewHeaderButton
            onOpen={(id) => props.onOpen(id as HappyAgentPreviewId)}
            previews={snapshot.items.map(computerPreviewItemOf)}
        />
    );
}

function closedDescriptions(): Record<HappyAgentPreviewClosedReason, string> {
    const words = t().app.preview;
    return {
        agent: words.closedAgent,
        archived: words.closedArchived,
        computer_left: words.closedComputerLeft,
        ended: words.closedEnded,
        failed: words.closedFailed,
    };
}

/**
 * One preview in a tab of its own: a web page on its port, or a screen
 * stream. A closed preview says why in its place, and its tab can be closed.
 */
export function ComputerPreviewTabView(props: {
    previews: HappyAgentPreviews;
    previewId: HappyAgentPreviewId;
    chrome: PaneHeaderChrome;
    /** The native page a web preview draws, where the host can draw one. */
    browserContent?: BrowserContentRenderer;
    browserConnectionId: string | null;
    onClose: () => void;
}) {
    const store = props.previews.preview(props.previewId);
    const snapshot = useSyncExternalStore(store.subscribe, store.get, store.get);
    if (snapshot.type !== "ready")
        return (
            <PaneHeader
                chrome={props.chrome}
                label={t().app.preview.title}
                title={t().app.preview.title}
            >
                {snapshot.type === "loading" ? null : (
                    <EmptyState
                        action={{ label: t().app.tabs.close, onClick: props.onClose }}
                        description={
                            snapshot.type === "missing"
                                ? t().app.preview.missing
                                : snapshot.error.message
                        }
                        icon={snapshot.type === "missing" ? "unlink" : "alert"}
                        size="panel"
                        title={t().app.preview.unavailable}
                    />
                )}
            </PaneHeader>
        );
    const preview = snapshot.value;
    const closed = closedDescriptions();
    const closedDescription =
        preview.closedReason === null ? undefined : closed[preview.closedReason];
    if (preview.web) {
        const browserContent = props.browserContent;
        const connectionId = props.browserConnectionId;
        return (
            <WebPreviewPanel
                chrome={props.chrome}
                {...(preview.state === "closed"
                    ? {
                          closed: {
                              title: t().app.preview.closed,
                              description: closedDescription ?? closed.agent,
                          },
                      }
                    : {})}
                initialPath={preview.web.path}
                origin={`http://localhost:${String(preview.web.port)}`}
                {...(browserContent && connectionId !== null
                    ? {
                          renderContent: (content) =>
                              browserContent({
                                  ...content,
                                  target: {
                                      preview: { connectionId, previewId: preview.id },
                                  },
                              }),
                      }
                    : {})}
                title={preview.title}
            />
        );
    }
    return (
        <ComputerPreviewScreenView
            chrome={props.chrome}
            closedDescription={closedDescription}
            preview={preview}
            previews={props.previews}
        />
    );
}

/** A screen preview's viewer: joined while it is drawn, and left after. */
function ComputerPreviewScreenView(props: {
    previews: HappyAgentPreviews;
    preview: HappyAgentPreview;
    chrome: PaneHeaderChrome;
    closedDescription: string | undefined;
}) {
    const store = props.previews.screen(props.preview.id, screenMediaOpen);
    const snapshot = useSyncExternalStore(store.subscribe, store.get, store.get);
    const previewId = props.preview.id;
    return (
        <ScreenPreviewPanel
            audioMuted={snapshot.audioMuted}
            chrome={props.chrome}
            {...(props.closedDescription === undefined
                ? {}
                : { closedDescription: props.closedDescription })}
            controlAllowed={snapshot.controlAllowed}
            controlEnabled={snapshot.controlEnabled}
            height={props.preview.screen?.height ?? 0}
            {...(snapshot.error ? { message: snapshot.error.message } : {})}
            onAudioMutedToggle={store.audioMutedToggle}
            onControlToggle={store.controlToggle}
            onPointerLock={store.pointerLockRequest}
            onRetry={store.retry}
            onStage={(stage) => screenPreviewStageSet(previewId, stage)}
            onStatsToggle={store.statsToggle}
            phase={props.preview.state === "closed" ? "closed" : snapshot.phase}
            pointerCaptured={snapshot.pointerCaptured}
            pointerLocked={snapshot.pointerLocked}
            stats={snapshot.stats}
            statsShown={snapshot.statsShown}
            title={props.preview.title}
            width={props.preview.screen?.width ?? 0}
        />
    );
}
