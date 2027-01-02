import { fireEvent, render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import {
    HappyAgentClient,
    happyAgentWorkspaceClientCreate,
    type HappyAgentGroupId,
    type HappyAgentSessionId,
    type HappyAgentWorkspaceClientDeps,
} from "happy-desktop-state";
import { renderMessageMarkdown } from "happy-desktop-ui";
import { fileTabKind } from "../../sources/AppHappyAgentView";

const group = "task" as HappyAgentGroupId;
const chat = "child" as HappyAgentSessionId;

/** Keep the real Markdown, workspace file adapter and request builder on either side of the click. */
function files(happyCloud: boolean, computerId: string | null = null) {
    const requests: URL[] = [];
    const client = new HappyAgentClient({
        endpoint: "https://happy.test/proxy/",
        token: "private-token",
        fetch: async (input) => {
            const url = new URL(input instanceof Request ? input.url : String(input));
            requests.push(url);
            if (url.searchParams.get("path") === "/context/missing.txt")
                return Response.json({ message: "File not found" }, { status: 404 });
            if (url.pathname.endsWith("/file-tree"))
                return Response.json({
                    path: "/context/output",
                    entries: [
                        { name: "leak", path: "/local/leak", type: "file" },
                        { name: "../escape", path: "/context/output/../escape", type: "directory" },
                        {
                            name: "report one.pdf",
                            path: "/context/output/report one.pdf",
                            type: "file",
                            size: 23,
                            modified: 1,
                        },
                    ],
                    nextCursor: null,
                });
            return Response.json({ content: btoa("hello"), hash: "abc" });
        },
    });
    const workspace = happyAgentWorkspaceClientCreate({
        client,
        connection: { happyCloud, conversationAt: () => ({ agentId: "parent", computerId }) },
    } as unknown as HappyAgentWorkspaceClientDeps);
    const open = vi.fn((path: string) =>
        fileTabKind(path) === "media"
            ? workspace.workspaceFileBytesRead(group, path, undefined, chat)
            : workspace.workspaceFileRead(group, path, undefined, chat),
    );
    const view = render(
        <>
            {renderMessageMarkdown(
                "[Report](/context/output/report%20one.pdf) [Notes](/context/notes%2520one.md) [Bad](/context/%FF.txt)",
                undefined,
                open,
            )}
        </>,
    );
    return { client, requests, workspace, open, view };
}

it.each([null, "joined"])(
    "opens context links on the agent with computer %s, decoding exactly once",
    async (computer) => {
        const { workspace, requests, open, view } = files(true, computer);
        fireEvent.click(view.getByText("Report"));
        const preview = await open.mock.results[0]!.value;
        expect(preview).toMatchObject({ contentType: "application/pdf", size: 23 });
        const media = new URL(preview.url);
        expect(media.pathname).toBe("/proxy/v0/agents/child/file");
        expect(Object.fromEntries(media.searchParams)).toEqual({
            path: "/context/output/report one.pdf",
            download: "true",
        });
        expect(requests[0]?.pathname).toBe("/proxy/v0/agents/child/file-tree");
        expect(Object.fromEntries(requests[0]!.searchParams)).toEqual({
            path: "/context/output",
            limit: "500",
        });
        fireEvent.click(view.getByText("Notes"));
        expect(await open.mock.results[1]!.value).toMatchObject({ content: "hello" });
        expect(requests[1]?.pathname).toBe(media.pathname);
        expect(Object.fromEntries(requests[1]!.searchParams)).toEqual({
            path: "/context/notes%20one.md",
        });
        fireEvent.click(view.getByText("Bad"));
        expect(open).toHaveBeenCalledTimes(2);
        expect(await workspace.workspaceFileDownloadUrl(group, preview.path, chat)).toBe(
            media.href.split("#")[0],
        );
        expect(media.href).not.toContain("private-token");
    },
);

it("keeps a local chat on its workspace route", async () => {
    const { view, requests, open } = files(false);
    fireEvent.click(view.getByText("Notes"));
    await open.mock.results[0]!.value;
    expect(requests[0]?.pathname).toBe("/proxy/v0/workspaces/task/file");
});

it("never forwards invalid mount paths to a joined computer", async () => {
    const { workspace, requests } = files(true, "joined");
    for (const path of [
        "/local/private",
        "/contextual/file",
        "/context",
        "/context/../x",
        "/context//x",
        "/context/./x",
        "/context/x\\y",
        "/context/x\u0000y",
    ]) {
        await expect(workspace.workspaceFileRead(group, path)).rejects.toThrow();
        await expect(workspace.workspaceFileDownloadUrl(group, path)).rejects.toThrow();
    }
    expect(requests).toEqual([]);
    await workspace.workspaceFileRead(group, "src/index.ts");
    expect(requests[0]?.searchParams.get("computerId")).toBe("joined");
});

it("pages through the requested chat's context only, without compute", async () => {
    const { workspace, requests } = files(true);
    const read = await workspace.workspaceFileTreeRead(group, "/context/output", "page+2", chat);
    expect(read).toEqual({
        kind: "page",
        page: {
            entries: [
                {
                    name: "report one.pdf",
                    path: "/context/output/report one.pdf",
                    kind: "file",
                    size: 23,
                    modified: 1,
                },
            ],
        },
    });
    expect(requests[0]?.pathname).toBe("/proxy/v0/agents/child/file-tree");
    expect(Object.fromEntries(requests[0]!.searchParams)).toEqual({
        path: "/context/output",
        cursor: "page+2",
        limit: "500",
    });
    await expect(workspace.workspaceFileRead(group, "src/index.ts")).rejects.toThrow();
    expect(requests).toHaveLength(1);
});

it("does not retry a missing context file or a revision on the joined computer", async () => {
    const { client, requests, workspace } = files(true, "joined");
    const path = "/context/missing.txt";
    await expect(workspace.workspaceFileRead(group, path, undefined, chat)).rejects.toThrow();
    expect(requests).toHaveLength(1);
    expect(requests[0]?.pathname).toBe("/proxy/v0/agents/child/file");
    expect(Object.fromEntries(requests[0]!.searchParams)).toEqual({ path });
    const mixed = { path, computerId: "joined" };
    await expect(client.readAgentFile(chat, mixed)).rejects.toThrow();
    await expect(client.getAgentFileTree(chat, mixed)).rejects.toThrow();
    await expect(
        client.readAgentFileRevision(chat, { ...mixed, revision: "HEAD" }),
    ).rejects.toThrow();
    expect(() => client.agentFileDownloadUrl(chat, mixed)).toThrow();
    expect(requests).toHaveLength(1);
});
