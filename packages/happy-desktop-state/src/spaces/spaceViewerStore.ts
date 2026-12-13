import { Type } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import { createStore } from "zustand/vanilla";
import {
    happyAgentArtifactMemoryGrantRead,
    happyAgentArtifactMemoryRequestRead,
} from "../artifacts/artifactMemoryAccess.js";
import type { HappyAgentArtifactMemoryAccess } from "../artifacts/artifactViewerStore.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import { UserError } from "../types.js";
import {
    spaceAppCreate,
    type SpaceAppRequest,
    type SpaceFiles,
    type SpaceResponse,
} from "./spaceApp.js";
import { spaceMembershipUpdate } from "./spaceCatalogStore.js";
import { spaceFollowCreate } from "./spaceFollow.js";
import type { HappyAgentSpaceLink } from "./spaceLink.js";
import { spacePath, spaceRead, spaceVersionRead, type HappyAgentSpace } from "./spaceRead.js";

// Only the scoped API reflects installation and policy. The grant management endpoint
// alone returns a null grant even when Memory isn't installed.
const accessLevel = Type.Union([Type.Literal("read"), Type.Literal("write")]);
const memoryStatus = Type.Object({
    access: accessLevel,
    maySeekWrite: Type.Boolean(),
    grant: Type.Union([Type.Null(), Type.Object({ access: accessLevel })]),
});

function memoryStatusRead(value: unknown) {
    if (!Value.Check(memoryStatus, value)) return undefined;
    const grant = happyAgentArtifactMemoryGrantRead(value);
    // A reader can still revoke a previous grant if policy has since changed.
    if (!value.maySeekWrite && grant?.access !== "write") return undefined;
    return { grant, canWrite: value.access === "write" && grant?.access === "write" };
}

type SpaceMemory =
    | Exclude<HappyAgentArtifactMemoryAccess, { phase: "ready" }>
    | (Extract<HappyAgentArtifactMemoryAccess, { phase: "ready" }> & {
          readonly canWrite: boolean;
      });

/** Keep the revision the person saw, including while another editor is saving. */
export type SpaceDialog = { readonly space: HappyAgentSpace } & (
    | {
          readonly kind: "share";
          readonly audience: "server" | "users";
          readonly userIds: readonly string[];
          readonly query: string;
      }
    | { readonly kind: "fork"; readonly version: number; readonly title: string }
    | { readonly kind: "publish" | "discard" | "delete" }
);
export interface SpaceViewerSnapshot {
    readonly preview: boolean;
    readonly space?: HappyAgentSpace;
    readonly page?: { readonly number: number; readonly title: string; readonly files: SpaceFiles };
    readonly memory: SpaceMemory;
    readonly dialog?: SpaceDialog;
    readonly action?: SpaceDialog["kind"] | "membership";
    readonly loading: boolean;
    readonly error?: UserError;
    readonly actionError?: UserError;
}

export interface HappyAgentSpaceViewerStore {
    get(): SpaceViewerSnapshot;
    subscribe(listener: () => void): () => void;
    appRequest(input: SpaceAppRequest): Promise<Response>;
    membershipUpdate(joined: boolean): void;
    dialogOpen(kind: SpaceDialog["kind"]): void;
    dialogClose(): void;
    dialogSubmit(): Promise<HappyAgentSpaceLink | "catalog" | undefined>;
    sharingAudienceUpdate(audience: "server" | "users"): void;
    sharingQueryUpdate(query: string): void;
    sharingUserToggle(id: string): void;
    forkTitleUpdate(title: string): void;
    memoryPromptUpdate(open: boolean): void;
    memoryAccessUpdate(access: "write" | null): void;
    errorDismiss(): void;
    [Symbol.dispose](): void;
}

export function spaceViewerStoreCreate(
    deps: {
        readonly request: HappyCloudRequest;
        readonly response: SpaceResponse;
        readonly sync: HappyAgentSync;
        titleRead(title: string): void;
        removed(): void;
    },
    id: string,
    preview: boolean,
): HappyAgentSpaceViewerStore {
    const { request } = deps;
    const path = spacePath(id);
    const scope = `${path}${preview ? "/preview" : ""}`;
    const memoryPath = `${scope}/memory-access`;
    const app = spaceAppCreate(deps.response, id, preview);
    const initial: SpaceViewerSnapshot = { preview, loading: true, memory: { phase: "none" } };
    const state = createStore<SpaceViewerSnapshot>()(() => initial);
    let disposed = false;
    let memoryRevision = 0;
    let promptDismissed = false;
    let subscriptions = 0;
    let lifetime = 0;
    const follow = spaceFollowCreate(
        deps.sync,
        async (signal) => {
            const info = spaceRead(await request("GET", path, undefined, undefined, signal), id);
            if (signal.aborted) return;
            deps.titleRead(info.title);
            const number = preview ? info.draftVersion : info.publishedVersion;
            if (number === null) {
                state.setState({
                    space: info,
                    page: undefined,
                    memory: { phase: "none" },
                    loading: false,
                    error: undefined,
                });
                return;
            }
            const shown = state.getState().page;
            const changed = shown?.number !== number;
            const revision = memoryRevision;
            const permission = request(
                "GET",
                `${scope}/api/v1/memory/access`,
                undefined,
                undefined,
                signal,
            ).then(memoryStatusRead, () => undefined);
            let page: NonNullable<SpaceViewerSnapshot["page"]>;
            let space = info;
            if (!shown || changed) {
                const answer = spaceVersionRead(
                    await request(
                        "GET",
                        `${path}/versions/${preview ? "preview" : "latest"}`,
                        undefined,
                        undefined,
                        signal,
                    ),
                    id,
                    preview,
                );
                if (signal.aborted) return;
                const files = await app.filesRead(answer.version, signal);
                page = { number: answer.version.number, title: answer.version.title, files };
                space = answer.space;
            } else page = shown;
            const status = await permission;
            if (signal.aborted) return;
            const held = state.getState().memory;
            const requested =
                changed || held.phase !== "ready"
                    ? happyAgentArtifactMemoryRequestRead(
                          new TextDecoder().decode(page.files.get("index.html")!.bytes),
                      ) === "write"
                    : held.requested;
            const memory: SpaceMemory =
                revision !== memoryRevision || (held.phase === "ready" && held.saving)
                    ? held
                    : status === undefined
                      ? { phase: "none" }
                      : {
                            phase: "ready",
                            requested,
                            ...status,
                            prompt:
                                status.grant?.access !== "write" &&
                                ((held.phase === "ready" && held.prompt) ||
                                    (requested && !status.grant && !promptDismissed)),
                            saving: false,
                        };
            state.setState({ space, page, memory, loading: false, error: undefined });
        },
        (error) => {
            const revoked =
                error instanceof HappyCloudRequestRefusal &&
                [401, 403, 404, 410].includes(error.status);
            if (revoked) {
                deps.removed();
                lifetime++;
                state.setState({ ...initial, loading: false, error }, true);
            } else state.setState({ loading: false, error });
        },
    );
    const shareUpdate = (
        update: (dialog: Extract<SpaceDialog, { kind: "share" }>) => SpaceDialog,
    ) => {
        const { dialog, action } = state.getState();
        if (dialog?.kind === "share" && !action) state.setState({ dialog: update(dialog) });
    };
    const actionFailed = (error: unknown) => {
        if (disposed) return;
        state.setState({ action: undefined, actionError: happyAgentUserError(error) });
        follow.load();
    };
    return {
        get: state.getState,
        subscribe(listener) {
            subscriptions++;
            const unsubscribe = follow.subscribe(state.subscribe(listener));
            return () => {
                unsubscribe();
                if (--subscriptions > 0) return;
                // A page can hold hundreds of MB and a reader's private files. Recheck
                // access from scratch after leaving, even for a return via Back.
                lifetime++;
                state.setState(initial, true);
            };
        },
        appRequest(input) {
            const { page, memory } = state.getState();
            if (
                !page ||
                disposed ||
                (input.method === "POST" &&
                    input.path.startsWith("/api/v1/memory/") &&
                    (memory.phase !== "ready" || !memory.canWrite || memory.saving))
            )
                return Promise.resolve(new Response(null, { status: 403 }));
            return app.request(input);
        },
        membershipUpdate(joined) {
            const { action, space } = state.getState();
            if (disposed || action || space?.joined === undefined) return;
            const current = lifetime;
            state.setState({ action: "membership", actionError: undefined });
            void spaceMembershipUpdate(request, id, joined).then(
                (confirmed) => {
                    if (disposed || current !== lifetime) return;
                    const latest = state.getState().space;
                    state.setState({
                        action: undefined,
                        ...(latest ? { space: { ...latest, joined: confirmed } } : {}),
                    });
                    follow.load();
                },
                (error: unknown) => {
                    if (current === lifetime) actionFailed(error);
                },
            );
        },
        dialogOpen(kind) {
            const { space, page, action } = state.getState();
            if (disposed || !space || action) return;
            if (kind === "fork") {
                if (page)
                    state.setState({
                        dialog: { kind, space, version: page.number, title: "" },
                        actionError: undefined,
                    });
                return;
            }
            if (!space.sharing) return;
            if (kind === "share") {
                const { sharing } = space;
                state.setState({
                    dialog: {
                        kind,
                        space,
                        audience: sharing.kind,
                        query: "",
                        userIds:
                            sharing.kind === "users"
                                ? sharing.userIds.filter((userId) => userId !== space.ownerUserId)
                                : [],
                    },
                    actionError: undefined,
                });
                return;
            }
            if (
                kind !== "delete" &&
                (space.draftVersion === null ||
                    (kind === "discard" && space.publishedVersion === null))
            )
                return;
            state.setState({ dialog: { kind, space }, actionError: undefined });
        },
        dialogClose() {
            if (!state.getState().action)
                state.setState({ dialog: undefined, actionError: undefined });
        },
        sharingAudienceUpdate: (audience) => shareUpdate((dialog) => ({ ...dialog, audience })),
        sharingQueryUpdate: (query) => shareUpdate((dialog) => ({ ...dialog, query })),
        sharingUserToggle: (userId) =>
            shareUpdate((dialog) => ({
                ...dialog,
                userIds: dialog.userIds.includes(userId)
                    ? dialog.userIds.filter((item) => item !== userId)
                    : [...dialog.userIds, userId],
            })),
        forkTitleUpdate(title) {
            const { dialog, action } = state.getState();
            if (dialog?.kind === "fork" && !action)
                state.setState({ dialog: { ...dialog, title } });
        },
        async dialogSubmit() {
            const { dialog, action } = state.getState();
            if (disposed || !dialog || action) return;
            const current = lifetime;
            const { space, kind } = dialog;
            const headers = { "if-match": space.version };
            state.setState({ action: kind, actionError: undefined });
            try {
                if (kind === "fork") {
                    const title = dialog.title.trim();
                    const copy = spaceRead(
                        await request("POST", `${path}/fork`, {
                            version: dialog.version,
                            ...(title ? { title } : {}),
                        }),
                    );
                    if (disposed || current !== lifetime) return;
                    state.setState({ action: undefined, dialog: undefined });
                    return { spaceId: copy.id, preview: true };
                }
                if (kind === "delete") {
                    await request("POST", `${path}/delete`, {}, headers);
                    if (disposed || current !== lifetime) return;
                    state.setState(initial, true);
                    deps.removed();
                    return "catalog";
                }
                const result =
                    kind === "share"
                        ? await request(
                              "PUT",
                              `${path}/sharing`,
                              dialog.audience === "server"
                                  ? { kind: "server" }
                                  : { kind: "users", userIds: dialog.userIds },
                              headers,
                          )
                        : await request(
                              "POST",
                              `${path}/${kind}`,
                              { draftVersion: space.draftVersion },
                              headers,
                          );
                const updated = spaceRead(result, id);
                if (disposed || current !== lifetime) return;
                follow.cancel();
                state.setState({ space: updated, action: undefined, dialog: undefined });
                follow.load();
                if (preview && kind !== "share") return { spaceId: id, preview: false };
            } catch (error) {
                if (current === lifetime) actionFailed(error);
            }
        },
        memoryPromptUpdate(open) {
            const { memory } = state.getState();
            if (
                disposed ||
                memory.phase !== "ready" ||
                memory.saving ||
                memory.grant?.access === "write"
            )
                return;
            promptDismissed = !open;
            state.setState({ memory: { ...memory, prompt: open, error: undefined } });
        },
        memoryAccessUpdate(access) {
            const current = lifetime;
            const { memory } = state.getState();
            if (disposed || memory.phase !== "ready" || memory.saving) return;
            if (access === "write" ? !memory.prompt : memory.grant?.access !== "write") return;
            memoryRevision++;
            state.setState({ memory: { ...memory, saving: true, error: undefined } });
            const save =
                access === null
                    ? request("DELETE", memoryPath)
                    : request("PUT", memoryPath, { access });
            void save
                .then((answer) => {
                    if (disposed || current !== lifetime) return;
                    const grant =
                        access === null ? null : happyAgentArtifactMemoryGrantRead(answer);
                    if (access !== null && grant?.access !== access)
                        throw new UserError("The server did not save the memory permission.");
                    promptDismissed = true;
                    memoryRevision++;
                    state.setState({
                        memory: {
                            ...memory,
                            grant,
                            canWrite: grant?.access === "write",
                            saving: false,
                            prompt: false,
                            error: undefined,
                        },
                    });
                })
                .catch((error: unknown) => {
                    if (!disposed && current === lifetime)
                        state.setState({
                            memory: { ...memory, saving: false, error: happyAgentUserError(error) },
                        });
                });
        },
        errorDismiss() {
            const { memory } = state.getState();
            state.setState({
                actionError: undefined,
                ...(memory.phase === "ready" ? { memory: { ...memory, error: undefined } } : {}),
            });
        },
        [Symbol.dispose]() {
            disposed = true;
            follow[Symbol.dispose]();
            state.setState(initial, true);
        },
    };
}
