import { useState } from "react";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { FormRow } from "../../FormRow";
import { IconTile } from "../../IconTile";
import { HappyAgentSettingsGroup, HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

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
    const [cleared, setCleared] = useState(false);
    const [error, setError] = useState<string | undefined>();
    const clear = (): void => {
        if (busy) return;
        setBusy(true);
        setError(undefined);
        void props.onDataClear().then(
            () => {
                setBusy(false);
                setCleared(true);
            },
            (reason: unknown) => {
                setBusy(false);
                setError(reason instanceof Error ? reason.message : String(reason));
            },
        );
    };
    return (
        <HappyAgentSettingsSection
            description="Links you open from Happy use your own profile. Each agent's browser gets a separate one, so agents never see your sign-ins."
            rows="cards"
        >
            {error ? (
                <Banner tone="danger" title="Not cleared">
                    {error}
                </Banner>
            ) : null}
            <HappyAgentSettingsGroup>
                <FormRow
                    icon={<IconTile ionicon="globe-outline" tone="teal" />}
                    label="Cookies and site data"
                    description={
                        cleared
                            ? "Cleared. Every site is signed out."
                            : "Kept on this computer, so sites stay signed in between visits"
                    }
                    control={
                        <Button
                            icon="trash"
                            loading={busy}
                            onClick={clear}
                            size="small"
                            variant="secondary"
                        >
                            Clear
                        </Button>
                    }
                />
            </HappyAgentSettingsGroup>
        </HappyAgentSettingsSection>
    );
}
