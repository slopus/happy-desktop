import type { Locale, LocalePluralCategories } from "./locales.js";

/**
 * The message format of every catalog, and the types that hold each language
 * to English at compile time.
 *
 * A message is one of three things:
 *
 * - a string, with `{name}` placeholders: `"Delete {name}?"`;
 * - a plural, chosen by `Intl.PluralRules` from its `count`:
 *   `plural({ one: "{count} file", other: "{count} files" })`;
 * - a select, chosen by one named parameter's value:
 *   `select("kind", { file: "Rename file", folder: "Rename folder" })`.
 *
 * Messages nest in plain objects, which are namespaces. English is the source:
 * `source({...})` checks only that its plurals give `one` and `other`. Every
 * other language is `translation<"ru", typeof en>()({...})`, which fails to
 * compile when a key is missing or extra, when a plural lacks or adds a form
 * for that language's CLDR categories, when a select's cases differ from
 * English's, or when any string's placeholders differ from English's.
 */

/** A plural message: one form per CLDR category, the count interpolated as `{count}`. */
export interface Plural<F> {
    readonly $plural: F;
}

/** A message chosen by the value of one parameter, such as a kind or a status. */
export interface Select<N extends string, C> {
    readonly $select: N;
    readonly cases: C;
}

type PluralCategory = "zero" | "one" | "two" | "few" | "many" | "other";

export function plural<const F extends { readonly [C in PluralCategory]?: string }>(
    forms: F,
): Plural<F> {
    return { $plural: forms };
}

export function select<const N extends string, const C extends { readonly [key: string]: string }>(
    name: N,
    cases: C,
): Select<N, C> {
    return { $select: name, cases };
}

/** The placeholder names in a string: `"{a} of {b}"` is `"a" | "b"`. */
export type Placeholders<S> = S extends `${string}{${infer P}}${infer R}`
    ? P | Placeholders<R>
    : never;

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

interface PlaceholderMismatch<Expected, Got> {
    readonly error: "the placeholders must be exactly English's";
    readonly expected: Expected;
    readonly got: Got;
}

type CheckText<Expected, T> = T extends string
    ? Same<Expected, Placeholders<T>> extends true
        ? T
        : PlaceholderMismatch<Expected, Placeholders<T>>
    : string;

type NoExtra<T, Allowed extends PropertyKey> = { readonly [K in Exclude<keyof T, Allowed>]: never };

/** English plurals give `one` and `other`; `one` may leave out what `other` says. */
type SourceCheck<T> =
    T extends Plural<infer F>
        ? Plural<
              {
                  readonly one: F extends { one: infer O }
                      ? Placeholders<O> extends Placeholders<
                            F extends { other: infer X } ? X : never
                        >
                          ? O
                          : PlaceholderMismatch<
                                Placeholders<F extends { other: infer X } ? X : never>,
                                Placeholders<O>
                            >
                      : string;
                  readonly other: string;
              } & NoExtra<F, "one" | "other">
          >
        : T extends string | Select<string, unknown>
          ? T
          : { readonly [K in keyof T]: SourceCheck<T[K]> };

type FormsOf<E> = E extends Plural<infer F> ? F : never;
type OtherOf<F> = F extends { other: infer O } ? O : never;

type CheckPlural<EF, T, L extends Locale> =
    T extends Plural<infer TF>
        ? Plural<
              {
                  readonly [C in LocalePluralCategories[L]]: C extends keyof TF
                      ? CheckText<Placeholders<OtherOf<EF>>, TF[C]>
                      : string;
              } & NoExtra<TF, LocalePluralCategories[L]>
          >
        : Plural<{ readonly [C in LocalePluralCategories[L]]: string }>;

type CheckSelect<N extends string, EC, T> =
    T extends Select<infer TN, infer TC>
        ? Select<
              Same<TN, N> extends true ? TN : N,
              {
                  readonly [K in keyof EC]: K extends keyof TC
                      ? CheckText<Placeholders<EC[K]>, TC[K]>
                      : string;
              } & NoExtra<TC, keyof EC>
          >
        : Select<N, { readonly [K in keyof EC]: string }>;

/** What a translation of the English messages `E` into `L` must be, given what it is (`T`). */
export type TranslationCheck<E, T, L extends Locale> = E extends string
    ? CheckText<Placeholders<E>, T>
    : E extends Plural<unknown>
      ? CheckPlural<FormsOf<E>, T, L>
      : E extends Select<infer N, infer C>
        ? CheckSelect<N, C, T>
        : {
              readonly [K in keyof E]: TranslationCheck<E[K], K extends keyof T ? T[K] : never, L>;
          } & NoExtra<T, keyof E>;

declare const translationLocale: unique symbol;

/** A checked translation, marked with its language so an index cannot list another's. */
export type Translation<L extends Locale> = { readonly [translationLocale]?: L };

/** Declares English, the source of truth. */
export function source<const T>(messages: T & SourceCheck<T>): T {
    return messages;
}

/** Declares a translation of the English messages `E` into `L`. */
export function translation<L extends Locale, E>() {
    return <const T>(messages: T & TranslationCheck<E, T, L>): T & Translation<L> =>
        messages as T & Translation<L>;
}

type Params<S> = { readonly [P in Placeholders<S>]: string | number };

type SelectKey<C> = "other" extends keyof C ? string : Extract<keyof C, string>;

/** A catalog as code reads it: plain strings, and functions for messages with parameters. */
export type Messages<E> = E extends string
    ? [Placeholders<E>] extends [never]
        ? string
        : (params: Params<E>) => string
    : E extends Plural<infer F>
      ? (params: { readonly count: number } & Params<F[keyof F]>) => string
      : E extends Select<infer N, infer C>
        ? (params: { readonly [K in N]: SelectKey<C> } & Params<C[keyof C]>) => string
        : { readonly [K in keyof E]: Messages<E[K]> };
