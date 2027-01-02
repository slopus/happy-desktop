import { describe, expect, it } from "vitest";
import { composerStoreCreate, type ComposerOutput } from "./composerState.js";
import { UserError } from "../../types.js";

describe("composerState slash commands", () => {
    it("clears the durable draft before invoking an accepted command", () => {
        const output: ComposerOutput[] = [];
        const store = composerStoreCreate("session-a", {
            capabilities: {
                shellMode: false,
                commands: [{ id: "agents", label: "/agents" }],
                mentions: false,
            },
            now: () => 42,
            output: (event) => output.push(event),
        });

        store.getState().textUpdate("/agents");
        output.length = 0;
        store.getState().commandInvoke("agents");

        expect(store.getState()).toMatchObject({
            text: "",
            textUpdatedAt: 42,
            commandQuery: undefined,
        });
        expect(output).toEqual([
            { type: "textUpdated", scopeId: "session-a", text: "" },
            { type: "commandInvoked", scopeId: "session-a", commandId: "agents" },
        ]);
    });
});

describe("composerState refused submissions", () => {
    it("returns a refused send's words to an empty composer without re-saving them itself", () => {
        const output: ComposerOutput[] = [];
        const store = composerStoreCreate("session-a", {
            now: () => 7,
            output: (event) => output.push(event),
        });
        store.getState().textUpdate("Ship the release notes");
        store.getState().textSubmit();
        const revision = store.getState().revision;
        store.getState().composerInput({ type: "submissionConfirmed", revision });
        expect(store.getState().text).toBe("");
        output.length = 0;

        store.getState().composerInput({
            type: "submissionReturned",
            text: "Ship the release notes",
            attachments: [],
        });
        expect(store.getState()).toMatchObject({
            submission: { status: "idle" },
            text: "Ship the release notes",
        });
        expect(output).toEqual([]);
    });

    it("never replaces a draft written since", () => {
        const store = composerStoreCreate("session-a");
        store.getState().textUpdate("Something newer");
        store.getState().composerInput({
            type: "submissionReturned",
            text: "The refused send",
            attachments: [],
        });
        expect(store.getState().text).toBe("Something newer");
    });
});

describe("composerState quotes", () => {
    const commands = [{ id: "agents", label: "/agents" }];
    const quote = { id: "q1", text: "A passage" };

    it("reads a draft with quotes as a message, never a command or shell run", () => {
        const output: ComposerOutput[] = [];
        const store = composerStoreCreate("session-a", {
            capabilities: { shellMode: true, commands, mentions: false },
            output: (event) => output.push(event),
        });
        store.getState().textUpdate("/agents");
        expect(store.getState().commandQuery).toBe("agents");
        store.getState().quoteAdd(quote);
        expect(store.getState().commandQuery).toBeUndefined();
        store.getState().textUpdate("!ls");
        expect(store.getState().shellCommand).toBeUndefined();
        store.getState().textSubmit();
        expect(output.at(-1)?.type).toBe("textSubmitted");
    });

    it("leaves a pending draft's quotes as they were sent", () => {
        const store = composerStoreCreate("session-a");
        store.getState().quoteAdd(quote);
        store.getState().textSubmit();
        const revision = store.getState().revision;
        store.getState().quoteAdd({ id: "q2", text: "Another" });
        store.getState().quoteCommentUpdate("q1", "Late reply");
        expect(store.getState().submission.status).toBe("pending");
        store.getState().composerInput({ type: "submissionConfirmed", revision });
        expect(store.getState().attachments).toEqual([]);
    });
});

describe("composerState held submissions", () => {
    const image = (id: string) => ({
        kind: "inlineImage" as const,
        id,
        name: `${id}.png`,
        size: 1,
        mediaType: "image/png",
        file: new File(["x"], `${id}.png`),
    });
    const held = () => {
        const output: ComposerOutput[] = [];
        const store = composerStoreCreate("session-a", { output: (event) => output.push(event) });
        store.getState().textUpdate("Plan the launch");
        store.getState().attachmentAdd(image("sent"));
        store.getState().textSubmit();
        const revision = store.getState().revision;
        store.getState().composerInput({ type: "submissionHeld", revision });
        return {
            store,
            revision,
            submits: () => output.filter((event) => event.type === "textSubmitted").length,
        };
    };

    it("sends once, however often it is pressed and whatever is written meanwhile", () => {
        const { store, submits } = held();
        store.getState().textSubmit();
        store.getState().textUpdate("Plan the launch and book the room");
        store.getState().attachmentAdd(image("next"));
        store.getState().textSubmit();
        expect(submits()).toBe(1);
        expect(store.getState().submission.status).toBe("pending");
        // What is on its way goes with its message.
        store.getState().attachmentRemove("sent");
        expect(store.getState().attachments.map(({ id }) => id)).toEqual(["sent", "next"]);
    });

    it("empties once it was taken, and keeps only what was written since", () => {
        const plain = held();
        plain.store
            .getState()
            .composerInput({ type: "submissionConfirmed", revision: plain.revision });
        expect(plain.store.getState()).toMatchObject({
            text: "",
            attachments: [],
            submission: { status: "idle" },
        });

        const { store, revision, submits } = held();
        store.getState().textUpdate("Plan the launch and book the room");
        store.getState().attachmentAdd(image("next"));
        store.getState().composerInput({ type: "submissionConfirmed", revision });
        expect(store.getState()).toMatchObject({
            text: "and book the room",
            submission: { status: "idle" },
        });
        expect(store.getState().attachments.map(({ id }) => id)).toEqual(["next"]);
        store.getState().textSubmit();
        expect(submits()).toBe(2);
    });

    it("keeps everything when it was refused, and can be sent again", () => {
        const { store, revision, submits } = held();
        store.getState().textUpdate("Plan the launch today");
        store
            .getState()
            .composerInput({ type: "submissionFailed", revision, error: new UserError("No room") });
        expect(store.getState()).toMatchObject({
            text: "Plan the launch today",
            submission: { status: "failed", error: { message: "No room" } },
        });
        expect(store.getState().attachments).toHaveLength(1);
        store.getState().textSubmit();
        expect(submits()).toBe(2);
    });
});
