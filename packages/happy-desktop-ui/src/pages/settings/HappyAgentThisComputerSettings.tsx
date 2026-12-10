import { Box } from "../../Box";
import { Button } from "../../Button";
import {
    InferenceDiscoveryList,
    type InferenceDiscoveryListProps,
} from "../../InferenceDiscoveryList";
import { Switch } from "../../Switch";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";
import { HappyAgentSettingsStatus } from "./HappyAgentSettingsStatus";

/** Where this computer stands with the server, as Settings says it. */
export type HappyAgentThisComputerSettingsState =
    | { readonly kind: "off" }
    /** Setting up; `label` says which part, such as "Downloading". */
    | { readonly kind: "working"; readonly label: string }
    | { readonly kind: "connecting"; readonly detail?: string }
    | { readonly kind: "connected" }
    /** The server removed it. */
    | { readonly kind: "revoked" }
    | { readonly kind: "failed"; readonly error: string };

export interface HappyAgentThisComputerSettingsProps {
    readonly state: HappyAgentThisComputerSettingsState;
    /** Whether the server may look for AI sign-ins on this computer. */
    readonly credentialDiscovery: boolean;
    /** A setup or consent change is on its way. */
    readonly pending: boolean;
    /** What the server found here, once this computer joined and it may look. */
    readonly discovery?: InferenceDiscoveryListProps;
    /** A new search was asked for and has not been answered. */
    readonly searching?: boolean;
    /** Why the last setup or consent change failed. */
    readonly error?: string;
    onConnect(): void;
    onCredentialDiscoveryChange(value: boolean): void;
    /** "Look again": a new search of this computer. */
    onSearch?(): void;
}

function statusOf(state: HappyAgentThisComputerSettingsState): {
    readonly label: string;
    readonly variant: "neutral" | "success" | "warning" | "danger";
} {
    switch (state.kind) {
        case "off":
            return { label: "Not set up", variant: "neutral" };
        case "working":
            return { label: state.label, variant: "neutral" };
        case "connecting":
            return { label: "Connecting", variant: "warning" };
        case "connected":
            return { label: "Connected", variant: "success" };
        case "revoked":
            return { label: "Removed", variant: "warning" };
        case "failed":
            return { label: "Stopped", variant: "danger" };
    }
}

/**
 * Settings › AI providers › This computer: whether this computer is one of
 * the reader's own on the server, run by the app while it is open, and the
 * AI sign-ins the server found on it. The reader sets it up here, turns the
 * search on or off, and takes over a subscription the search listed.
 */
export function HappyAgentThisComputerSettings(props: HappyAgentThisComputerSettingsProps) {
    const { state } = props;
    const status = statusOf(state);
    const action =
        state.kind === "off"
            ? "Set up"
            : state.kind === "revoked"
              ? "Set up again"
              : state.kind === "failed"
                ? "Try again"
                : undefined;
    const note =
        state.kind === "failed"
            ? state.error
            : state.kind === "connecting"
              ? state.detail
              : state.kind === "revoked"
                ? "This server removed this computer."
                : props.error;
    return (
        <HappyAgentSettingsSection
            description="Your agents can work on this computer while Happy is open, and use the AI sign-ins found here."
            title="This computer"
        >
            <Box
                className="happy-agent-this-computer"
                data-happy-desktop-ui="happy-agent-this-computer"
            >
                <Box className="happy-agent-this-computer__head">
                    <HappyAgentSettingsStatus label={status.label} variant={status.variant} />
                    <span className="happy-agent-this-computer__note">{note}</span>
                    {action ? (
                        <Button
                            loading={props.pending}
                            onClick={props.onConnect}
                            size="small"
                            variant="secondary"
                        >
                            {action}
                        </Button>
                    ) : props.onSearch && props.credentialDiscovery ? (
                        <Button
                            loading={props.searching === true}
                            onClick={props.onSearch}
                            size="small"
                            variant="ghost"
                        >
                            Look again
                        </Button>
                    ) : null}
                </Box>
                <Switch
                    checked={props.credentialDiscovery}
                    description="Claude Code, Codex and API keys on this computer, added to your account for you only. On a Mac, macOS may ask you to allow access to Claude Code's Keychain item."
                    disabled={props.pending && state.kind !== "off"}
                    label="Find AI sign-ins on this computer"
                    onChange={props.onCredentialDiscoveryChange}
                />
                {props.discovery ? <InferenceDiscoveryList {...props.discovery} /> : null}
            </Box>
        </HappyAgentSettingsSection>
    );
}
