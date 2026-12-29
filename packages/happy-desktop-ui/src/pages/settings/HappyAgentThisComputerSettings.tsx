import { t } from "happy-desktop-i18n";
import { Box } from "../../Box";
import { Button } from "../../Button";
import {
    InferenceDiscoveryList,
    type InferenceDiscoveryListProps,
} from "../../InferenceDiscoveryList";
import { ThisComputerRunsAs } from "../../ThisComputerRunsAs";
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
    /** Setup is on its way. */
    readonly pending: boolean;
    /** What Happy found here on the last look, once this computer joined. */
    readonly discovery?: InferenceDiscoveryListProps;
    /** A look was asked for and has not been answered. */
    readonly searching?: boolean;
    /** "Import N", while there is something chosen to import. */
    readonly importAction?: {
        readonly label: string;
        readonly disabled: boolean;
        readonly busy: boolean;
        onImport(): void;
    };
    /** Why the last setup failed. */
    readonly error?: string;
    /** The account this computer works as, from the moment it is set up. */
    readonly runsAs?: string;
    onConnect(): void;
    /** "Look for AI sign-ins": a new look at this computer, which keeps nothing. */
    onSearch?(): void;
}

function statusOf(state: HappyAgentThisComputerSettingsState): {
    readonly label: string;
    readonly variant: "neutral" | "success" | "warning" | "danger";
} {
    const words = t().settingsAccess.thisComputer;
    switch (state.kind) {
        case "off":
            return { label: words.notSetUp, variant: "neutral" };
        case "working":
            return { label: state.label, variant: "neutral" };
        case "connecting":
            return { label: words.connecting, variant: "warning" };
        case "connected":
            return { label: words.connected, variant: "success" };
        case "revoked":
            return { label: words.removed, variant: "warning" };
        case "failed":
            return { label: words.stopped, variant: "danger" };
    }
}

/**
 * Settings › AI providers › This computer: whether this computer is one of
 * the reader's own on the server, run by the app while it is open, and the
 * AI sign-ins the server found on it. The reader sets it up here, asks for
 * a new look, which keeps nothing, and imports what they choose from it.
 */
export function HappyAgentThisComputerSettings(props: HappyAgentThisComputerSettingsProps) {
    const words = t().settingsAccess.thisComputer;
    const { state } = props;
    const status = statusOf(state);
    const action =
        state.kind === "off"
            ? words.setUp
            : state.kind === "revoked"
              ? words.setUpAgain
              : state.kind === "failed"
                ? t().common.action.tryAgain
                : undefined;
    const note =
        state.kind === "failed"
            ? state.error
            : state.kind === "connecting"
              ? state.detail
              : state.kind === "revoked"
                ? words.removedNote
                : props.error;
    return (
        <HappyAgentSettingsSection
            description={words.description}
            setting="this-computer"
            title={words.title}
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
                    ) : props.onSearch ? (
                        <Button
                            loading={props.searching === true}
                            onClick={props.onSearch}
                            size="small"
                            variant="ghost"
                        >
                            {words.search}
                        </Button>
                    ) : null}
                </Box>
                {props.runsAs ? <ThisComputerRunsAs user={props.runsAs} /> : null}
                {props.discovery ? <InferenceDiscoveryList {...props.discovery} /> : null}
                {props.importAction ? (
                    <Box className="happy-agent-this-computer__import">
                        <Button
                            disabled={props.importAction.disabled}
                            loading={props.importAction.busy}
                            onClick={props.importAction.onImport}
                            size="small"
                        >
                            {props.importAction.label}
                        </Button>
                    </Box>
                ) : null}
            </Box>
        </HappyAgentSettingsSection>
    );
}
