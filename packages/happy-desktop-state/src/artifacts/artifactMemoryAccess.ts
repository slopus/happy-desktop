import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import { HappyCloudRequestRefusal } from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import { UserError } from "../types.js";
import { happyAgentArtifactHtmlMetaRead } from "./artifactPageMode.js";
import type { HappyAgentArtifactId } from "./artifactTypes.js";

/**
 * What an HTML artifact's page asks to do with the team's memory as its
 * viewer. Reading needs no consent, so the one thing a page asks for is to
 * change it:
 *
 *     <meta name="happy-memory" content="write">
 *
 * Any other value, or no such tag, asks for nothing.
 */
export type HappyAgentArtifactMemoryRequest = "none" | "write";

export function happyAgentArtifactMemoryRequestRead(html: string): HappyAgentArtifactMemoryRequest {
    return happyAgentArtifactHtmlMetaRead(html, "happy-memory").includes("write")
        ? "write"
        : "none";
}

/**
 * What the reader let an artifact app do with memory as them: `read` only, or
 * `read` and `write`. It holds for later versions until they take it back.
 */
export type HappyAgentArtifactMemoryAccessLevel = "read" | "write";

export interface HappyAgentArtifactMemoryGrant {
    readonly access: HappyAgentArtifactMemoryAccessLevel;
    /** The version of the artifact they were shown when they answered. */
    readonly version: number;
    /** Epoch milliseconds. */
    readonly grantedAt: number;
}

/**
 * The reader's consent for an artifact app to use memory as them, on the
 * cluster's `/v0/artifacts/:id/memory-access`. Only the reader's own client
 * reaches this route: a page's calls are forwarded below `/api/` only, so a
 * page can never grant itself anything.
 */
export interface HappyAgentArtifactMemoryAccessClient {
    /** What the reader let the app do, or `null` when they never answered or took it back. */
    grantRead(
        artifactId: HappyAgentArtifactId,
        signal?: AbortSignal,
    ): Promise<HappyAgentArtifactMemoryGrant | null>;
    /** Records the reader's answer as of the version they were shown. */
    grantWrite(
        artifactId: HappyAgentArtifactId,
        access: HappyAgentArtifactMemoryAccessLevel,
        version: number,
    ): Promise<HappyAgentArtifactMemoryGrant>;
    /** Takes back what the reader let the app do. */
    grantRevoke(artifactId: HappyAgentArtifactId): Promise<void>;
}

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

/** The `grant` of an answer, or `null` for none or one this client cannot read. */
export function happyAgentArtifactMemoryGrantRead(
    value: unknown,
): HappyAgentArtifactMemoryGrant | null {
    const grant = recordOf(recordOf(value)?.grant);
    if (!grant) return null;
    const access = grant.access === "write" ? "write" : grant.access === "read" ? "read" : null;
    if (access === null || typeof grant.version !== "number") return null;
    return {
        access,
        version: grant.version,
        grantedAt: typeof grant.grantedAt === "number" ? grant.grantedAt : 0,
    };
}

/**
 * The cluster's refusal in its own words. A `403` is a refusal of the reader
 * themselves, by a policy or a permission, and keeps `forbidden` as its code
 * so it is shown as one.
 */
function refusal(error: unknown): UserError {
    if (error instanceof HappyCloudRequestRefusal && error.status === 403)
        return new UserError(error.message, "forbidden", error);
    return happyAgentUserError(error);
}

export function happyAgentArtifactMemoryAccessClientCreate(
    request: HappyCloudRequest,
): HappyAgentArtifactMemoryAccessClient {
    const path = (artifactId: HappyAgentArtifactId): string =>
        `v0/artifacts/${encodeURIComponent(artifactId)}/memory-access`;
    return {
        async grantRead(artifactId, signal) {
            const answer = await request("GET", path(artifactId), undefined, undefined, signal);
            return happyAgentArtifactMemoryGrantRead(answer);
        },
        async grantWrite(artifactId, access, version) {
            let answer: unknown;
            try {
                answer = await request("PUT", path(artifactId), { access, version });
            } catch (error) {
                throw refusal(error);
            }
            const grant = happyAgentArtifactMemoryGrantRead(answer);
            if (grant === null) throw new UserError("The server's answer could not be read.");
            return grant;
        },
        async grantRevoke(artifactId) {
            try {
                await request("DELETE", path(artifactId));
            } catch (error) {
                throw refusal(error);
            }
        },
    };
}
