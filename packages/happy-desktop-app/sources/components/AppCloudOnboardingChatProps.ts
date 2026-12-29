import type { ReactNode } from "react";
import {
    happyCloudOnboardingChatCards,
    type AppearanceStore,
    type HappyCloudOnboardingChatAttachment,
    type HappyCloudOnboardingChatCard,
    type HappyCloudOnboardingChatImage,
    type HappyCloudOnboardingChatSnapshot,
    type HappyCloudOnboardingChatStore,
    type HappyCloudOnboardingChatTheme,
} from "happy-desktop-state";
import {
    themeCrossfade,
    type CloudOnboardingChatAttachment,
    type CloudOnboardingChatImage,
    type CloudOnboardingChatProps,
    type CloudOnboardingChatStepKind,
    type CloudOnboardingChatStepProps,
    type ThemeMode,
} from "happy-desktop-ui";
import { fileDownload } from "../fileDownload";

/**
 * Happy Cloud's onboarding chat as its screen draws it, the same wherever it
 * stands: on the connect screen, over the account API, or in its server's own
 * setup, over that server's API.
 */

/** The chat's props, less the look, which its screen gives. */
export type AppCloudOnboardingChatProps = Omit<CloudOnboardingChatProps, "appearance">;

const CHAT_STEP_KINDS: readonly CloudOnboardingChatStepKind[] = [
    "profile",
    "computer",
    "mobileApp",
    "notifications",
    "inference",
    "plugins",
    "teammates",
    "paymentMethod",
    "payment",
];

/** What the chat says of a step's card: open, what became of it, or asked again further down. */
export type AppCloudOnboardingChatStepLive = (
    card: HappyCloudOnboardingChatCard,
    kind: CloudOnboardingChatStepKind,
) => ReactNode;

/**
 * A step's card as the transcript places it: finished, pointing further down,
 * or open. With `stepLive` the card is the app's own, the same element in
 * every state, so it stays one node while its step goes from waiting for the
 * server to what became of it.
 */
function appCloudOnboardingChatStep(
    card: HappyCloudOnboardingChatCard,
    stepLive: AppCloudOnboardingChatStepLive | undefined,
): CloudOnboardingChatStepProps {
    const kind = CHAT_STEP_KINDS.find((kind) => kind === card.gate) ?? "unknown";
    return {
        id: card.gate,
        kind,
        ...(card.focus ? { focus: card.focus } : {}),
        ...(card.state === "superseded"
            ? { superseded: true as const }
            : card.state === "live"
              ? {}
              : { result: { outcome: card.state, label: card.label } }),
        ...(stepLive ? { live: stepLive(card, kind) } : {}),
    };
}

/**
 * One picture as the chat draws it: an address as it is, the chat's own
 * media once this window has read it, with the size the server gave.
 */
function appCloudOnboardingChatImage(
    image: HappyCloudOnboardingChatImage,
    chat: HappyCloudOnboardingChatSnapshot,
): CloudOnboardingChatImage {
    if ("url" in image) return { url: image.url };
    const read = chat.media.get(image.media);
    return {
        ...(read?.state === "ready" ? { url: read.url } : {}),
        ...(image.width !== undefined && image.height !== undefined
            ? { width: image.width, height: image.height }
            : {}),
    };
}

function appCloudOnboardingChatAttachment(
    attachment: HappyCloudOnboardingChatAttachment,
    chat: HappyCloudOnboardingChatSnapshot,
): CloudOnboardingChatAttachment {
    if (attachment.kind !== "image") return attachment;
    const { kind: _kind, ...image } = attachment;
    return { kind: "image", image: appCloudOnboardingChatImage(image, chat) };
}

/** The onboarding chat's snapshot as its screen draws it, with the store's actions. */
export function appCloudOnboardingChatProps(
    store: HappyCloudOnboardingChatStore,
    chat: HappyCloudOnboardingChatSnapshot,
    back: (() => void) | undefined,
    externalOpen: ((url: string) => void) | undefined,
    /** Each step's card, drawn from the chat's server once it is connected. */
    stepLive?: AppCloudOnboardingChatStepLive,
    /** The window's look, which the theme picker shows and changes. */
    theme?: {
        readonly appearance: AppearanceStore;
        /** Keeps a picked look as the person's theme on the chat's server. */
        keep(mode: ThemeMode): void;
    },
    /** The message whose card still looks at this computer (`useAppCloudChatHold`): not said yet. */
    held?: string,
): AppCloudOnboardingChatProps {
    const over = chat.completing || chat.completed !== undefined;
    const cards = happyCloudOnboardingChatCards(chat);
    // The message on its way: the store lets it go in the same snapshot that
    // brings its item, which keeps its row (`rowKeys`), so the bubble turns
    // into the item in place.
    const { pending } = chat;
    // What the agent asks to be typed, where it says; otherwise the field says what may be typed.
    const placeholder =
        chat.input.kind === "text" || chat.input.kind === "step"
            ? chat.input.placeholder
            : chat.input.kind === "options"
              ? (chat.input.text?.placeholder ?? null)
              : null;
    return {
        loaded: chat.loaded,
        // Whose face the server gave the agent's messages, as on every other device.
        ...(chat.avatar ? { avatar: chat.avatar } : {}),
        messages: [
            // A step's result is no bubble: the card it finished says it, in place.
            ...chat.items.flatMap((item) => {
                const card = cards.get(item.id);
                if (item.step || (item.hidden && !card) || item.id === held) return [];
                return [
                    {
                        // Several messages may answer one agent item: each is keyed by
                        // its own ID, or by the row it had while it was on its way.
                        id: chat.rowKeys.get(item.id) ?? item.id,
                        role: item.role,
                        text: item.hidden ? "" : item.text,
                        ...(card ? { step: appCloudOnboardingChatStep(card, stepLive) } : {}),
                        ...(!item.hidden && item.attachments
                            ? {
                                  attachments: item.attachments.map((attachment) =>
                                      appCloudOnboardingChatAttachment(attachment, chat),
                                  ),
                              }
                            : {}),
                    },
                ];
            }),
            // A card's own answer on its way is no words of the person's: its card says it.
            ...(pending && !pending.hidden
                ? [
                      {
                          id: pending.key,
                          role: "user" as const,
                          text: pending.text,
                          sending: true as const,
                      },
                  ]
                : []),
        ],
        // Before the first read the agent is starting; after, it is typing while it works.
        working:
            !over &&
            !chat.error &&
            (!chat.loaded || chat.typing || pending !== undefined || held !== undefined),
        input:
            chat.input.kind === "options"
                ? {
                      kind: "options",
                      options: chat.input.options.map((option) => ({
                          id: option.id,
                          label: option.label,
                          ...(option.image
                              ? { image: appCloudOnboardingChatImage(option.image, chat) }
                              : {}),
                      })),
                      ...(chat.input.multiple ? { multiple: true, picked: chat.picked } : {}),
                  }
                : chat.input.kind === "theme" && theme
                  ? appCloudOnboardingChatThemes(chat.input.themes, theme.appearance)
                  : { kind: "none" },
        // The field is there only while the agent's question takes typed words.
        ...(chat.textOpen && !over && held === undefined
            ? {
                  composer: {
                      value: chat.text,
                      ...(placeholder === null ? {} : { placeholder }),
                  },
              }
            : {}),
        // Once tapped it spins, the chat standing until the Chief of Staff's conversation is ready.
        ...(chat.status === "completable" || over ? { complete: { busy: over } } : {}),
        ...(chat.error ? { error: chat.error, onRetry: store.answerRetry } : {}),
        ...(chat.trouble ? { trouble: chat.trouble } : {}),
        ...(back ? { back: { onSelect: back } } : {}),
        onLinkOpen(url) {
            store.linkOpened();
            if (externalOpen) externalOpen(url);
            else window.open(url, "_blank", "noopener,noreferrer");
        },
        onVideoPlay: store.videoPlayed,
        onTextChange: store.textUpdate,
        onTextSubmit: store.textSubmit,
        onOptionPick: store.optionPick,
        onOptionToggle: store.optionToggle,
        onOptionsSubmit: store.optionsSubmit,
        onMediaDownload: (url, name) => fileDownload(name, { type: "url", url }),
        // Where the shell frames YouTube's player for a file: window; failed, a link shows.
        ...(chat.youtubePage?.state === "reading" || chat.youtubePage?.state === "ready"
            ? { youtubePage: chat.youtubePage }
            : {}),
        ...(theme
            ? {
                  // The window shows the look as the choice moves; nothing is kept yet.
                  onThemeChoose: (id, from) =>
                      themeCrossfade(() => theme.appearance.appearancePreview(id), from),
                  // Kept as the person's theme, here and on the server, and answered.
                  // The window already shows it where the picker's choice put it
                  // there; a look kept unseen (over a saved theme) spreads as any.
                  onThemePick(id) {
                      const keep = () => theme.appearance.appearanceSelect(id);
                      if (theme.appearance.get().mode === id) keep();
                      else themeCrossfade(keep);
                      theme.keep(id);
                      store.themePick(id);
                  },
              }
            : {}),
        onComplete: store.completeTap,
    };
}
/** The theme picker's looks: the ones this window can show, and the one it shows now. */
function appCloudOnboardingChatThemes(
    themes: readonly HappyCloudOnboardingChatTheme[],
    appearance: AppearanceStore,
): AppCloudOnboardingChatProps["input"] {
    const offered = themes.filter((theme) => appearance.supportedModes.includes(theme.id));
    if (offered.length === 0) return { kind: "none" };
    const { mode, palette } = appearance.get();
    return {
        kind: "theme",
        themes: offered,
        // A saved theme, or Midnight, is none of these: the picker starts on
        // the look it is drawn in.
        shown:
            offered.find((theme) => theme.id === mode)?.id ??
            (palette === "light" ? "light" : "dark"),
    };
}
