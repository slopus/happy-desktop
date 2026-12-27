/**
 * Closed product projections of a Happy Agent's Surfaces: shared instances of
 * predefined features, such as a todo list, that people join into their own
 * sidebar in their own order. The wire shapes are projected at the state
 * boundary in `surfaceProject.ts`; application code and the UI only ever see
 * these.
 */

import type { HappyAgentArtifactId } from "../artifacts/artifactTypes.js";
import type { HappyAgentSurfaceImage } from "../people/namedPeople.js";
import type {
    HappyAgentBotId,
    HappyAgentSessionId,
    HappyAgentTaskId,
} from "../happyAgent/happyAgentTypes.js";

declare const happyAgentSurfaceIdBrand: unique symbol;

/** Branded Surface identifier (CUID2 on the wire). */
export type HappyAgentSurfaceId = string & { readonly [happyAgentSurfaceIdBrand]: true };

/**
 * What a Surface is, which decides only what its content view shows. The
 * daemon's set of types grows with the product, so a type this build has no
 * view for keeps the daemon's own name and is marked unsupported. Its name,
 * picture, members, and place in the sidebar are the same as any other
 * Surface's; only its content cannot be shown here.
 */
export type HappyAgentSurfaceType =
    | { readonly kind: "system_monitor" }
    /**
     * One conversation among people, with no agent in it. Its messages are
     * the Surface's own; its shared chat beside it is the agent's, as for
     * every other type.
     */
    | { readonly kind: "chat" }
    /**
     * A shared tree of folders, files, and artifact entries, each file keeping
     * its earlier versions under the vault's retention policy.
     */
    | { readonly kind: "vault" }
    /** One artifact, bot, or task, kept among the Surfaces; opening it opens that. */
    | { readonly kind: HappyAgentSurfaceReferenceKind }
    | { readonly kind: "unsupported"; readonly type: string };

/** What a reference Surface can point at. */
export type HappyAgentSurfaceReferenceKind = "artifact" | "bot" | "task";

/**
 * Whether vault Surfaces are offered on the desktop at all: found, mentioned,
 * listed in Activity, or opened, as agents' `happy://surfaces/<id>` links do.
 */
export const HAPPY_AGENT_SURFACE_VAULTS_ENABLED: boolean = true;

/**
 * Whether the desktop shows a Surface of this type anywhere. A system
 * monitor is not a Surface here: the machine's monitor is in Settings. A chat
 * Surface is not either: people talk in Happy Messaging's channels instead.
 * Vaults wait on `HAPPY_AGENT_SURFACE_VAULTS_ENABLED`.
 */
export function happyAgentSurfaceShown(type: HappyAgentSurfaceType): boolean {
    switch (type.kind) {
        case "system_monitor":
        case "chat":
            return false;
        case "vault":
            return HAPPY_AGENT_SURFACE_VAULTS_ENABLED;
        case "artifact":
        case "bot":
        case "task":
        case "unsupported":
            return true;
    }
}

/**
 * Whether a Surface of this type can have a shared chat. A type this build
 * cannot show is not offered one.
 */
export function happyAgentSurfaceChatSupported(type: HappyAgentSurfaceType): boolean {
    switch (type.kind) {
        case "system_monitor":
        case "chat":
        case "vault":
        case "artifact":
        case "bot":
        case "task":
            return true;
        case "unsupported":
            return false;
    }
}

/**
 * What a reference Surface points at, as the daemon resolved it for this
 * reader when the catalog was last read. The name is the target's own,
 * current one. A target that is gone, archived, or not readable by this
 * reader is only `unavailable`, with nothing else said about it.
 */
export type HappyAgentSurfaceTarget =
    | {
          readonly state: "available";
          readonly kind: "artifact";
          readonly id: HappyAgentArtifactId;
          readonly name: string;
          /** An image or an image series. */
          readonly hasImage: boolean;
          readonly version: string;
      }
    | {
          readonly state: "available";
          readonly kind: "bot";
          readonly id: HappyAgentBotId;
          readonly name: string;
          /** The bot has an avatar. */
          readonly hasImage: boolean;
          readonly version: string;
      }
    | {
          readonly state: "available";
          readonly kind: "task";
          readonly id: HappyAgentTaskId;
          readonly name: string;
          readonly version: string;
      }
    | { readonly state: "unavailable"; readonly kind: HappyAgentSurfaceReferenceKind };

/**
 * One person who has the Surface in their sidebar. `userId` is `null` for the
 * one person of a standalone installation. `orderKey` places the Surface in
 * that person's sidebar only.
 */
export interface HappyAgentSurfaceMember {
    readonly userId: string | null;
    readonly orderKey: string;
    readonly joinedAt: number;
}

export interface HappyAgentSurface {
    readonly id: HappyAgentSurfaceId;
    readonly type: HappyAgentSurfaceType;
    readonly name: string;
    readonly image: HappyAgentSurfaceImage | null;
    /** Everyone who joined, by user ID. Empty means nobody has. */
    readonly members: readonly HappyAgentSurfaceMember[];
    /**
     * Who made it, by installation-local user ID, set once when it is made.
     * `null` when nobody is credited: on a standalone installation, for a
     * Surface made before creators were recorded, from a daemon that does not
     * record them, and for a list this window made until the daemon answers.
     */
    readonly creatorUserId: string | null;
    /**
     * For an artifact, bot, or task Surface, what it points at, as the daemon
     * resolved it for this reader. Absent until it has been resolved: for a
     * Surface this window made or heard of by event, until the catalog is read.
     */
    readonly target?: HappyAgentSurfaceTarget;
    /**
     * What the reader may do in a Happy Cloud vault, as its catalog says.
     * Absent for anything else, and for one heard of by event until the
     * catalog is read.
     */
    readonly access?: "read" | "write";
    /**
     * Present for a team's older Policy vault, which cannot be renamed. Never
     * present on Happy Cloud, where it is a vault like any other.
     */
    readonly policyVault?: true;
    /** Present for a Happy Cloud organization's default vault, as its vault list says. */
    readonly defaultVault?: true;
    /**
     * The agent holding the Surface's one shared chat, which everyone in it
     * reads and writes. `null` until somebody first opens the chat, which is
     * when the daemon makes it.
     */
    readonly chatAgentId: HappyAgentSessionId | null;
    /** The resource version, covering the Surface and every member record. */
    readonly version: string;
    readonly updatedAt: number;
}

/**
 * Whether this Happy Agent has Surfaces at all. An older daemon answers the
 * catalog with 404 or 501, which means no Surfaces rather than an empty
 * catalog, and every surface hides itself rather than reporting a failure.
 */
export type HappyAgentSurfacesAvailability = "checking" | "available" | "unsupported";
