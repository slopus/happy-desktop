import { Fragment, type ReactElement, type ReactNode } from "react";

/**
 * A catalog message whose placeholders are elements, such as a word in bold or
 * an email address: each element goes in as a marker and the sentence is split
 * around the markers, so every language keeps its own word order. Strings and
 * numbers among the parts are interpolated as usual.
 */
export function messageParts<T extends { readonly [name: string]: string | number }>(
    message: (params: T) => string,
    parts: { readonly [K in keyof T]: T[K] | ReactElement },
): ReactNode {
    const params: { [name: string]: string | number } = {};
    const elements: ReactElement[] = [];
    for (const [name, part] of Object.entries<string | number | ReactElement>(parts)) {
        if (typeof part === "string" || typeof part === "number") params[name] = part;
        else {
            params[name] = `\uE000${String(elements.length)}\uE001`;
            elements.push(part);
        }
    }
    const pieces = message(params as T).split(/\uE000(\d+)\uE001/u);
    return (
        <>
            {pieces.map((piece, index) =>
                index % 2 === 0 ? (
                    piece
                ) : (
                    // The pieces of one message never reorder.
                    <Fragment key={index}>{elements[Number(piece)]}</Fragment>
                ),
            )}
        </>
    );
}
