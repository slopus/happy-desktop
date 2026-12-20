import type { ConversationError } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";

/** The card and exact row geometry share these execution/source labels. */
export function conversationErrorDetails(error: ConversationError | undefined): readonly string[] {
    if (!error) return [];
    const details: string[] = [];
    const words = t().conversation.errorDetails;
    if (error.mode) {
        const mode = error.mode;
        details.push(
            mode.providerType
                ? words.providerWithType({ provider: mode.providerId, type: mode.providerType })
                : words.provider({ provider: mode.providerId }),
        );
        if (mode.account)
            details.push(
                mode.account.label
                    ? words.accountWithId({ label: mode.account.label, id: mode.account.id })
                    : words.account({ account: mode.account.id }),
            );
        details.push(words.model({ model: error.modelName ?? mode.modelId }));
    }
    const source = error.credentialSource;
    if (source) {
        const location = source.location;
        details.push(
            source.kind === "native_login"
                ? words.nativeSignIn({ location })
                : source.kind === "configuration"
                  ? words.configuration({ location })
                  : source.kind === "environment"
                    ? words.environment({ location })
                    : words.credentialSource({ location }),
        );
        if (source.host !== null) details.push(words.host({ host: source.host }));
    }
    return details;
}
