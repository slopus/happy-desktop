import type { HappyCloudRequest } from "./happyAgentProviderCredentials.js";
import { HappyCloudRequestRefusal } from "./happyAgentProviderCredentials.js";
import { happyAgentUserError } from "./happyAgentSupport.js";

export interface HappyAgentGithubCliSnapshot {
    /**
     * - `unknown`: not looked for on this computer yet.
     * - `none`: not signed in there, or it cannot be used.
     * - `offered`: it can be used; `account` is absent where this computer must
     *   allow the look first, which importing asks for.
     */
    readonly state: "unknown" | "looking" | "none" | "offered" | "importing" | "imported";
    readonly account?: string;
    /** Why the last import failed; it is still offered. */
    readonly error?: string;
}

/**
 * The GitHub CLI's sign-in on this computer, as temporary GitHub access for
 * the team: a quick start before the GitHub App. Looked for by the code card
 * alone, apart from the look for AI accounts. The server asks the computer and
 * keeps the token; none passes through here.
 */
export interface HappyAgentGithubCliStore {
    get(): HappyAgentGithubCliSnapshot;
    subscribe(listener: () => void): () => void;
    /** Looks once for each computer, while it is connected; asks nobody anything. */
    lookOnce(): void;
    signInImport(): void;
}

export interface HappyAgentGithubCliOwner extends HappyAgentGithubCliStore {
    /** The computer this app runs as on the server, while it is connected. */
    computerUpdate(computerId: string | undefined): void;
    [Symbol.dispose](): void;
}

/** What the server answered: `POST /v0/computers/{id}/github-cli`. */
type Answer =
    | { readonly kind: "found"; readonly account: string }
    | { readonly kind: "none" | "needsAccess" | "unavailable" | "imported" }
    | { readonly kind: "failed"; readonly message: string };

export function happyAgentGithubCliCreate(deps: {
    readonly request: HappyCloudRequest;
    /** Whether this app's access sheet says that git sign-ins are looked for. */
    readonly allowed: boolean;
    /** Said where the computer could not be asked. */
    readonly unreachable: () => string;
    readonly accessNeeded: () => string;
}): HappyAgentGithubCliOwner {
    let snapshot: HappyAgentGithubCliSnapshot = { state: deps.allowed ? "unknown" : "none" };
    const listeners = new Set<() => void>();
    let computerId: string | undefined;
    /** The computer `snapshot` is about: one that reconnects is not a new one. */
    let known: string | undefined;
    /** It was lost before it answered: looked for again once it is back. */
    let lost = false;
    let disposed = false;

    const set = (next: HappyAgentGithubCliSnapshot): void => {
        snapshot = next;
        for (const listener of listeners) listener();
    };
    const ask = async (id: string, body: { readonly import?: true }): Promise<Answer> =>
        (await deps.request(
            "POST",
            `v0/computers/${encodeURIComponent(id)}/github-cli`,
            body,
        )) as Answer;

    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        lookOnce() {
            const id = computerId;
            if (disposed || id === undefined || snapshot.state !== "unknown") return;
            set({ state: "looking" });
            ask(id, {}).then(
                (answer) => {
                    if (disposed || known !== id) return;
                    if (answer.kind === "found") set({ state: "offered", account: answer.account });
                    else if (answer.kind === "needsAccess") set({ state: "offered" });
                    else {
                        lost = answer.kind === "unavailable";
                        set({ state: "none" });
                    }
                },
                // A server that has no such route offers nothing.
                () => {
                    if (!disposed && known === id) set({ state: "none" });
                },
            );
        },
        signInImport() {
            if (disposed || snapshot.state !== "offered") return;
            const { error: _error, ...offered } = snapshot;
            const refused = (error: string) => {
                if (!disposed && known === id) set({ ...offered, error });
            };
            const id = computerId;
            if (id === undefined) {
                set({ ...offered, error: deps.unreachable() });
                return;
            }
            set({ ...offered, state: "importing" });
            ask(id, { import: true }).then(
                (answer) => {
                    if (answer.kind === "failed") refused(answer.message);
                    else if (answer.kind === "needsAccess") refused(deps.accessNeeded());
                    else if (answer.kind !== "imported") refused(deps.unreachable());
                    else if (!disposed && known === id) set({ ...offered, state: "imported" });
                },
                (error: unknown) =>
                    refused(
                        error instanceof HappyCloudRequestRefusal
                            ? error.message
                            : happyAgentUserError(error).message,
                    ),
            );
        },
        computerUpdate(next) {
            if (disposed || next === computerId) return;
            computerId = next;
            if (next === undefined || (next === known && !lost)) return;
            known = next;
            lost = false;
            if (deps.allowed) set({ state: "unknown" });
        },
        [Symbol.dispose]() {
            disposed = true;
            listeners.clear();
        },
    };
}
