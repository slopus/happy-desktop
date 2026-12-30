import { t } from "happy-desktop-i18n";
import { useState, type KeyboardEvent } from "react";
import { Button } from "./Button";
import { ThemeScope } from "./ThemeScope";
import type { ThemeCrossfadeFrom } from "./themeCrossfade";

/** A look the onboarding chat can offer: one of the app's own. */
export type CloudOnboardingChatThemeId = "system" | "light" | "dark";

export interface CloudOnboardingChatTheme {
    readonly id: CloudOnboardingChatThemeId;
    readonly label: string;
}

/** Happy in miniature, painted in the theme of the scope it stands in. */
function Look() {
    return (
        <span className="happy-chat-themes__look">
            <span className="happy-chat-themes__look-side">
                <span data-row="selected" />
                <span data-row />
                <span data-row />
            </span>
            <span className="happy-chat-themes__look-main">
                <span className="happy-chat-themes__look-theirs" />
                <span className="happy-chat-themes__look-own" />
                <span className="happy-chat-themes__look-field" />
            </span>
        </span>
    );
}

/** One look's picture: its miniature, or for System the light and the dark one, half each. */
function Picture(props: { readonly id: CloudOnboardingChatThemeId }) {
    if (props.id !== "system")
        return (
            <span aria-hidden className="happy-chat-themes__picture">
                <ThemeScope mode={props.id}>
                    <Look />
                </ThemeScope>
            </span>
        );
    return (
        <span aria-hidden className="happy-chat-themes__picture" data-halves>
            <span className="happy-chat-themes__half">
                <ThemeScope mode="light">
                    <Look />
                </ThemeScope>
            </span>
            <span className="happy-chat-themes__half" data-half="end">
                <ThemeScope mode="dark">
                    <Look />
                </ThemeScope>
            </span>
        </span>
    );
}

/**
 * C-411 CloudOnboardingChatThemes — the onboarding chat's theme picker, in the
 * dock's lane where the agent's options stand. One radio group of tiles, each
 * a miniature of Happy in that look, over one button that keeps the chosen
 * one. Moving between tiles tells the owner at once (`onChoose`), which shows
 * the whole app in that look; the button picks it (`onPick`), and that is the
 * person's answer.
 *
 * It is one size whatever is chosen: tiles are 136 by 104, the row 104 high,
 * the button 240 by 44 under it, 160 in all. Choosing moves only the ring and
 * the dot, and changes the button's words inside its fixed width.
 */
export function CloudOnboardingChatThemes(props: {
    readonly themes: readonly CloudOnboardingChatTheme[];
    /** The look the app shows as the picker comes on screen: its first choice. */
    readonly shown: CloudOnboardingChatThemeId;
    /**
     * The choice moved: the owner shows the app in it. `from` is the middle
     * of the tile chosen, in the window, for the look to spread from.
     */
    onChoose(id: CloudOnboardingChatThemeId, from: ThemeCrossfadeFrom): void;
    /** The choice is kept. */
    onPick(id: CloudOnboardingChatThemeId): void;
}) {
    const { themes } = props;
    // Which tile the ring is on. It is the picker's own, so it moves at once,
    // while the app's colours cross-fade to it behind.
    const [chosenId, setChosenId] = useState(props.shown);
    const chosen = themes.find((theme) => theme.id === chosenId) ?? themes[0];
    if (!chosen) return null;
    const choose = (id: CloudOnboardingChatThemeId, tile: Element) => {
        if (id === chosen.id) return;
        setChosenId(id);
        const box = tile.getBoundingClientRect();
        props.onChoose(id, { x: box.left + box.width / 2, y: box.top + box.height / 2 });
    };
    const step = (event: KeyboardEvent<HTMLButtonElement>, by: number) => {
        event.preventDefault();
        const at = themes.findIndex((theme) => theme.id === chosen.id);
        const next = themes[(at + by + themes.length) % themes.length];
        if (!next) return;
        const tile = event.currentTarget.parentElement?.querySelector<HTMLButtonElement>(
            `[data-theme="${next.id}"]`,
        );
        if (!tile) return;
        choose(next.id, tile);
        tile.focus();
    };
    return (
        <div className="happy-chat-themes" data-happy-desktop-ui="cloud-chat-themes">
            <div
                aria-label={t().onboarding.chat.theme}
                className="happy-chat-themes__tiles"
                role="radiogroup"
            >
                {themes.map((theme) => {
                    const checked = theme.id === chosen.id;
                    return (
                        <button
                            aria-checked={checked}
                            className="happy-chat-themes__tile"
                            data-chosen={checked ? "" : undefined}
                            data-theme={theme.id}
                            key={theme.id}
                            onClick={(event) => choose(theme.id, event.currentTarget)}
                            onKeyDown={(event) => {
                                if (event.key === "ArrowRight" || event.key === "ArrowDown")
                                    step(event, 1);
                                else if (event.key === "ArrowLeft" || event.key === "ArrowUp")
                                    step(event, -1);
                            }}
                            role="radio"
                            tabIndex={checked ? 0 : -1}
                            type="button"
                        >
                            <Picture id={theme.id} />
                            <span className="happy-chat-themes__name">
                                <span aria-hidden className="happy-chat-themes__dot" />
                                <span className="happy-chat-themes__label">{theme.label}</span>
                            </span>
                        </button>
                    );
                })}
            </div>
            <Button
                className="happy-chat-themes__pick happy-cloud-chat__primary"
                onClick={() => props.onPick(chosen.id)}
                size="large"
                variant="primary"
                width={240}
            >
                {t().onboarding.chat.useTheme({ theme: chosen.label })}
            </Button>
        </div>
    );
}
