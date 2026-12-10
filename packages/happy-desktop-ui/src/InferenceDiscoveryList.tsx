import { Button } from "./Button";
import { Icon } from "./Icon";
import { Spinner } from "./Spinner";

/*
 * What a Happy Cloud server found on this computer to use for AI: one line
 * that says how the search stands, and one row per sign-in or key it found,
 * with what became of it at the row's end. Drawn in the surrounding ink, so
 * it reads on the onboarding sky and in a dialog alike. Props only.
 */

/** How the search stands. */
export type InferenceDiscoveryStatus =
    /** It is looking, or checking what it found. */
    | "searching"
    /** Allowed, and waiting for this computer to connect. */
    | "waiting"
    | "done"
    | "failed"
    /** The reader did not allow it. */
    | "off";

/** What became of one sign-in or key. */
export type InferenceDiscoveryRowState =
    /** Checked and added to the reader's account. */
    | { readonly kind: "added" }
    /** The reader already had it. */
    | { readonly kind: "duplicate" }
    | { readonly kind: "checking" }
    /** A subscription only the reader's press takes over; `busy` while it does. */
    | { readonly kind: "available"; readonly busy: boolean }
    | { readonly kind: "failed"; readonly message: string }
    | { readonly kind: "unsupported"; readonly reason: string };

export interface InferenceDiscoveryRow {
    readonly id: string;
    /** What it is, such as "Claude subscription" or `OPENAI_API_KEY`. */
    readonly label: string;
    /** The quiet line under it: its account and where it was found, or what using it means. */
    readonly detail: string;
    readonly state: InferenceDiscoveryRowState;
}

export interface InferenceDiscoveryListProps {
    readonly status: InferenceDiscoveryStatus;
    readonly rows: readonly InferenceDiscoveryRow[];
    /** Why the search failed. */
    readonly error?: string;
    /** "Use" on an available subscription. */
    onUse?(id: string): void;
}

function statusLine(props: InferenceDiscoveryListProps): string {
    switch (props.status) {
        case "searching":
            return "Looking for AI sign-ins on this computer";
        case "waiting":
            return "Looks for AI sign-ins once this computer connects";
        case "done":
            return props.rows.length > 0
                ? "AI sign-ins on this computer"
                : "No AI sign-ins found on this computer";
        case "failed":
            return props.error ?? "Looking for AI sign-ins didn’t work";
        case "off":
            return "Not looking for AI sign-ins on this computer";
    }
}

/** A row's end, in one fixed box, so the words never move as a spinner becomes a check. */
function RowEnd(props: {
    readonly row: InferenceDiscoveryRow;
    onUse: ((id: string) => void) | undefined;
}) {
    const { row } = props;
    switch (row.state.kind) {
        case "added":
            return (
                <span className="happy-inference-discovery__done">
                    <Icon name="check" size={14} />
                    Added
                </span>
            );
        case "duplicate":
            return (
                <span className="happy-inference-discovery__done">
                    <Icon name="check" size={14} />
                    Had it
                </span>
            );
        case "checking":
            return <Spinner label="Checking" size={14} tone="muted" />;
        case "available":
            return (
                <Button
                    loading={row.state.busy}
                    onClick={() => props.onUse?.(row.id)}
                    size="small"
                    variant="secondary"
                >
                    Use
                </Button>
            );
        case "failed":
            return (
                <span
                    aria-label="Didn’t work"
                    className="happy-inference-discovery__failed"
                    role="img"
                >
                    <Icon name="alert" size={14} />
                </span>
            );
        case "unsupported":
            return <span>Not yet</span>;
    }
}

export function InferenceDiscoveryList(props: InferenceDiscoveryListProps) {
    return (
        <div
            className="happy-inference-discovery"
            data-happy-desktop-ui="inference-discovery"
            data-status={props.status}
        >
            <p className="happy-inference-discovery__status">
                <span aria-hidden className="happy-inference-discovery__status-mark">
                    {props.status === "searching" ? (
                        <Spinner size={12} tone="muted" />
                    ) : props.status === "failed" ? (
                        <Icon name="alert" size={12} />
                    ) : (
                        <Icon name="spark" size={12} />
                    )}
                </span>
                <span className="happy-inference-discovery__status-text">{statusLine(props)}</span>
            </p>
            {props.rows.length > 0 ? (
                <ul className="happy-inference-discovery__rows">
                    {props.rows.map((row) => {
                        const detail =
                            row.state.kind === "failed"
                                ? row.state.message
                                : row.state.kind === "unsupported"
                                  ? row.state.reason
                                  : row.detail;
                        return (
                            <li
                                className="happy-inference-discovery__row"
                                data-happy-desktop-ui="inference-discovery-row"
                                data-state={row.state.kind}
                                key={row.id}
                                title={`${row.label}: ${detail}`}
                            >
                                <span className="happy-inference-discovery__text">
                                    <span className="happy-inference-discovery__label">
                                        {row.label}
                                    </span>
                                    <span className="happy-inference-discovery__detail">
                                        {detail}
                                    </span>
                                </span>
                                <span className="happy-inference-discovery__end">
                                    <RowEnd onUse={props.onUse} row={row} />
                                </span>
                            </li>
                        );
                    })}
                </ul>
            ) : null}
        </div>
    );
}
