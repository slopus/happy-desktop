import { happyCloudServerNameOf } from "../shared/happyCloud";

/**
 * Which Happy Cloud account each server was kept or opened as, by its
 * connection ID: the account's email as the list the connect flow acted on
 * said it. A server waiting its turn whose own sign-in ended is signed in to
 * again through the account only while that same account is the one signed
 * in; any other account's sign-in is never spent, or ended, for it.
 */
export interface DesktopCloudKeptBy {
    get(connectionId: string): string | undefined;
    set(connectionId: string, email: string): void;
}

const KEY = "happy.cloud.kept-by.v1";

export function desktopCloudKeptByCreate(storage: Storage): DesktopCloudKeptBy {
    const read = (): Map<string, string> => {
        try {
            const parsed: unknown = JSON.parse(storage.getItem(KEY) ?? "{}");
            if (typeof parsed !== "object" || parsed === null) return new Map();
            return new Map(
                Object.entries(parsed).filter(
                    (entry): entry is [string, string] =>
                        happyCloudServerNameOf(entry[0]) !== undefined &&
                        typeof entry[1] === "string",
                ),
            );
        } catch {
            return new Map();
        }
    };
    const kept = read();
    return {
        get: (connectionId) => kept.get(connectionId),
        set(connectionId, email) {
            if (kept.get(connectionId) === email) return;
            kept.set(connectionId, email);
            try {
                storage.setItem(KEY, JSON.stringify(Object.fromEntries(kept)));
            } catch {
                // Storage full or refused: remembered for this window only.
            }
        },
    };
}
