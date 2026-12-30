import type { ConversationEntry } from "happy-desktop-state";
import type {
    ConversationInlinePage,
    ConversationInlinePageLocal,
} from "./conversationInlinePages";
import { GenUiMessage, type GenUiMessageHost } from "./genUi/GenUiMessage";
import { GenUiFormRecord } from "./GenUiFormTray";

/** A tool's direct Gen UI content, independent of artifact services and page engines. */
export function conversationGenUi(
    entry: ConversationEntry,
    rowKey: string,
    local: ConversationInlinePageLocal,
    host: GenUiMessageHost | undefined,
): ConversationInlinePage | undefined {
    if (entry.kind !== "agentActivity" || entry.activity.kind !== "tool") return undefined;
    const presentation = entry.activity.tool.presentation;
    if (presentation?.type !== "gen_ui") return undefined;
    const height = local.height(rowKey);
    const geometry = {
        placement: "content" as const,
        ...(height === undefined ? {} : { height }),
    };
    return {
        geometry,
        props: {
            title: "",
            glyph: null,
            geometry,
            page: {
                key: rowKey,
                /* A call that raised a GenUI Form keeps one line here; the form
                   itself waits in the tray above the composer. */
                render: (fit) =>
                    presentation.formRef && host?.formRequests ? (
                        // A form's events do not send its call again: the store's copy is the live one.
                        ((form) => (
                            <GenUiFormRecord
                                formRef={presentation.formRef!}
                                {...(form ? { form } : {})}
                            />
                        ))(host.formRequests.formOf(presentation.formRef.formId))
                    ) : (
                        <GenUiMessage
                            inlineKey={rowKey}
                            document={presentation.document}
                            {...(presentation.images ? { images: presentation.images } : {})}
                            {...(presentation.card ? { card: presentation.card } : {})}
                            {...(presentation.form ? { form: presentation.form } : {})}
                            fit={fit}
                            // A forwarded card shows, and nothing in it acts.
                            {...(host && !presentation.displayOnly ? { host } : {})}
                        />
                    ),
            },
            onHeightChange: (next) => local.heightSet(rowKey, next),
            "data-testid": "conversation-gen-ui",
        },
    };
}
