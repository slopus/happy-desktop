import type { CSSProperties } from "react";
import type * as Y from "yjs";
import {
    DocumentEditor,
    type DocumentEditorPresence,
    type DocumentEditorPresencePayload,
    type DocumentEditorUser,
} from "../../DocumentEditor";
import { EmptyState } from "../../EmptyState";
import { MarkdownDocument } from "../../MarkdownDocument";
import { ScrollArea } from "../../Scrollbar";
import { t } from "happy-desktop-i18n";

/**
 * Whether what was written here has reached the Happy Agent: all of it, some
 * of it still on its way, or none of it can be sent until the connection
 * returns. Typing never waits on any of these.
 */
export type HappyAgentDocumentSync = "saved" | "saving" | "offline";

/** What the document page shows. */
export type HappyAgentDocumentSurfaceContent =
    /** Not read yet. */
    | { readonly kind: "loading" }
    /** Gone, or on a Happy Agent this one can't reach. */
    | { readonly kind: "missing" }
    /**
     * One shared document everyone writes in at once. Every change is made to
     * `ydoc`, and the owner carries it to everyone else; theirs arrive in it.
     */
    | {
          readonly kind: "live";
          readonly ydoc: Y.Doc;
          readonly user: DocumentEditorUser;
          readonly presence: readonly DocumentEditorPresence[];
          readonly onPresence: (payload: DocumentEditorPresencePayload) => void;
          /** The reader's pointer went down in the document, or came back up. */
          readonly onPointerPress?: (pressed: boolean) => void;
          /** The reader changed the document; see `DocumentEditor`. */
          readonly onEdit?: () => void;
          readonly sync: HappyAgentDocumentSync;
          /**
           * Why the Happy Agent refused what was written here. It stays in
           * the document, unsaved, so it can be copied.
           */
          readonly failure?: string;
      }
    /** A Happy Agent from before shared editing: its Markdown, to read. */
    | { readonly kind: "readOnly"; readonly text: string };

export interface HappyAgentDocumentSurfacePageProps {
    content: HappyAgentDocumentSurfaceContent;
    /** The reader may only look at the document; what others write still arrives. */
    readOnly?: boolean;
    /**
     * Whether the document is the window's place to type: a character typed
     * while no other control wants it lands at the caret. On unless something
     * beside the page claims typing instead.
     */
    focusOnType?: boolean;
    /** Puts the caret in the document whenever it changes, as for a document just made. */
    focusKey?: string;
    /**
     * Follows a link the reader opens in the document: the host's own link
     * handling. Absent, a link opens in a new browsing context.
     */
    onLinkOpen?: (url: string) => void;
    /**
     * Whether the document is one part of a page that scrolls, such as a
     * quest's description: it is then as tall as what is written in it, and
     * its text stands on the page's own edges.
     */
    flow?: boolean;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

/**
 * HappyAgentDocumentSurfacePage — one shared document, as a document
 * artifact's content under the artifact viewer's header: the document itself
 * on the reading column, always open for writing.
 *
 * What is on the page is what the document is: headings, lists, quotes, and
 * code are drawn as they will read, and `/` turns a line into one. Everyone in
 * the document writes in it at once, each with their own caret, and changes
 * merge as they arrive, so nothing is ever saved over anyone. There is no
 * Save, and saving says nothing: only when what is written here cannot reach
 * the server does a pill at the page's top say so.
 *
 * A Happy Agent from before shared editing keeps its documents as Markdown,
 * which the page shows to read, saying that writing in it needs a newer one.
 */
export function HappyAgentDocumentSurfacePage(props: HappyAgentDocumentSurfacePageProps) {
    const content = props.content;
    const words = t().surfaces.document;
    const offline =
        content.kind === "live" && content.sync === "offline" ? (
            <span
                className="happy-agent-document-surface__save"
                data-testid="happy-agent-document-save"
                role="status"
            >
                {words.offline}
            </span>
        ) : undefined;
    const editor = (live: Extract<HappyAgentDocumentSurfaceContent, { kind: "live" }>) => (
        <DocumentEditor
            data-testid="happy-agent-document-editor"
            editable={props.readOnly !== true}
            focusOnType={props.focusOnType !== false}
            {...(props.focusKey === undefined ? {} : { focusKey: props.focusKey })}
            {...(live.onEdit === undefined ? {} : { onEdit: live.onEdit })}
            {...(live.onPointerPress === undefined ? {} : { onPointerPress: live.onPointerPress })}
            {...(props.onLinkOpen === undefined ? {} : { onLinkOpen: props.onLinkOpen })}
            onPresence={live.onPresence}
            presence={live.presence}
            user={live.user}
            ydoc={live.ydoc}
        />
    );
    const body = () => {
        switch (content.kind) {
            case "loading":
                return <div className="happy-agent-document-surface__reading" />;
            case "missing":
                return (
                    <div className="happy-agent-document-surface__missing">
                        <EmptyState
                            description={words.missingDescription}
                            icon="doc"
                            size={props.flow ? "inline" : "panel"}
                            title={words.missingTitle}
                        />
                    </div>
                );
            case "live":
                return (
                    <>
                        {content.failure === undefined ? null : (
                            <div
                                className="happy-agent-document-surface__notice"
                                data-testid="happy-agent-document-failure"
                                role="alert"
                            >
                                {t().common.state.notSaved} · {content.failure}
                            </div>
                        )}
                        {props.flow ? (
                            editor(content)
                        ) : (
                            <ScrollArea
                                className="happy-agent-document-surface__scroll"
                                viewportClassName="happy-agent-document-surface__scroll-viewport"
                            >
                                {editor(content)}
                            </ScrollArea>
                        )}
                    </>
                );
            case "readOnly":
                return (
                    <>
                        <div
                            className="happy-agent-document-surface__notice"
                            data-testid="happy-agent-document-read-only"
                            role="status"
                        >
                            {words.readOnly}
                        </div>
                        {content.text.trim().length === 0 ? null : (
                            <div
                                className="happy-agent-document-surface__reading"
                                data-testid="happy-agent-document-reading"
                            >
                                <MarkdownDocument
                                    flow={props.flow ? "inline" : "scroll"}
                                    text={content.text}
                                />
                            </div>
                        )}
                    </>
                );
        }
    };
    return (
        <div
            className={["happy-agent-document-surface", props.className].filter(Boolean).join(" ")}
            data-flow={props.flow ? "" : undefined}
            data-happy-desktop-ui="happy-agent-document-surface"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            {offline}
            {body()}
        </div>
    );
}
