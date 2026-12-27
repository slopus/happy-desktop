import type { HappyAgentClient } from "happy-desktop-client";
import { HappyAgentApiError } from "happy-desktop-client";
import type { HappyAgentArtifactId } from "../artifacts/artifactTypes.js";
import type { HappyAgentConnection } from "../happyAgentConnection/types.js";
import type { HappyMessagingChannelId } from "../messaging/messagingTypes.js";
import { spacePath } from "../spaces/spaceRead.js";
import { serverProjectPath } from "../serverProjects/serverProjectRead.js";
import { happyAgentSurfaceNameOf } from "../surfaces/surfaceCatalogStore.js";
import type { HappyAgentSurfaceId } from "../surfaces/surfaceTypes.js";
import type { UserError } from "../types.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";
import {
    happyAgentProfilePhotoRead,
    happyAgentProfilePhotoSourceCheck,
    happyAgentProfilePhotoSourceError,
    type HappyAgentProfilePhotoCodec,
    type HappyAgentProfilePhotoCropRegion,
    type HappyAgentProfilePhotoCropSource,
} from "./happyAgentProfilePhoto.js";
import type { HappyAgentProfilePhotoCropView } from "./happyAgentProfileStore.js";
import { happyAgentSidebarFolderPath } from "./happyAgentSidebarLayout.js";
import { happyAgentUserError } from "./happyAgentSupport.js";
import type {
    HappyAgentAvatarImage,
    HappyAgentBotId,
    HappyAgentEntityIcon,
    HappyAgentEntityIconSet,
    HappyAgentTaskId,
} from "./happyAgentTypes.js";

/**
 * What can wear an icon of its own, a picture a person or an agent put on it,
 * with the name a refusal calls it by.
 */
export type HappyAgentEntityAvatarTarget =
    | { readonly kind: "task"; readonly taskId: HappyAgentTaskId; readonly name: string }
    | { readonly kind: "space"; readonly spaceId: string; readonly name: string }
    /** A Happy Cloud server's project (`features.projects`), which only its owner changes. */
    | { readonly kind: "project"; readonly projectId: string; readonly name: string }
    /** A folder of the sidebar, which anyone who has it changes, as they rename it. */
    | { readonly kind: "folder"; readonly folderId: string; readonly name: string }
    | {
          readonly kind: "channel";
          readonly channelId: HappyMessagingChannelId;
          readonly name: string;
      }
    | {
          readonly kind: "artifact";
          readonly artifactId: HappyAgentArtifactId;
          readonly name: string;
          /** Whether the reader may rename it, which the picker's name field does. */
          readonly renameable?: boolean;
      }
    // Under `capabilities.entityAvatarsEverywhere`, every other entity with a picture,
    // with what it wore when the picker opened, which the picker's preview draws.
    | {
          readonly kind: "automaton";
          readonly automatonId: string;
          readonly name: string;
          readonly avatar: HappyAgentEntityIconPickerWorn | null;
      }
    | {
          readonly kind: "repository";
          readonly repositoryId: string;
          readonly name: string;
          readonly avatar: HappyAgentEntityIconPickerWorn | null;
      }
    /**
     * A vault, which its server gives a name and a picture but no icons. The
     * team's Policy vault keeps its name (`renameable: false`), except on Happy Cloud.
     */
    | {
          readonly kind: "vault";
          readonly surfaceId: HappyAgentSurfaceId;
          readonly name: string;
          readonly renameable?: boolean;
      }
    /** The server's own picture. */
    | {
          readonly kind: "node";
          readonly name: string;
          readonly avatar: HappyAgentEntityIconPickerWorn | null;
      };

/**
 * One icon of the picker's grid, as the server draws it: a tinted one in the
 * colour the picker holds, with its dark tone where the server has one, or a
 * full-colour one.
 */
export interface HappyAgentEntityIconTile {
    readonly name: string;
    readonly url: string;
    /** The same icon in its colour's dark tone, for a dark theme; absent from older servers. */
    readonly darkUrl?: string;
    /**
     * A full-colour icon's section, under which the picker groups it; absent
     * until the server's catalog gives sections, when they all share one.
     */
    readonly section?: string;
}

/** One emoji of the picker's grid (`capabilities.entityEmoji`), drawn as text in the platform's emoji font. */
export interface HappyAgentEntityEmojiTile {
    readonly emoji: string;
    readonly name: string;
    /** smileys, people, animals, food, travel, activities, objects, symbols or flags. */
    readonly category: string;
    readonly keywords: readonly string[];
}

/**
 * The picker's tabs, by the kind each puts on: `art`, the full-colour icons
 * shown first as "Icons"; `icons`, the tinted ones with their colours, shown
 * as "Minimal"; and `emoji`.
 */
export type HappyAgentEntityIconPickerTab = "icons" | "art" | "emoji";

/** What the target wears, or was given here last, as the picker rings it. */
export type HappyAgentEntityIconChosen =
    | { readonly kind: "icon"; readonly name: string }
    | { readonly kind: "art"; readonly name: string }
    | { readonly kind: "emoji"; readonly emoji: string };

/**
 * What the picker edits: a task, a Happy Space, a channel, or a bot. A bot's
 * picture is put up and taken away by its owner, through the bot's own route.
 */
export type HappyAgentEntityIconPickerTarget =
    | HappyAgentEntityAvatarTarget
    | { readonly kind: "bot"; readonly botId: HappyAgentBotId; readonly name: string };

/** A picture or icon an entity wears: its address, and which icon it is when it is one. */
export interface HappyAgentEntityIconPickerWorn {
    readonly url: string;
    readonly icon?: HappyAgentEntityIcon;
}

/**
 * The picker of a name and an icon, open on one target. Where the target's
 * server keeps icons for it, it offers a tab for each kind it keeps
 * (`capabilities.entityIcons`, `entityArt`, `entityEmoji`; a bot's also needs
 * `entityPictures`), from the server's catalog (`GET /v0/entity-icons`), read
 * once a connection and kept; anywhere else only the name and a picture.
 */
export interface HappyAgentEntityIconPicker {
    readonly target: HappyAgentEntityIconPickerTarget;
    /** The tabs offered, in order; none where only the name and a picture can be changed. */
    readonly tabs: readonly HappyAgentEntityIconPickerTab[];
    /** The tab shown: the one matching what the target wears, at first. */
    readonly tab: HappyAgentEntityIconPickerTab;
    /** Where it was asked for, in window coordinates: the popover hangs from here. */
    readonly at: { readonly x: number; readonly y: number };
    /** Whether the target wears an icon of any kind, so it can be taken away. */
    readonly pictured: boolean;
    readonly chosen?: HappyAgentEntityIconChosen;
    /**
     * Whether the target wears a custom tinted icon and nothing was picked
     * since: a colour then re-tints that icon.
     */
    readonly custom: boolean;
    /** The server's tinted icons in its order, each in `color`; empty until read. */
    readonly tiles: readonly HappyAgentEntityIconTile[];
    /** The server's full-colour icons; empty until read or where it keeps none. */
    readonly art: readonly HappyAgentEntityIconTile[];
    /** The server's emoji in its order; empty until read or where it keeps none. */
    readonly emoji: readonly HappyAgentEntityEmojiTile[];
    /** The server's colours, lower-case `#rrggbb`; empty until read. */
    readonly colors: readonly string[];
    /** Each colour's tone for a dark theme, by index; empty from an older server. */
    readonly darkColors: readonly string[];
    readonly catalog: "loading" | "ready" | "failed";
    /** The colour being picked; empty until the colours are read. */
    readonly color: string;
}

export interface HappyAgentEntityAvatarsSnapshot {
    /** Why the last icon change was refused, and what it was for, until the next one. */
    readonly failure?: { readonly name: string; readonly error: UserError };
    readonly picker?: HappyAgentEntityIconPicker;
    /**
     * A picked picture that is not square, being cropped before it is put on
     * its target: the server takes only squares.
     */
    readonly crop?: {
        readonly target: HappyAgentEntityAvatarTarget;
        readonly view: HappyAgentProfilePhotoCropView;
    };
}

/**
 * Changing the icon of a task, a Happy Space, a channel, or an artifact, on a
 * server that says `capabilities.entityAvatars`. Nothing here is the icon
 * itself: the host's update event for the thing brings it back to wherever it
 * is drawn, as it does when an agent sets one. A refusal is kept until the
 * next change or its dismissal.
 */
export interface HappyAgentEntityAvatarsStore {
    get(): HappyAgentEntityAvatarsSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * Puts a picture the reader picked on the target, once the file is one an
     * icon can be. A square picture goes straight up; any other is first
     * offered for cropping (`crop`). A newer choice or removal for the same
     * target supersedes it.
     */
    avatarChoose(target: HappyAgentEntityAvatarTarget, file: Blob): void;
    /** Puts the chosen square of the picture being cropped on its target. */
    cropConfirm(region: HappyAgentProfilePhotoCropRegion): void;
    cropCancel(): void;
    avatarRemove(target: HappyAgentEntityAvatarTarget): void;
    /**
     * Opens the picker of a name and an icon on a task, a Happy Space, a
     * channel or a bot, with the grid and colours where its server keeps
     * built-in icons for it.
     */
    /** Whether a Space's name can be changed in the picker (`capabilities.entityPictures`). */
    spaceRenameOffered(): boolean;
    /**
     * Whether automata, artifacts, repositories and the server take a name and
     * icon in the picker too (`capabilities.entityAvatarsEverywhere`).
     */
    everywhereOffered(): boolean;
    /** Renames an artifact at its current version, as the picker's name field does. */
    artifactRename(artifactId: HappyAgentArtifactId, name: string): void;
    /** Renames a vault, as the picker's name field does. */
    vaultRename(surfaceId: HappyAgentSurfaceId, name: string): void;
    pickerOpen(
        target: HappyAgentEntityIconPickerTarget,
        at: { readonly x: number; readonly y: number },
        /** What the target wears now: an icon, a picture (`true`), or nothing. */
        current: HappyAgentEntityIcon | boolean,
    ): void;
    pickerClose(): void;
    /**
     * Picks the colour: the grid is drawn in it, and an icon the target wears
     * or was given here is put on again in it.
     */
    pickerColorChoose(color: string): void;
    /**
     * Puts the named tinted icon, in the picker's colour, on its target. The
     * target's own update brings it back; nothing is drawn ahead of the server.
     */
    pickerIconChoose(name: string): void;
    /** Puts the named full-colour icon on the target, as `pickerIconChoose` does. */
    pickerArtChoose(name: string): void;
    /** Puts an emoji on the target, as `pickerIconChoose` does. */
    pickerEmojiChoose(emoji: string): void;
    pickerTabChoose(tab: HappyAgentEntityIconPickerTab): void;
    failureDismiss(): void;
    [Symbol.dispose](): void;
}

export interface HappyAgentEntityAvatarsDeps {
    readonly request: HappyCloudRequest;
    /** Where the server serves its icons from. */
    readonly endpoint: string;
    /**
     * Decodes and draws pictures, where the host can: without it a picture
     * goes up as it was picked, and the server refuses one that is not square.
     */
    readonly codec?: HappyAgentProfilePhotoCodec;
    /** Whether the server keeps built-in icons (`capabilities.entityIcons`). */
    readonly iconsOffered: () => boolean;
    /** Whether bots wear icons and Spaces are renamed too (`capabilities.entityPictures`). */
    readonly picturesOffered: () => boolean;
    /** Whether the server keeps full-colour icons (`capabilities.entityArt`). */
    readonly artOffered: () => boolean;
    /** Whether the server keeps emoji (`capabilities.entityEmoji`). */
    readonly emojiOffered: () => boolean;
    /**
     * Whether automata, artifacts, repositories and the server itself take
     * every kind too (`capabilities.entityAvatarsEverywhere`).
     */
    readonly everywhereOffered: () => boolean;
    readonly client: Pick<
        HappyAgentClient,
        | "getArtifact"
        | "setArtifactImage"
        | "removeArtifactImage"
        | "updateArtifact"
        | "updateVault"
    >;
    readonly connectActions: Pick<
        HappyAgentConnection,
        | "setTaskAvatar"
        | "setTaskAvatarIcon"
        | "deleteTaskAvatar"
        | "setBotAvatarIcon"
        | "avatarWait"
    >;
}

function targetKey(
    target: HappyAgentEntityIconPickerTarget | HappyAgentEntityAvatarTarget,
): string {
    switch (target.kind) {
        case "bot":
            return `bot:${target.botId}`;
        case "task":
            return `task:${target.taskId}`;
        case "space":
            return `space:${target.spaceId}`;
        case "project":
            return `project:${target.projectId}`;
        case "folder":
            return `folder:${target.folderId}`;
        case "channel":
            return `channel:${target.channelId}`;
        case "artifact":
            return `artifact:${target.artifactId}`;
        case "automaton":
            return `automaton:${target.automatonId}`;
        case "repository":
            return `repository:${target.repositoryId}`;
        case "vault":
            return `vault:${target.surfaceId}`;
        case "node":
            return "node";
    }
}

const COLOR = /^#[0-9a-f]{6}$/u;

interface Catalog {
    readonly names: readonly string[];
    readonly colors: readonly string[];
    /** Parallel to `colors`, or empty where the server gives no dark tones. */
    readonly darkColors: readonly string[];
    readonly art: readonly string[];
    /** Each art name's section title, from `artSections`; empty from a server without them. */
    readonly artSections: ReadonlyMap<string, string>;
    readonly emoji: readonly HappyAgentEntityEmojiTile[];
}

function namesOf(value: unknown): string[] {
    return Array.isArray(value)
        ? value.filter((name): name is string => typeof name === "string" && name !== "")
        : [];
}

/** The server's catalog, or undefined for an answer that is not one. */
function catalogRead(value: unknown): Catalog | undefined {
    if (typeof value !== "object" || value === null) return undefined;
    const answer = value as Readonly<Record<string, unknown>>;
    if (!Array.isArray(answer.icons) || !Array.isArray(answer.colors)) return undefined;
    const names = namesOf(answer.icons);
    const colors = answer.colors.filter(
        (color): color is string => typeof color === "string" && COLOR.test(color),
    );
    if (names.length === 0 || colors.length === 0 || colors.length !== answer.colors.length)
        return undefined;
    const dark = Array.isArray(answer.darkColors) ? answer.darkColors : [];
    const darkColors =
        dark.length === colors.length &&
        dark.every((color) => typeof color === "string" && COLOR.test(color))
            ? (dark as string[])
            : [];
    const emoji = (Array.isArray(answer.emoji) ? answer.emoji : []).flatMap((entry: unknown) => {
        if (typeof entry !== "object" || entry === null) return [];
        const item = entry as Readonly<Record<string, unknown>>;
        return typeof item.emoji === "string" &&
            item.emoji !== "" &&
            typeof item.name === "string" &&
            typeof item.category === "string"
            ? [
                  {
                      emoji: item.emoji,
                      name: item.name,
                      category: item.category,
                      keywords: namesOf(item.keywords),
                  },
              ]
            : [];
    });
    // `artSections` ([{id, title, names}], in order) groups the art the picker
    // shows; flattened it is `art`. Without it the art is one unnamed section.
    const artSections = new Map<string, string>();
    const sectioned: string[] = [];
    for (const entry of Array.isArray(answer.artSections) ? answer.artSections : []) {
        if (typeof entry !== "object" || entry === null) continue;
        const section = entry as Readonly<Record<string, unknown>>;
        if (typeof section.title !== "string") continue;
        for (const name of namesOf(section.names)) {
            if (artSections.has(name)) continue;
            artSections.set(name, section.title);
            sectioned.push(name);
        }
    }
    const art = sectioned.length > 0 ? sectioned : namesOf(answer.art);
    return { names, colors, darkColors, art, artSections, emoji };
}

/** The largest side a picked picture is put up at. */
const PICTURE_MAX = 1024;
/** Lossless, so a picture's transparency is kept. */
const PICTURE_ENCODING = "image/png";

function base64Of(data: ArrayBuffer): string {
    const bytes = new Uint8Array(data);
    let binary = "";
    for (let index = 0; index < bytes.length; index += 0x8000)
        binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
    return btoa(binary);
}

export function happyAgentEntityAvatarsStoreCreate(
    deps: HappyAgentEntityAvatarsDeps,
): HappyAgentEntityAvatarsStore {
    let snapshot: HappyAgentEntityAvatarsSnapshot = {};
    const listeners = new Set<() => void>();
    let disposed = false;
    /** The newest change asked for each target, so an older answer says nothing. */
    const latest = new Map<string, object>();
    /** The snapshot with its failure and picker replaced, absent ones left out. */
    const snapshotWith = (
        failure: HappyAgentEntityAvatarsSnapshot["failure"],
        picker: HappyAgentEntityIconPicker | undefined,
    ): HappyAgentEntityAvatarsSnapshot => ({
        ...(failure ? { failure } : {}),
        ...(picker ? { picker } : {}),
        ...(snapshot.crop ? { crop: snapshot.crop } : {}),
    });
    /** The picture being cropped, open until it is used or let go. */
    let cropSource: HappyAgentProfilePhotoCropSource | undefined;
    const cropClose = (): void => {
        cropSource?.close();
        cropSource = undefined;
    };
    const publish = (next: HappyAgentEntityAvatarsSnapshot): void => {
        snapshot = next;
        for (const listener of listeners) listener();
    };

    /** An artifact's picture is guarded by its version, read fresh, and read again once if it moved. */
    const artifactSend = async (
        artifactId: HappyAgentArtifactId,
        image: HappyAgentAvatarImage | { readonly icon: HappyAgentEntityIconSet } | null,
    ): Promise<void> => {
        const attempt = async (): Promise<void> => {
            const { artifact } = await deps.client.getArtifact(artifactId);
            if (image === null)
                await deps.client.removeArtifactImage(artifactId, { ifMatch: artifact.version });
            else if ("icon" in image)
                await deps.request(
                    "PUT",
                    `v0/artifacts/${encodeURIComponent(artifactId)}/image`,
                    image.icon,
                    { "if-match": artifact.version },
                );
            else
                await deps.client.setArtifactImage(
                    artifactId,
                    { data: base64Of(image.data) },
                    { ifMatch: artifact.version },
                );
        };
        try {
            await attempt();
        } catch (error) {
            if (!(error instanceof HappyAgentApiError) || error.status !== 409) throw error;
            await attempt();
        }
    };

    /** A repository's picture changes at its version (`If-Match`), read first and once again if stale. */
    const repositorySend = async (
        repositoryId: string,
        image: HappyAgentAvatarImage | { readonly icon: HappyAgentEntityIconSet } | null,
    ): Promise<void> => {
        const path = `v0/repositories/${encodeURIComponent(repositoryId)}`;
        const attempt = async (): Promise<void> => {
            const answer = (await deps.request("GET", path)) as {
                readonly repository?: { readonly version?: unknown };
            } | null;
            const version = answer?.repository?.version;
            const headers = typeof version === "string" ? { "if-match": version } : undefined;
            if (image === null) await deps.request("DELETE", `${path}/avatar`, undefined, headers);
            else
                await deps.request(
                    "PUT",
                    `${path}/avatar`,
                    "icon" in image
                        ? image.icon
                        : new Blob([image.data], { type: image.contentType }),
                    headers,
                );
        };
        try {
            await attempt();
        } catch (error) {
            const stale =
                (error instanceof HappyAgentApiError ||
                    error instanceof HappyCloudRequestRefusal) &&
                error.status === 409;
            if (!stale) throw error;
            await attempt();
        }
    };

    const send = async (
        target: HappyAgentEntityIconPickerTarget | HappyAgentEntityAvatarTarget,
        image: HappyAgentAvatarImage | { readonly icon: HappyAgentEntityIconSet } | null,
    ): Promise<void> => {
        switch (target.kind) {
            case "bot":
                // A bot's picture goes up and away through its owner's list; only icons come here.
                if (image === null || !("icon" in image))
                    throw new Error("A bot's picture is changed through its own list.");
                return await deps.connectActions.avatarWait(
                    deps.connectActions.setBotAvatarIcon(target.botId, image.icon),
                );
            case "task":
                return await deps.connectActions.avatarWait(
                    image === null
                        ? deps.connectActions.deleteTaskAvatar(target.taskId)
                        : "icon" in image
                          ? deps.connectActions.setTaskAvatarIcon(target.taskId, image.icon)
                          : deps.connectActions.setTaskAvatar(target.taskId, image),
                );
            case "space":
            case "project":
            case "folder":
            case "channel": {
                const path =
                    target.kind === "space"
                        ? `${spacePath(target.spaceId)}/avatar`
                        : target.kind === "project"
                          ? `${serverProjectPath(target.projectId)}/avatar`
                          : target.kind === "folder"
                            ? `${happyAgentSidebarFolderPath(target.folderId)}/avatar`
                            : `v0/messaging/channels/${encodeURIComponent(target.channelId)}/avatar`;
                if (image === null) await deps.request("DELETE", path);
                else if ("icon" in image) await deps.request("PUT", path, image.icon);
                else
                    await deps.request(
                        "PUT",
                        path,
                        new Blob([image.data], { type: image.contentType }),
                    );
                return;
            }
            case "artifact":
                return await artifactSend(target.artifactId, image);
            case "automaton":
            case "node": {
                const path =
                    target.kind === "node"
                        ? "v0/node/avatar"
                        : `v0/automata/${encodeURIComponent(target.automatonId)}/avatar`;
                if (image === null) await deps.request("DELETE", path);
                else if ("icon" in image) await deps.request("PUT", path, image.icon);
                else
                    await deps.request(
                        "PUT",
                        path,
                        new Blob([image.data], { type: image.contentType }),
                    );
                return;
            }
            case "repository":
                return await repositorySend(target.repositoryId, image);
            case "vault":
                if (image !== null && "icon" in image)
                    throw new Error("A vault wears a picture, not an icon.");
                await deps.client.updateVault(target.surfaceId, {
                    image: image === null ? null : { data: base64Of(image.data) },
                    mutationId: globalThis.crypto.randomUUID(),
                });
                return;
        }
    };

    const change = (
        target: HappyAgentEntityIconPickerTarget | HappyAgentEntityAvatarTarget,
        read: () => Promise<
            HappyAgentAvatarImage | { readonly icon: HappyAgentEntityIconSet } | null
        >,
    ) => {
        if (disposed) return;
        const key = targetKey(target);
        const own = {};
        latest.set(key, own);
        if (snapshot.failure !== undefined) publish(snapshotWith(undefined, snapshot.picker));
        void read()
            .then((image) => {
                if (disposed || latest.get(key) !== own) return;
                return send(target, image);
            })
            .then(
                () => {
                    if (latest.get(key) === own) latest.delete(key);
                },
                (error: unknown) => {
                    if (disposed || latest.get(key) !== own) return;
                    latest.delete(key);
                    publish(
                        snapshotWith(
                            { name: target.name, error: happyAgentUserError(error) },
                            snapshot.picker,
                        ),
                    );
                },
            );
    };

    /** The server's icons and colours, once read; a failed read is tried again on the next open. */
    let catalog: Catalog | undefined;
    let catalogReading: Promise<void> | undefined;
    const base = (): string => `${deps.endpoint.replace(/\/$/u, "")}/v0/entity-icons`;

    const tilesOf = (color: string): HappyAgentEntityIconTile[] =>
        (catalog?.names ?? []).map((name) => {
            const url = `${base()}/${encodeURIComponent(name)}.png?color=${encodeURIComponent(color)}`;
            // Where the server has dark tones, a dark theme asks for one.
            return catalog?.darkColors.length
                ? { name, url, darkUrl: `${url}&theme=dark` }
                : { name, url };
        });
    /** The full-colour icons and emoji, which do not change with the colour: made once per catalog. */
    let artTiles: readonly HappyAgentEntityIconTile[] = [];
    let emojiTiles: readonly HappyAgentEntityEmojiTile[] = [];

    /** The tabs a target is offered: each kind its server keeps; a bot's only with `entityPictures`. */
    const tabsOf = (target: HappyAgentEntityIconPickerTarget): HappyAgentEntityIconPickerTab[] => {
        if (target.kind === "vault") return [];
        if (target.kind === "bot" && !deps.picturesOffered()) return [];
        if (
            (target.kind === "automaton" ||
                target.kind === "repository" ||
                target.kind === "node" ||
                target.kind === "artifact") &&
            !deps.everywhereOffered()
        )
            return [];
        return [
            ...(deps.artOffered() ? (["art"] as const) : []),
            ...(deps.iconsOffered() ? (["icons"] as const) : []),
            ...(deps.emojiOffered() ? (["emoji"] as const) : []),
        ];
    };

    const pickerUpdate = (next: Partial<HappyAgentEntityIconPicker>): void => {
        const picker = snapshot.picker;
        if (picker === undefined) return;
        const merged = { ...picker, ...next };
        publish(
            snapshotWith(
                snapshot.failure,
                merged.color !== picker.color
                    ? { ...merged, tiles: tilesOf(merged.color) }
                    : merged,
            ),
        );
    };

    const catalogRead_ = (): void => {
        if (catalog !== undefined || catalogReading !== undefined) return;
        catalogReading = deps.request("GET", "v0/entity-icons").then(
            (answer) => {
                catalogReading = undefined;
                if (disposed) return;
                catalog = catalogRead(answer);
                const picker = snapshot.picker;
                if (catalog !== undefined) {
                    const sectionOf = catalog.artSections;
                    artTiles = catalog.art.map((name) => {
                        const section = sectionOf.get(name);
                        return {
                            name,
                            url: `${base()}/art/${encodeURIComponent(name)}.png`,
                            ...(section === undefined ? {} : { section }),
                        };
                    });
                    emojiTiles = catalog.emoji;
                }
                if (picker === undefined) return;
                if (catalog === undefined) return pickerUpdate({ catalog: "failed" });
                // A target with no icon yet starts on the server's first colour.
                const color = picker.color === "" ? catalog.colors[0]! : picker.color;
                publish({
                    ...snapshot,
                    picker: {
                        ...picker,
                        catalog: "ready",
                        colors: catalog.colors,
                        darkColors: catalog.darkColors,
                        color,
                        tiles: tilesOf(color),
                        art: artTiles,
                        emoji: emojiTiles,
                    },
                });
            },
            () => {
                catalogReading = undefined;
                if (!disposed) pickerUpdate({ catalog: "failed" });
            },
        );
    };

    /**
     * Sends the picker's tinted icon again in its new colour: the built-in one
     * by name, or the colour alone to re-tint a custom icon. A full-colour icon
     * or an emoji has no colour to change.
     */
    const recolor = (): void => {
        const picker = snapshot.picker;
        if (picker === undefined || !picker.tabs.includes("icons")) return;
        const icon: HappyAgentEntityIconSet | undefined =
            picker.chosen?.kind === "icon"
                ? { kind: "icon", name: picker.chosen.name, color: picker.color }
                : picker.chosen === undefined && picker.custom
                  ? { kind: "icon", color: picker.color }
                  : undefined;
        if (icon !== undefined) change(picker.target, () => Promise.resolve({ icon }));
    };

    /** Puts what was picked on the picker's target, from the tab that offers it. */
    const pickerChoose = (
        tab: HappyAgentEntityIconPickerTab,
        chosen: HappyAgentEntityIconChosen,
        icon: HappyAgentEntityIconSet,
    ): void => {
        const picker = snapshot.picker;
        if (picker === undefined || picker.catalog !== "ready" || !picker.tabs.includes(tab))
            return;
        pickerUpdate({ chosen, custom: false, pictured: true });
        change(picker.target, () => Promise.resolve({ icon }));
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        avatarChoose(target, file) {
            const codec = deps.codec;
            if (codec === undefined) {
                change(target, () => happyAgentProfilePhotoRead(file));
                return;
            }
            if (disposed || snapshot.crop !== undefined) return;
            void (async () => {
                let opened: HappyAgentProfilePhotoCropSource;
                try {
                    await happyAgentProfilePhotoSourceCheck(file);
                    opened = await codec.open(file);
                } catch (error) {
                    if (disposed) return;
                    publish({
                        ...snapshot,
                        failure: {
                            name: target.name,
                            error: happyAgentProfilePhotoSourceError(error),
                        },
                    });
                    return;
                }
                if (disposed || snapshot.crop !== undefined) {
                    opened.close();
                    return;
                }
                if (opened.width === opened.height) {
                    // Square already: drawn as it is, at most 1024 pixels a side.
                    const side = opened.width;
                    change(target, async () => {
                        try {
                            return await happyAgentProfilePhotoRead(
                                await opened.crop(
                                    { x: 0, y: 0, size: side },
                                    Math.min(side, PICTURE_MAX),
                                    PICTURE_ENCODING,
                                ),
                            );
                        } finally {
                            opened.close();
                        }
                    });
                    return;
                }
                cropClose();
                cropSource = opened;
                publish({
                    ...snapshot,
                    crop: {
                        target,
                        view: {
                            imageUrl: opened.imageUrl,
                            width: opened.width,
                            height: opened.height,
                        },
                    },
                });
            })();
        },
        cropConfirm(region) {
            const crop = snapshot.crop;
            const source = cropSource;
            if (crop === undefined || source === undefined) return;
            cropSource = undefined;
            const { crop: _crop, ...rest } = snapshot;
            publish(rest);
            change(crop.target, async () => {
                try {
                    return await happyAgentProfilePhotoRead(
                        await source.crop(
                            region,
                            Math.min(Math.round(region.size), PICTURE_MAX),
                            PICTURE_ENCODING,
                        ),
                    );
                } finally {
                    source.close();
                }
            });
        },
        cropCancel() {
            if (snapshot.crop === undefined) return;
            cropClose();
            const { crop: _crop, ...rest } = snapshot;
            publish(rest);
        },
        avatarRemove: (target) => change(target, () => Promise.resolve(null)),
        spaceRenameOffered: () => deps.picturesOffered(),
        everywhereOffered: () => deps.everywhereOffered(),
        artifactRename(artifactId, name) {
            const title = name.trim();
            if (disposed || title === "") return;
            const mutationId = globalThis.crypto.randomUUID();
            const attempt = async (): Promise<void> => {
                const { artifact } = await deps.client.getArtifact(artifactId);
                if (artifact.title === title) return;
                await deps.client.updateArtifact(
                    artifactId,
                    { title, mutationId },
                    { ifMatch: artifact.version },
                );
            };
            void attempt()
                .catch((error: unknown) => {
                    if (!(error instanceof HappyAgentApiError) || error.status !== 409) throw error;
                    return attempt();
                })
                .catch((error: unknown) => {
                    if (disposed) return;
                    publish(
                        snapshotWith(
                            { name: title, error: happyAgentUserError(error) },
                            snapshot.picker,
                        ),
                    );
                });
        },
        vaultRename(surfaceId, name) {
            const title = happyAgentSurfaceNameOf(name);
            if (disposed || title === "") return;
            void deps.client
                .updateVault(surfaceId, {
                    name: title,
                    mutationId: globalThis.crypto.randomUUID(),
                })
                .catch((error: unknown) => {
                    if (disposed) return;
                    publish(
                        snapshotWith(
                            { name: title, error: happyAgentUserError(error) },
                            snapshot.picker,
                        ),
                    );
                });
        },
        pickerOpen(target, at, current) {
            if (disposed) return;
            const tabs = tabsOf(target);
            const icon = typeof current === "object" ? current : undefined;
            const color =
                (icon?.kind === "icon" ? icon.color : undefined) ?? catalog?.colors[0] ?? "";
            // The tab of what it wears; with no icon, the full-colour icons.
            const worn: HappyAgentEntityIconPickerTab =
                icon?.kind === "icon" ? "icons" : icon?.kind === "emoji" ? "emoji" : "art";
            const chosen: HappyAgentEntityIconChosen | undefined =
                icon === undefined
                    ? undefined
                    : icon.kind === "icon"
                      ? icon.source === "catalog"
                          ? { kind: "icon", name: icon.name }
                          : undefined
                      : icon.kind === "art"
                        ? { kind: "art", name: icon.name }
                        : { kind: "emoji", emoji: icon.emoji };
            publish({
                picker: {
                    target,
                    tabs,
                    tab: tabs.includes(worn) ? worn : (tabs[0] ?? "icons"),
                    at,
                    pictured: current !== false,
                    ...(chosen ? { chosen } : {}),
                    custom: icon?.kind === "icon" && icon.source === "custom",
                    tiles: tilesOf(color),
                    art: artTiles,
                    emoji: emojiTiles,
                    colors: catalog?.colors ?? [],
                    darkColors: catalog?.darkColors ?? [],
                    catalog: catalog === undefined ? "loading" : "ready",
                    color,
                },
            });
            if (tabs.length > 0) catalogRead_();
        },
        pickerClose() {
            if (snapshot.picker !== undefined) publish(snapshotWith(snapshot.failure, undefined));
        },
        pickerColorChoose(color) {
            const picker = snapshot.picker;
            if (picker === undefined || picker.color === color) return;
            pickerUpdate({ color });
            recolor();
        },
        pickerIconChoose(name) {
            const color = snapshot.picker?.color ?? "";
            pickerChoose("icons", { kind: "icon", name }, { kind: "icon", name, color });
        },
        pickerArtChoose(name) {
            pickerChoose("art", { kind: "art", name }, { kind: "art", name });
        },
        pickerEmojiChoose(emoji) {
            pickerChoose("emoji", { kind: "emoji", emoji }, { kind: "emoji", emoji });
        },
        pickerTabChoose(tab) {
            const picker = snapshot.picker;
            if (picker === undefined || picker.tab === tab || !picker.tabs.includes(tab)) return;
            pickerUpdate({ tab });
        },
        failureDismiss() {
            if (snapshot.failure !== undefined) publish(snapshotWith(undefined, snapshot.picker));
        },
        [Symbol.dispose]() {
            disposed = true;
            cropClose();
            latest.clear();
            listeners.clear();
        },
    };
}
