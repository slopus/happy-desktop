import type { ConversationGenUiDocument } from "../conversation/conversationEntry.js";
import type { HappyCloudOnboardingChatOption } from "./happyCloudOnboardingChatApi.js";

export interface HappyCloudOnboardingQuestion {
    readonly replyTo: string;
    readonly document: ConversationGenUiDocument;
    /** Compiled press key → the option at that row, independent of its wording. */
    readonly rows: ReadonlyMap<string, HappyCloudOnboardingChatOption>;
}

const record = (value: unknown) =>
    value && typeof value === "object" && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;

/** Match only the given (shallow, fixed depth) compiler schema. */
function matches(value: unknown, expected: unknown): boolean {
    if (Array.isArray(expected))
        return (
            Array.isArray(value) &&
            value.length === expected.length &&
            expected.every((item, i) => matches(value[i], item))
        );
    const shape = record(expected);
    if (!shape) return value === expected;
    const object = record(value);
    return (
        !!object &&
        Object.keys(object).length === Object.keys(shape).length &&
        Object.entries(shape).every(([key, item]) => matches(object[key], item))
    );
}

/** Only a promptless list of single-choice rows is interactive on an account
 * chat. Walk compiler references in order. Reject the whole document if even
 * one press, label, action or child differs from that contract. */
export function happyCloudOnboardingQuestionRead(
    value: unknown,
    replyTo: string,
    options: readonly HappyCloudOnboardingChatOption[],
): HappyCloudOnboardingQuestion | undefined {
    const doc = record(value);
    const elements = record(doc?.elements);
    if (
        doc?.genuiRender !== 1 ||
        typeof doc.compiler !== "string" ||
        doc.root !== "choices" ||
        !elements ||
        !options.length
    )
        return undefined;
    const seen = new Set<string>();
    const rows = new Map<string, HappyCloudOnboardingChatOption>();
    const ids = new Set<string>();
    function take(key: unknown, type: string, props: object): string[] | undefined {
        if (typeof key !== "string" || !key || seen.has(key) || !Object.hasOwn(elements!, key))
            return undefined;
        seen.add(key);
        const node = record(elements![key]);
        const children = node?.children ?? [];
        if (
            node?.type !== type ||
            !matches(node.props, props) ||
            !Array.isArray(children) ||
            !children.every((child) => typeof child === "string") ||
            Object.keys(node).some(
                (field) => field !== "type" && field !== "props" && field !== "children",
            )
        )
            return undefined;
        return children;
    }
    const root = take(doc.root, "box", {});
    if (root?.length !== 1) return undefined;
    const list = { gap: "items", divide: "full" };
    const leading =
        record(record(elements[root[0]!])?.props)?.leading === "icon" ? { leading: "icon" } : {};
    const keys = take(root[0], "box", { ...list, ...leading });
    if (keys?.length !== options.length) return undefined;
    for (const [index, option] of options.entries()) {
        if (!option.id || !option.label.trim() || ids.has(option.id)) return undefined;
        ids.add(option.id);
        const key = keys[index]!;
        const press = take(key, "press", {
            role: "item",
            group: "choices",
            action: { type: "message", text: option.label },
        });
        if (press?.length !== 1) return undefined;
        const row = take(press[0], "box", {
            role: "item",
            direction: "row",
            gap: "inline",
            align: "center",
            ...leading,
        });
        if (!row || (row.length !== 2 && row.length !== 3)) return undefined;
        if (row.length === 3) {
            const name = record(record(elements[row[0]!])?.props)?.name;
            if (
                typeof name !== "string" ||
                take(row[0], "icon", { name, role: "leading" })?.length !== 0
            )
                return undefined;
        }
        const texts = take(row.at(-2), "box", { gap: "related", grow: true });
        if (
            texts?.length !== 1 ||
            take(texts[0], "text", { spans: [{ text: option.label }], role: "item" })?.length !==
                0 ||
            take(row.at(-1), "icon", { name: "chevron-right", tone: "muted", role: "inline" })
                ?.length !== 0
        )
            return undefined;
        rows.set(key, option);
    }
    if (seen.size !== Object.keys(elements).length) return undefined;
    return {
        replyTo,
        rows,
        document: {
            genuiRender: 1,
            compiler: doc.compiler,
            root: doc.root,
            elements: elements as ConversationGenUiDocument["elements"],
        },
    };
}
