import type { Artifact, ArtifactVersion } from "@slopus/happy-agent-client";
import { describe, expect, it } from "vitest";
import { happyAgentSyncCreate } from "../happyAgentConnection/happyAgentSync.js";
import { HappyCloudRequestRefusal } from "../happyAgent/happyAgentProviderCredentials.js";
import {
    happyAgentArtifactMemoryAccessClientCreate,
    happyAgentArtifactMemoryGrantRead,
    happyAgentArtifactMemoryRequestRead,
    type HappyAgentArtifactMemoryGrant,
} from "./artifactMemoryAccess.js";
import { happyAgentArtifactPageModeRead } from "./artifactPageMode.js";
import type { HappyAgentArtifactId } from "./artifactTypes.js";
import { happyAgentArtifactViewerStoreCreate } from "./artifactViewerStore.js";

describe("what a page asks of memory", () => {
    it("asks to write when it says so in a meta tag", () => {
        expect(
            happyAgentArtifactMemoryRequestRead(
                '<head><meta name="happy-memory" content="write"></head>',
            ),
        ).toBe("write");
        expect(
            happyAgentArtifactMemoryRequestRead("<meta content='WRITE' name='Happy-Memory'>"),
        ).toBe("write");
    });

    it("asks nothing otherwise", () => {
        expect(happyAgentArtifactMemoryRequestRead("<p>no tags</p>")).toBe("none");
        expect(
            happyAgentArtifactMemoryRequestRead('<meta name="happy-memory" content="read">'),
        ).toBe("none");
        expect(
            happyAgentArtifactMemoryRequestRead(
                '<!-- <meta name="happy-memory" content="write"> -->',
            ),
        ).toBe("none");
    });

    it("reads beside the page mode, from the same markup", () => {
        const html =
            '<meta name="happy-page-mode" content="app"><meta name="happy-memory" content="write">';
        expect(happyAgentArtifactPageModeRead(html)).toBe("app");
        expect(happyAgentArtifactMemoryRequestRead(html)).toBe("write");
    });
});

describe("the reader's grant", () => {
    it("reads the cluster's answer", () => {
        expect(
            happyAgentArtifactMemoryGrantRead({
                grant: { access: "write", version: 3, grantedAt: 1_700 },
            }),
        ).toEqual({ access: "write", version: 3, grantedAt: 1_700 });
        expect(happyAgentArtifactMemoryGrantRead({ grant: null })).toBeNull();
        expect(
            happyAgentArtifactMemoryGrantRead({ grant: { access: "admin", version: 1 } }),
        ).toBeNull();
    });

    it("calls only the member's own route, and keeps a refusal's words", async () => {
        const sent: string[] = [];
        const client = happyAgentArtifactMemoryAccessClientCreate(async (method, path, body) => {
            sent.push(`${method} ${path} ${JSON.stringify(body ?? null)}`);
            if (method === "PUT")
                throw new HappyCloudRequestRefusal(
                    "You may not write content here.",
                    "forbidden",
                    403,
                    undefined,
                );
            return { grant: null };
        });
        const id = "art 1" as HappyAgentArtifactId;
        await expect(client.grantRead(id)).resolves.toBeNull();
        await expect(client.grantWrite(id, "write", 2)).rejects.toMatchObject({
            message: "You may not write content here.",
            code: "forbidden",
        });
        await client.grantRevoke(id);
        expect(sent).toEqual([
            "GET v0/artifacts/art%201/memory-access null",
            'PUT v0/artifacts/art%201/memory-access {"access":"write","version":2}',
            "DELETE v0/artifacts/art%201/memory-access null",
        ]);
    });
});

const ID = "art_crm" as HappyAgentArtifactId;
const ENTRY = { path: "index.html", mimeType: "text/html", size: 64, sha256: "a".repeat(64) };

function artifact(latestVersion: number): Artifact {
    return {
        id: ID,
        type: "html",
        title: "CRM",
        status: "active",
        latestVersion,
        live: null,
        entry: ENTRY,
        fileCount: 1,
        size: ENTRY.size,
        source: { kind: "agent", agentId: "agt_1" },
        createdBy: { kind: "agent", agentId: "agt_1", botId: null },
        createdAt: 1,
        updatedBy: { kind: "agent", agentId: "agt_1", botId: null },
        updatedSource: { kind: "agent", agentId: "agt_1" },
        updatedAt: 1,
        deletedBy: null,
        deletedSource: null,
        deletedAt: null,
        version: `v${String(latestVersion)}`,
    } as unknown as Artifact;
}

function version(number: number): ArtifactVersion {
    return {
        artifactId: ID,
        number,
        title: "CRM",
        entry: ENTRY,
        files: [ENTRY],
        createdBy: { kind: "agent", agentId: "agt_1", botId: null },
        source: { kind: "agent", agentId: "agt_1" },
        createdAt: number,
    } as unknown as ArtifactVersion;
}

/** An HTML app at version 2 whose page is `html`, served as a site unless `site` is false. */
function open(options: {
    readonly html: string;
    readonly grant: HappyAgentArtifactMemoryGrant | null;
    readonly site?: boolean;
    readonly refuse?: boolean;
}) {
    const sent: string[] = [];
    let grant = options.grant;
    const client = {
        getArtifact: async () => ({ artifact: artifact(2) }),
        listArtifactVersions: async () => ({
            versions: [version(2), version(1)],
            nextPageCursor: null,
        }),
        getArtifactVersion: async (_id: string, number: number) => ({ version: version(number) }),
        getArtifactFile: async () => ({
            data: new TextEncoder().encode(options.html).buffer,
            contentType: "text/html",
        }),
        artifactFileUrl: (id: string, number: number, path: string) =>
            `https://daemon/v0/artifacts/${id}/versions/${String(number)}/files/${path}`,
    };
    const sync = happyAgentSyncCreate();
    const viewer = happyAgentArtifactViewerStoreCreate({
        client: client as never,
        sync: sync.source,
        ...(options.site === false
            ? {}
            : {
                  siteOpen: async (_id, number) => ({
                      type: "opened" as const,
                      url: `happy-artifact://${String(number)}/index.html`,
                  }),
              }),
        memoryAccess: {
            grantRead: async () => {
                sent.push("read");
                return grant;
            },
            grantWrite: async (_id, access, number) => {
                sent.push(`${access}@${String(number)}`);
                if (options.refuse)
                    throw new HappyCloudRequestRefusal("No.", "forbidden", 403, undefined);
                grant = { access, version: number, grantedAt: 5 };
                return grant;
            },
            grantRevoke: async () => {
                sent.push("revoke");
                grant = null;
            },
        },
    });
    viewer.subscribe(() => undefined);
    sync.writer.bootstrapReceived({ cursor: "0001" } as never);
    viewer.artifactOpen(ID);
    return { viewer, sent };
}

const ASKS = '<meta name="happy-memory" content="write"><p>CRM</p>';

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
async function until(check: () => boolean): Promise<void> {
    for (let attempt = 0; attempt < 200 && !check(); attempt += 1) await settle();
    expect(check()).toBe(true);
}

describe("an app asking to change memory", () => {
    it("asks a reader who never answered, and records their yes for the version on screen", async () => {
        const { viewer, sent } = open({ html: ASKS, grant: null });
        await until(() => viewer.get().memoryAccess.phase === "ready");
        expect(viewer.get().memoryAccess).toEqual({
            phase: "ready",
            requested: true,
            grant: null,
            prompt: true,
            saving: false,
        });
        viewer.memoryAccessAllow();
        expect(viewer.get().memoryAccess).toMatchObject({ saving: true });
        await until(() => {
            const access = viewer.get().memoryAccess;
            return access.phase === "ready" && !access.saving;
        });
        expect(viewer.get().memoryAccess).toEqual({
            phase: "ready",
            requested: true,
            grant: { access: "write", version: 2, grantedAt: 5 },
            prompt: false,
            saving: false,
        });
        expect(sent).toEqual(["read", "write@2"]);
    });

    it("keeps a no as a read-only grant, so it is not asked again", async () => {
        const { viewer, sent } = open({ html: ASKS, grant: null });
        await until(() => viewer.get().memoryAccess.phase === "ready");
        viewer.memoryAccessDecline();
        await until(
            () =>
                viewer.get().memoryAccess.phase === "ready" &&
                !(viewer.get().memoryAccess as { saving: boolean }).saving,
        );
        expect(viewer.get().memoryAccess).toMatchObject({
            grant: { access: "read" },
            prompt: false,
        });
        expect(sent).toEqual(["read", "read@2"]);
    });

    it("does not ask a reader who already answered", async () => {
        const { viewer } = open({
            html: ASKS,
            grant: { access: "read", version: 1, grantedAt: 1 },
        });
        await until(() => viewer.get().memoryAccess.phase === "ready");
        expect(viewer.get().memoryAccess).toMatchObject({ requested: true, prompt: false });
    });

    it("takes a grant back without asking again while the app is open", async () => {
        const { viewer, sent } = open({
            html: ASKS,
            grant: { access: "write", version: 1, grantedAt: 1 },
        });
        await until(() => viewer.get().memoryAccess.phase === "ready");
        viewer.memoryAccessRevoke();
        await until(
            () =>
                viewer.get().memoryAccess.phase === "ready" &&
                !(viewer.get().memoryAccess as { saving: boolean }).saving,
        );
        expect(viewer.get().memoryAccess).toMatchObject({ grant: null, prompt: false });
        expect(sent).toEqual(["read", "revoke"]);
    });

    it("shows a refusal in the cluster's words, as the reader's own", async () => {
        const { viewer } = open({ html: ASKS, grant: null, refuse: true });
        await until(() => viewer.get().memoryAccess.phase === "ready");
        viewer.memoryAccessAllow();
        await until(() => {
            const access = viewer.get().memoryAccess;
            return access.phase === "ready" && access.error !== undefined;
        });
        const access = viewer.get().memoryAccess;
        if (access.phase !== "ready") throw new Error("expected ready");
        expect(access.error?.message).toBe("No.");
        expect(access.error?.code).toBe("forbidden");
        expect(access.prompt).toBe(true);
        viewer.memoryAccessErrorDismiss();
        expect(viewer.get().memoryAccess).not.toHaveProperty("error");
    });

    it("asks nothing of a page that asks nothing, and still shows a grant it holds", async () => {
        const { viewer } = open({
            html: "<p>plain</p>",
            grant: { access: "write", version: 1, grantedAt: 1 },
        });
        await until(() => viewer.get().memoryAccess.phase === "ready");
        expect(viewer.get().memoryAccess).toMatchObject({
            requested: false,
            prompt: false,
            grant: { access: "write" },
        });
    });

    it("asks nothing of a page shown as a static preview, where no script runs", async () => {
        const { viewer, sent } = open({ html: ASKS, grant: null, site: false });
        await until(() => viewer.get().content.type === "html");
        expect(viewer.get().memoryAccess).toEqual({ phase: "none" });
        expect(sent).toEqual([]);
    });
});
