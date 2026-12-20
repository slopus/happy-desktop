import { t } from "happy-desktop-i18n";
import type { WelcomeSlide } from "happy-desktop-ui";

/**
 * The same welcome deck for the main app and each connection's onboarding,
 * and the deck the phones' first screen shows: the titles are theirs, with
 * "harness" reading "app". Its words are read when it is drawn, in the window's language.
 */
export const happyAgentWelcomeSlides: readonly WelcomeSlide[] = [
    {
        art: { kind: "logo" },
        get copy() {
            return t().app.welcome.happyCopy;
        },
        id: "happy",
        get title() {
            return t().app.welcome.happyTitle;
        },
    },
    {
        art: { kind: "scene", name: "alien-monster" },
        get copy() {
            return t().app.welcome.teamCopy;
        },
        id: "team",
        get title() {
            return t().app.welcome.teamTitle;
        },
    },
    {
        art: { kind: "scene", name: "llama" },
        get copy() {
            return t().app.welcome.mixCopy;
        },
        id: "mix",
        get title() {
            return t().app.welcome.mixTitle;
        },
    },
    {
        art: { kind: "scene", name: "wand" },
        get copy() {
            return t().app.welcome.openCopy;
        },
        id: "open",
        get title() {
            return t().app.welcome.openTitle;
        },
    },
];
