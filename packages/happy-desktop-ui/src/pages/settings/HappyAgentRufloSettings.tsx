import { useId } from "react";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { FormRow } from "../../FormRow";
import { Spinner } from "../../Spinner";
import { Switch } from "../../Switch";

export interface HappyAgentRufloSettingsProps {
    readonly status: "loading" | "ready" | "unsupported";
    /** The general switch; absent until it has been read. */
    readonly enabled?: boolean;
    /** Extra agents Ruflo may run per mission. */
    readonly maxAgents: number;
    /** How many projects Ruflo may work in; none until some are chosen. */
    readonly projectCount: number;
    readonly saving?: boolean;
    readonly unavailable?: string;
    readonly error?: string;
    readonly saveError?: string;
    onEnabledChange(enabled: boolean): void;
}

/**
 * Settings › Ruflo for one connection: the general switch, off by default and
 * above every conversation's own, and the limits Ruflo keeps when it runs.
 * The limits are shown as they stand; only the switch changes here.
 */
export function HappyAgentRufloSettings(props: HappyAgentRufloSettingsProps) {
    const id = useId();
    return (
        <>
            {props.error || props.saveError || props.status === "unsupported" ? (
                <Box className="happy-agent-settings__notices">
                    {props.error ? (
                        <Banner tone="danger" title="Ruflo settings unavailable">
                            {props.error}
                        </Banner>
                    ) : null}
                    {props.saveError ? (
                        <Banner tone="danger" title="Ruflo preference not saved">
                            {props.saveError}
                        </Banner>
                    ) : null}
                    {props.status === "unsupported" ? (
                        <Banner tone="neutral" title="Ruflo settings unavailable">
                            This connection does not provide user settings.
                        </Banner>
                    ) : null}
                </Box>
            ) : null}
            <FormRow
                control={
                    props.status === "loading" ? (
                        <Box className="happy-agent-settings__pending">
                            <Spinner size={16} />
                            <span>Reading preference…</span>
                        </Box>
                    ) : (
                        <Box className="happy-agent-settings__pending">
                            {props.saving ? (
                                <>
                                    <Spinner size={16} />
                                    <span role="status">Saving…</span>
                                </>
                            ) : null}
                            <Switch
                                aria-label="Ruflo"
                                checked={props.enabled === true}
                                disabled={
                                    props.status !== "ready" ||
                                    props.saving === true ||
                                    props.unavailable !== undefined ||
                                    props.error !== undefined
                                }
                                id={id}
                                onChange={props.onEnabledChange}
                                size="small"
                            />
                        </Box>
                    )
                }
                description="Off by default. When off, no Ruflo process starts anywhere."
                htmlFor={id}
                label="Ruflo"
            />
            <FormRow
                control={
                    <span className="happy-agent-ruflo-settings__value">
                        {String(props.maxAgents)}
                    </span>
                }
                label="Extra agents per mission"
            />
            <FormRow
                control={
                    <span className="happy-agent-ruflo-settings__value">
                        Standard rate only · stop at limit
                    </span>
                }
                label="Usage limit per mission"
            />
            <FormRow
                control={
                    <span className="happy-agent-ruflo-settings__value">
                        {props.projectCount === 0
                            ? "None selected"
                            : `${String(props.projectCount)} selected`}
                    </span>
                }
                label="Eligible projects"
            />
            <FormRow
                control={
                    <span className="happy-agent-ruflo-settings__value">
                        Keep work and checkpoints · resume natively
                    </span>
                }
                label="When turned off"
            />
        </>
    );
}
