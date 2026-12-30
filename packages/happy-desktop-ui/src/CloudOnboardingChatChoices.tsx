import { t } from "happy-desktop-i18n";
import { Button } from "./Button";
import type { CloudOnboardingChatImage } from "./CloudOnboardingChatAttachments";
import { MediaImageTile } from "./ConversationMedia";
import { Icon } from "./Icon";
import { Ionicon } from "./vectorIcons/VectorIcon";

export interface CloudOnboardingChatOption {
    readonly id: string;
    readonly label: string;
    /** Drawn as a square tile with the label under it, such as a face for the Chief of Staff. */
    readonly image?: CloudOnboardingChatImage;
}

export interface CloudOnboardingChatChoicesProps {
    readonly options: readonly CloudOnboardingChatOption[];
    /**
     * One or more are ticked, then sent together with Continue. Without it a
     * tap answers at once.
     */
    readonly multiple?: boolean;
    /** The options ticked so far, of a `multiple` choice. */
    readonly picked?: readonly string[];
    onPick(id: string): void;
    onToggle?(id: string): void;
    onSubmit?(): void;
}

/**
 * C-413 CloudOnboardingChatChoices — what the agent offers to tap, in the
 * onboarding chat's lane. Options with a picture stand first as a row of
 * square tiles, the label under each, in the theme picker's tile; plain
 * options follow as pills. A tap answers at once; with `multiple` it ticks
 * or unticks, and Continue, under them, sends the ticks together.
 *
 * Ticking moves nothing: a pill's tick takes the place its leading glyph
 * keeps, a tile's ring is drawn outside its box, and Continue is there,
 * unpressable, before anything is ticked.
 */
export function CloudOnboardingChatChoices(props: CloudOnboardingChatChoicesProps) {
    const words = t().onboarding.chat;
    const multiple = props.multiple === true;
    const picked = props.picked ?? [];
    const press = (id: string) => (multiple ? props.onToggle?.(id) : props.onPick(id));
    const tiles = props.options.filter((option) => option.image !== undefined);
    const plain = props.options.filter((option) => option.image === undefined);
    return (
        <div
            className="happy-chat-choices"
            data-happy-desktop-ui="cloud-chat-choices"
            data-multiple={multiple ? "" : undefined}
        >
            {tiles.length > 0 ? (
                <div className="happy-chat-choices__tiles" role="group" aria-label={words.answers}>
                    {tiles.map((option) => {
                        const ticked = picked.includes(option.id);
                        const url = option.image?.url;
                        return (
                            <button
                                className="happy-chat-choices__tile"
                                {...(multiple ? { "aria-pressed": ticked } : {})}
                                data-chosen={ticked ? "" : undefined}
                                key={option.id}
                                onClick={() => press(option.id)}
                                type="button"
                            >
                                <span className="happy-chat-choices__picture">
                                    {url === undefined ? (
                                        <span aria-hidden className="happy-chat-choices__missing">
                                            <Icon name="image" size={20} />
                                        </span>
                                    ) : (
                                        <MediaImageTile
                                            alt={option.label}
                                            fit="cover"
                                            style={{ width: "100%", height: "100%" }}
                                            url={url}
                                        />
                                    )}
                                    {multiple ? (
                                        <span aria-hidden className="happy-chat-choices__tick">
                                            {ticked ? <Icon name="check" size={14} /> : null}
                                        </span>
                                    ) : null}
                                </span>
                                <span className="happy-chat-choices__label">{option.label}</span>
                            </button>
                        );
                    })}
                </div>
            ) : null}
            {plain.length > 0 ? (
                <div className="happy-cloud-chat__options" role="group" aria-label={words.answers}>
                    {plain.map((option) => {
                        const ticked = picked.includes(option.id);
                        return (
                            <Button
                                {...(multiple ? { "aria-pressed": ticked } : {})}
                                className="happy-cloud-chat__option"
                                data-chosen={ticked ? "" : undefined}
                                key={option.id}
                                onClick={() => press(option.id)}
                                size="large"
                                variant="secondary"
                            >
                                {multiple ? (
                                    // The tick's box is the same either way, so ticking moves no word.
                                    <span aria-hidden className="happy-chat-choices__check">
                                        <Ionicon
                                            name={ticked ? "checkmark-circle" : "ellipse-outline"}
                                            size={18}
                                        />
                                    </span>
                                ) : null}
                                {option.label}
                            </Button>
                        );
                    })}
                </div>
            ) : null}
            {multiple ? (
                <Button
                    className="happy-chat-choices__continue happy-cloud-chat__primary"
                    disabled={picked.length === 0}
                    onClick={() => props.onSubmit?.()}
                    size="large"
                    variant="primary"
                    width={240}
                >
                    {t().common.action.continue}
                </Button>
            ) : null}
        </div>
    );
}
