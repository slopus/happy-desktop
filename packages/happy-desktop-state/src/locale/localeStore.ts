import { localeActivate, localeIs, localeLoad, localeMatch, type Locale } from "happy-desktop-i18n";

/**
 * The language surface: which of Happy's languages the person chose, and the
 * one the window shows.
 *
 * `system` follows the platform's preferred languages, matched to the nearest
 * language Happy speaks, else English. A choice is applied live: the store
 * loads the language's catalog and only then switches `locale` and the shared
 * i18n runtime, so a host that keys its tree by `locale` remounts once, into
 * the new words.
 *
 * Following the state principles, the constructor opens nothing. The
 * platform's languages are observed only while the store has a subscriber.
 */
export type LanguagePreference = "system" | Locale;

export function languagePreferenceIs(value: unknown): value is LanguagePreference {
    return value === "system" || localeIs(value);
}

export interface LocaleSnapshot {
    /** What the person chose. */
    readonly preference: LanguagePreference;
    /** The language the platform's preferences resolve to, which `system` shows. */
    readonly systemLocale: Locale;
    /** The language the window shows, switched once its catalog has loaded. */
    readonly locale: Locale;
}

export interface LocaleStore {
    get(): LocaleSnapshot;
    subscribe(listener: () => void): () => void;
    /** Chooses a language, or `system` to follow the platform. */
    languageSelect(preference: LanguagePreference): void;
    [Symbol.dispose](): void;
}

/** What the person chose, for the owner to keep. */
export type LocaleOutput = {
    readonly type: "languageSelected";
    readonly preference: LanguagePreference;
};

export interface LocaleStoreOptions {
    /** The saved choice; defaults to following the platform. */
    readonly preference?: LanguagePreference;
    /** The platform's preferred languages, most preferred first. Defaults to `navigator.languages`. */
    readonly systemLanguages?: () => readonly string[];
    /** Subscribes to changes of the platform's languages; returns an unsubscribe. */
    readonly systemLanguagesSubscribe?: (listener: () => void) => () => void;
    readonly onOutput?: (output: LocaleOutput) => void;
}

function browserSystemLanguages(): readonly string[] {
    const navigatorLanguages = globalThis.navigator?.languages;
    if (navigatorLanguages && navigatorLanguages.length > 0) return navigatorLanguages;
    const language = globalThis.navigator?.language;
    return language ? [language] : [];
}

function browserSystemLanguagesSubscribe(listener: () => void): () => void {
    globalThis.addEventListener?.("languagechange", listener);
    return () => globalThis.removeEventListener?.("languagechange", listener);
}

/** The language a choice shows, given the platform's languages. */
export function localeOfPreference(
    preference: LanguagePreference,
    systemLanguages: readonly string[],
): Locale {
    return preference === "system" ? localeMatch(systemLanguages) : preference;
}

/**
 * Loads and activates the language a choice shows before anything renders, so
 * the first frame is already in it. Resolves even when the catalog cannot
 * load: the window then reads in English.
 */
export async function localeBoot(
    preference: LanguagePreference,
    systemLanguages: readonly string[] = browserSystemLanguages(),
): Promise<void> {
    const locale = localeOfPreference(preference, systemLanguages);
    try {
        await localeLoad(locale);
    } catch {
        return;
    }
    localeActivate(locale, systemLanguages);
}

export function localeStoreCreate(options: LocaleStoreOptions = {}): LocaleStore {
    const systemLanguages = options.systemLanguages ?? browserSystemLanguages;
    const systemSubscribe = options.systemLanguagesSubscribe ?? browserSystemLanguagesSubscribe;
    const listeners = new Set<() => void>();
    let preference: LanguagePreference = options.preference ?? "system";
    let languages = systemLanguages();
    let snapshot: LocaleSnapshot = {
        preference,
        systemLocale: localeMatch(languages),
        locale: localeOfPreference(preference, languages),
    };
    let systemUnsubscribe: (() => void) | undefined;
    let disposed = false;
    // Each change asks for one language; a slower load that an
    // earlier choice started never overrides a later one.
    let generation = 0;

    const publish = (next: LocaleSnapshot): void => {
        if (
            next.preference === snapshot.preference &&
            next.systemLocale === snapshot.systemLocale &&
            next.locale === snapshot.locale
        )
            return;
        snapshot = next;
        for (const listener of listeners) listener();
    };

    const resolve = (): void => {
        const wanted = localeOfPreference(preference, languages);
        const systemLocale = localeMatch(languages);
        publish({ ...snapshot, preference, systemLocale });
        const current = ++generation;
        void localeLoad(wanted).then(
            () => {
                if (current !== generation || disposed) return;
                localeActivate(wanted, languages);
                publish({ ...snapshot, locale: wanted });
            },
            () => undefined,
        );
    };

    const systemChanged = (): void => {
        languages = systemLanguages();
        resolve();
    };

    const systemWatchSync = (): void => {
        const wanted = listeners.size > 0 && !disposed;
        if (wanted && systemUnsubscribe === undefined)
            systemUnsubscribe = systemSubscribe(systemChanged);
        else if (!wanted && systemUnsubscribe !== undefined) {
            systemUnsubscribe();
            systemUnsubscribe = undefined;
        }
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            if (listeners.size === 1) {
                // The platform's languages may have changed while nothing was listening.
                const next = systemLanguages();
                if (next.join() !== languages.join()) systemChanged();
                systemWatchSync();
            }
            return () => {
                listeners.delete(listener);
                systemWatchSync();
            };
        },
        languageSelect(next) {
            if (!languagePreferenceIs(next) || next === preference) return;
            preference = next;
            resolve();
            options.onOutput?.({ type: "languageSelected", preference: next });
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            listeners.clear();
            systemWatchSync();
        },
    };
}
