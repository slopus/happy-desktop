import { OnboardingMore } from "./OnboardingHelp";
import { SetupPage } from "./SetupPage";
import type { ThemeMode } from "./ThemeScope";

/** Why a Happy Cloud server is not letting its member in. */
export type CloudServerAccessState = "waitlisted" | "banned";

export interface CloudServerAccessScreenProps {
    readonly appearance: ThemeMode;
    readonly access: CloudServerAccessState;
    /** Back to the account's servers. Absent, the screen offers no way back. */
    onBack?(): void;
    /** Opens a Get help link from the ⋯ in the browser. */
    onExternalOpen?(url: string): void;
}

/**
 * C-374 CloudServerAccessScreen — a Happy Cloud server that will not let its
 * member in, in that server's place, as the phones show it: on its waitlist,
 * or suspended. There is nothing to press to ask again: the owner asks the
 * server every 15 s while this is on screen and whenever the window comes
 * back, and the screen goes by itself once it lets them in. The person stays
 * signed in either way. One `SetupPage` on the onboarding sky, with ⋯ and Get help
 * in the top-right corner. The words are the phones', word for word.
 */
export function CloudServerAccessScreen(props: CloudServerAccessScreenProps) {
    const waitlisted = props.access === "waitlisted";
    const back = props.onBack;
    return (
        <div
            className="happy-cloud-server-access"
            data-access={props.access}
            data-appearance={props.appearance}
            data-backdrop="sky"
            data-happy-desktop-ui="cloud-server-access"
            data-testid={waitlisted ? "cloud-server-waitlisted" : "cloud-server-banned"}
        >
            {waitlisted ? (
                <SetupPage
                    backdrop={{ appearance: props.appearance, kind: "sky" }}
                    copy="We’ll let you in as soon as there’s room. Check back soon."
                    scene="tickets"
                    title="You’re on the waitlist"
                    {...(back ? { secondary: { label: "Back to servers", onSelect: back } } : {})}
                />
            ) : (
                <SetupPage
                    backdrop={{ appearance: props.appearance, kind: "sky" }}
                    copy="This Happy Cloud server has been suspended. Contact support if you think this is a mistake."
                    scene="closed-lock"
                    title="This server is unavailable"
                    {...(back ? { secondary: { label: "Back to servers", onSelect: back } } : {})}
                />
            )}
            <div className="happy-cloud-server-access__corner">
                <OnboardingMore onExternalOpen={props.onExternalOpen} />
            </div>
        </div>
    );
}
