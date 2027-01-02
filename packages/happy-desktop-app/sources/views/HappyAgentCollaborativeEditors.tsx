import { useSyncExternalStore } from "react";
import type { HappyAgentSurfaceDocumentStore, HappyAgentTodoListStore } from "happy-desktop-state";
import {
    type DocumentEditorUser,
    HappyAgentDocumentSurfacePage,
    type HappyAgentDocumentSurfaceContent,
    HappyAgentTodoSurfacePage,
} from "happy-desktop-ui";

/** A shared document's editor, read from its own store for as long as it is on screen. */
export function HappyAgentDocumentSurface(props: {
    store: HappyAgentSurfaceDocumentStore;
    user: DocumentEditorUser;
    /** The reader may only look at it. */
    readOnly?: boolean;
    /** Its page says itself what the server refused, and, with `made`, where the caret starts. */
    paged?: boolean;
    /** It was just made here: the caret goes to its empty first line. */
    made?: boolean;
    /** Stands in a page that scrolls, rather than being one. */
    flow?: boolean;
    focusOnType: boolean;
    onLinkOpen: (url: string) => void;
}) {
    const store = props.store;
    const document = useSyncExternalStore(store.subscribe, store.get, store.get);
    const content = ((): HappyAgentDocumentSurfaceContent => {
        switch (document.status) {
            case "loading":
            case "missing":
                return { kind: document.status };
            case "readOnly":
                return { kind: "readOnly", text: document.text };
            case "live":
                return {
                    kind: "live",
                    ydoc: document.ydoc,
                    user: props.user,
                    presence: document.presence,
                    onPresence: store.presenceUpdate,
                    onPointerPress: store.pointerPressUpdate,
                    onEdit: store.edited,
                    sync: document.sync,
                    ...(document.failure === undefined || props.paged
                        ? {}
                        : { failure: document.failure.message }),
                };
        }
    })();
    return (
        <HappyAgentDocumentSurfacePage
            content={content}
            {...(props.readOnly ? { readOnly: true } : {})}
            {...(props.flow ? { flow: true } : {})}
            // A document made here opens with the caret in its empty first line.
            {...(document.status === "live" && (props.paged ? props.made : document.madeHere)
                ? { focusKey: document.surfaceId }
                : {})}
            focusOnType={props.focusOnType}
            onLinkOpen={props.onLinkOpen}
        />
    );
}

/** A shared todo list's editor, read from its own store for as long as it is on screen. */
export function HappyAgentTodoSurface(props: {
    store: HappyAgentTodoListStore;
    focusOnType: boolean;
    /** It was just made here: the caret goes to the field that adds to it. */
    made?: boolean;
    /** The reader may only look at it. */
    readOnly?: boolean;
}) {
    const store = props.store;
    const list = useSyncExternalStore(store.subscribe, store.get, store.get);
    return (
        <HappyAgentTodoSurfacePage
            focusOnType={props.focusOnType}
            {...(props.made ? { focusKey: list.surfaceId } : {})}
            {...(props.readOnly ? { readOnly: true } : {})}
            list={list}
            onCompletedShownChange={store.completedShownUpdate}
            onDraftChange={store.draftUpdate}
            onDraftSubmit={store.draftSubmit}
            onTodoCompletedChange={(todoId, completed) =>
                store.todoStatusUpdate(todoId, completed ? "completed" : "active")
            }
            onTodoDelete={store.todoDelete}
            onTodoEditCancel={store.todoEditCancel}
            onTodoEditCommit={store.todoEditCommit}
            onTodoEditStart={store.todoEditStart}
            onTodoEditTextChange={store.todoEditTextUpdate}
            onTodoMove={store.todoMove}
        />
    );
}
