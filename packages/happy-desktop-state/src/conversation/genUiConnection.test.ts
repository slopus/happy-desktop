import { expect, it } from "vitest";
import { genUiConnectionDocumentRead } from "./genUiConnection.js";

const github = { type: "plugin", plugin: { id: "github" } };
const provider = { type: "open", url: "happy://settings/providers/add" };
const chatgpt = { type: "open", url: "happy://settings/providers/add/openai" };
function documentOf(role: string, action: unknown) {
    return {
        genuiRender: 1,
        compiler: "1.0.0",
        root: "stack",
        elements: {
            stack: { type: "box", props: { gap: "blocks" }, children: ["link"] },
            link: { type: "press", props: { role, action }, children: ["rogue"] },
            rogue: { type: "image", props: { file: "https://example.org/never" } },
        },
    };
}
it("accepts each single compiler role, with no untrusted children", () => {
    for (const [role, action, key] of [
        ["connect_github", github, "github"],
        ["connect_inference", provider, "inference"],
        ["connect_chatgpt", chatgpt, "chatgpt"],
    ] as const) {
        const doc = genUiConnectionDocumentRead(documentOf(role, action));
        expect(doc?.elements.root?.children).toEqual([key]);
        expect(doc?.elements[key]).toEqual({
            type: "press",
            props: { role, action },
            children: [],
        });
        expect(JSON.stringify(doc)).not.toContain("rogue");
    }
});
it("leaves only ordinary completion after invalid role, action or container input", () => {
    for (const action of [
        github,
        chatgpt,
        { ...provider, url: "https://example.org" },
        { ...provider, url: provider.url + "?to=team" },
        { ...provider, tool: "other" },
        { type: "message", text: "hello" },
        null,
    ])
        expect(
            genUiConnectionDocumentRead(documentOf("connect_inference", action)),
        ).toBeUndefined();
    for (const action of [
        provider,
        { ...github, plugin: { id: "different" } },
        { ...github, plugin: { id: "github", token: "x" } },
    ])
        expect(genUiConnectionDocumentRead(documentOf("connect_github", action))).toBeUndefined();
    for (const action of [
        provider,
        github,
        { ...chatgpt, url: chatgpt.url + "?to=team" },
        { ...chatgpt, token: "no" },
    ])
        expect(genUiConnectionDocumentRead(documentOf("connect_chatgpt", action))).toBeUndefined();
    const doc = documentOf("connect_github", github);
    doc.elements.stack.children.push("link");
    expect(genUiConnectionDocumentRead(doc)).toBeUndefined();
    doc.elements.stack.children = ["rogue"];
    expect(genUiConnectionDocumentRead(doc)).toBeUndefined();
});
