import { useState } from "react";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { FormRow } from "../../FormRow";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

export interface HappyAgentBrowserSettingsProps {
    /**
     * Forgets every cookie, sign-in and stored page of the person's own
     * browser profile; rejects with the reason to show.
     */
    onDataClear: () => Promise<void>;
}

/**
 * C-393 HappyAgentBrowserSettings — Settings › Browser: the person's own
 * browser profile, where web links opened from Happy load, kept between
 * visits, and the one control that forgets everything it kept.
 */
export function HappyAgentBrowserSettings(props: HappyAgentBrowserSettingsProps) {
    const [busy, setBusy] = useState(false);
    const [outcome, setOutcome] = useState<
        { readonly kind: "cleared" } | { readonly kind: "failed"; readonly message: string }
    >();
    const clear = (): void => {
        if (busy) return;
        setBusy(true);
        setOutcome(undefined);
        void props.onDataClear().then(
            () => {
                setBusy(false);
                setOutcome({ kind: "cleared" });
            },
            (reason: unknown) => {
                setBusy(false);
                setOutcome({
                    kind: "failed",
                    message: reason instanceof Error ? reason.message : String(reason),
                });
            },
        );
    };
    return (
        <HappyAgentSettingsSection
            description="Links you open from Happy load in your own browser profile on this computer, never through an agent's computer. Sites you sign in to stay signed in between visits."
            title="Cookies and site data"
        >
            <FormRow
                control={
                    <Button loading={busy} onClick={clear} size="small" variant="danger">
                        Clear
                    </Button>
                }
                description="Signs you out of every site and forgets what they stored. Pages open now load again."
                label="Clear cookies and site data"
            />
            {outcome?.kind === "cleared" ? (
                <Banner tone="success" title="Cleared">
                    Every site in your browser profile is signed out.
                </Banner>
            ) : outcome?.kind === "failed" ? (
                <Banner tone="danger" title="Not cleared">
                    {outcome.message}
                </Banner>
            ) : null}
        </HappyAgentSettingsSection>
    );
}
