/** Account API examples shared by Blueprint and browser tests. The compiler
 * repeats this same six-element row for every option in both questions. */
function question(rows: [string, string, string][]) {
    const options = rows.map(([id, label]) => ({ id, label }));
    const keys = rows.map((_, i) => `choices.${i}`);
    const elements: Record<string, { type: string; props: object; children?: string[] }> = {
        choices: { type: "box", props: {}, children: ["choices.options"] },
        "choices.options": {
            type: "box",
            props: { gap: "items", divide: "full", leading: "icon" },
            children: keys,
        },
    };
    for (const [i, [, text, name]] of rows.entries()) {
        const key = keys[i]!;
        elements[key] = {
            type: "press",
            props: { action: { type: "message", text }, role: "item", group: "choices" },
            children: [`${key}.row`],
        };
        elements[`${key}.row`] = {
            type: "box",
            props: {
                role: "item",
                direction: "row",
                gap: "inline",
                align: "center",
                leading: "icon",
            },
            children: [`${key}.icon`, `${key}.texts`, `${key}.chevron`],
        };
        elements[`${key}.icon`] = { type: "icon", props: { name, role: "leading" } };
        elements[`${key}.texts`] = {
            type: "box",
            props: { gap: "related", grow: true },
            children: [`${key}.label`],
        };
        elements[`${key}.label`] = { type: "text", props: { spans: [{ text }], role: "item" } };
        elements[`${key}.chevron`] = {
            type: "icon",
            props: { name: "chevron-right", tone: "muted", role: "inline" },
        };
    }
    return {
        status: "waiting",
        input: { kind: "options", options },
        question_ui: {
            genuiRender: 1,
            compiler: "1.0.0",
            fallback: "Choose one answer.",
            root: "choices",
            elements,
        },
    };
}
export const opening = {
    ...question([
        ["build", "Build an app", "sparkles"],
        ["mobile", "Code from my phone", "terminal"],
        ["team", "Work on a shared repo", "git-branch"],
        ["work", "Hand off busywork", "clock"],
        ["explore", "Just looking around", "search"],
    ]),
    cursor: "1.1",
    awaiting: "0",
    items: [
        {
            role: "agent",
            text: "Welcome to Happy! What brought you here?",
            id: "0",
            created_at: "2026-12-17T18:00:00Z",
        },
    ],
};
export const followUp = {
    ...question([
        ["idea", "Just an idea", "sparkles"],
        ["prototype", "I have a prototype", "play"],
        ["existing", "I already have code", "code"],
    ]),
    cursor: "2.3",
    awaiting: "2",
    items: [
        ...opening.items,
        {
            role: "user",
            text: "Build an app",
            option_id: "build",
            id: "1",
            created_at: "2026-12-17T18:00:01Z",
        },
        {
            role: "agent",
            text: "How far along are you?",
            id: "2",
            created_at: "2026-12-17T18:00:02Z",
        },
    ],
};
