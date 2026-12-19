import { languagePreferenceIs, type LanguagePreference } from "happy-desktop-state";

const LANGUAGE_KEY = "happy.language.v1";

/**
 * The language this window reads in, kept in this machine's window storage:
 * like the theme's scrollbar and animation choices, it is about the person at
 * this machine. `system` until chosen, which follows the platform's languages.
 */
export const desktopLanguage = {
    read(): LanguagePreference {
        try {
            const saved = localStorage.getItem(LANGUAGE_KEY);
            return languagePreferenceIs(saved) ? saved : "system";
        } catch {
            return "system";
        }
    },
    write(preference: LanguagePreference): void {
        try {
            localStorage.setItem(LANGUAGE_KEY, preference);
        } catch {
            // A storage-denied renderer keeps the choice for this window's lifetime.
        }
    },
};
