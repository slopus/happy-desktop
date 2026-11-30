import type { CloudConnectRemembered, CloudConnectSignInMethod } from "happy-desktop-ui";

/**
 * The label this device keeps of the last Happy Cloud sign-in, as the phones'
 * CloudLastSignIn: the account's email and the way it was made, so the
 * welcome can mark that way "Last used" and fill in the address. A label and
 * nothing more: the account's session is never kept with it, so choosing it
 * always starts a real sign-in. Kept until Forget, as a computer can be shared.
 */
export interface DesktopCloudSignInMemory {
    get(): CloudConnectRemembered | undefined;
    /**
     * Keeps the newest sign-in's label. A way not known (a test account's
     * password) keeps the email alone; an email not known keeps the way.
     */
    remember(label: CloudConnectRemembered): void;
    forget(): void;
}

const KEY = "happy.cloud.last-sign-in.v1";

function methodIs(value: unknown): value is CloudConnectSignInMethod {
    return value === "apple" || value === "google" || value === "github" || value === "email";
}

/** The label itself, without the parts that are empty; absent when nothing is left. */
function labelClean(label: {
    readonly email?: unknown;
    readonly method?: unknown;
}): CloudConnectRemembered | undefined {
    const email = typeof label.email === "string" ? label.email.trim() : "";
    const method = methodIs(label.method) ? label.method : undefined;
    if (email === "" && method === undefined) return undefined;
    return { ...(email === "" ? {} : { email }), ...(method ? { method } : {}) };
}

export function desktopCloudSignInMemoryCreate(storage: Storage): DesktopCloudSignInMemory {
    const read = (): CloudConnectRemembered | undefined => {
        try {
            const stored = storage.getItem(KEY);
            if (stored === null) return undefined;
            const parsed: unknown = JSON.parse(stored);
            return typeof parsed === "object" && parsed !== null
                ? labelClean(parsed as { readonly email?: unknown; readonly method?: unknown })
                : undefined;
        } catch {
            return undefined;
        }
    };
    let label = read();
    return {
        get: () => label,
        remember(next) {
            const cleaned = labelClean(next);
            if (!cleaned) return;
            label = cleaned;
            try {
                storage.setItem(KEY, JSON.stringify(cleaned));
            } catch {
                // Storage full or refused: the label lives for this window only.
            }
        },
        forget() {
            label = undefined;
            try {
                storage.removeItem(KEY);
            } catch {
                // Nothing kept to drop.
            }
        },
    };
}
