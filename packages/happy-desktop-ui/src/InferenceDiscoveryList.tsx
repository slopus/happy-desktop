import { Checkbox } from "./Checkbox";
import { Icon } from "./Icon";
import { IconTile, type IconTileProps } from "./IconTile";
import { SegmentedControl } from "./SegmentedControl";
import { Spinner } from "./Spinner";

/*
 * What Happy Cloud found on this computer to use for AI, as a checklist the
 * reader imports from: one row per sign-in or key, chosen or not, for the
 * team or just them, and what the server made of it at the row's end. While
 * the look runs, one calm line in the list's room and no half-read rows.
 * Drawn in the surrounding ink, so it reads on the onboarding sky and in
 * Settings alike. Props only.
 */

/** How the look stands. */
export type InferenceDiscoveryStatus =
    /** Looking, or checking what it found. */
    | "searching"
    /** Asked, and waiting for this computer to connect. */
    | "waiting"
    /** Found, and waiting for the reader to choose. */
    | "ready"
    | "importing"
    /** Imported what was chosen. */
    | "done"
    | "failed";

/** Who an imported sign-in or key is for. */
export type InferenceDiscoveryScope = "team" | "personal";

/** What the server made of one sign-in or key. */
export type InferenceDiscoveryRowState =
    | { readonly kind: "checking" }
    /** Found, and not checked: nothing is sent to its vendor before it is imported. */
    | { readonly kind: "found" }
    /** Its vendor accepted it. */
    | { readonly kind: "works" }
    /**
     * A subscription's sign-in, imported as a token copied from this
     * computer: not checked before it is imported, and it may stop working.
     */
    | { readonly kind: "token" }
    /** The reader already keeps it. */
    | { readonly kind: "duplicate" }
    | { readonly kind: "imported" }
    | { readonly kind: "failed"; readonly message: string }
    | { readonly kind: "unsupported"; readonly reason: string };

/** The reader's choice for a row they may import. */
export interface InferenceDiscoveryPick {
    readonly selected: boolean;
    readonly scope: InferenceDiscoveryScope;
    /** Why it can't be the team's, when it can't. */
    readonly teamRefusal?: string;
    /** Why it can't be the reader's alone, when it can't. */
    readonly personalRefusal?: string;
}

export interface InferenceDiscoveryRow {
    readonly id: string;
    /** Its vendor's mark, or a plain one for a vendor the app has none for. */
    readonly tile: IconTileProps;
    /** What it is, such as "Claude subscription (olga@acme.dev, Max)". */
    readonly label: string;
    /** Where it was found, in plain words, such as "From Claude Code". */
    readonly detail: string;
    /** Where it was found, exactly, for the row's tooltip only. */
    readonly source?: string;
    /** One warning under it, such as what importing a subscription does. */
    readonly note?: string;
    readonly state: InferenceDiscoveryRowState;
    /** Present while the reader may choose it. */
    readonly pick?: InferenceDiscoveryPick;
}

export interface InferenceDiscoveryListProps {
    readonly status: InferenceDiscoveryStatus;
    readonly rows: readonly InferenceDiscoveryRow[];
    /** This computer, as the waiting line names it: "this Mac". */
    readonly here?: string;
    /** Why the look failed. */
    readonly error?: string;
    onSelectedChange?(id: string, value: boolean): void;
    onScopeChange?(id: string, value: InferenceDiscoveryScope): void;
}

const SCOPES = [
    { value: "team", label: "Team" },
    { value: "personal", label: "Just me" },
] as const;

/** A row's end, in one fixed box, so the words never move as a spinner becomes a check. */
function RowEnd(props: { readonly state: InferenceDiscoveryRowState }) {
    switch (props.state.kind) {
        case "checking":
            return <Spinner label="Checking" size={14} tone="muted" />;
        case "found":
            return null;
        case "works":
            return (
                <span className="happy-inference-discovery__done">
                    <Icon name="check" size={14} />
                    Works
                </span>
            );
        case "token":
            return <span>Token</span>;
        case "duplicate":
            return <span>Had it</span>;
        case "imported":
            return (
                <span className="happy-inference-discovery__done">
                    <Icon name="check" size={14} />
                    Imported
                </span>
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

function Row(props: {
    readonly row: InferenceDiscoveryRow;
    readonly locked: boolean;
    readonly onSelectedChange: ((id: string, value: boolean) => void) | undefined;
    readonly onScopeChange: ((id: string, value: InferenceDiscoveryScope) => void) | undefined;
}) {
    const { row } = props;
    const detail =
        row.state.kind === "failed"
            ? row.state.message
            : row.state.kind === "unsupported"
              ? row.state.reason
              : row.detail;
    const pick = row.pick;
    return (
        <li
            className="happy-inference-discovery__row"
            data-happy-desktop-ui="inference-discovery-row"
            data-noted={row.note ? "true" : undefined}
            data-state={row.state.kind}
            title={row.source ? `${row.label}: ${row.source}` : row.label}
        >
            <span className="happy-inference-discovery__check">
                {pick ? (
                    <Checkbox
                        aria-label={`Import ${row.label}`}
                        checked={pick.selected}
                        disabled={props.locked}
                        onChange={(value) => props.onSelectedChange?.(row.id, value)}
                    />
                ) : null}
            </span>
            <IconTile {...row.tile} className="happy-inference-discovery__tile" />
            <span className="happy-inference-discovery__text">
                <span className="happy-inference-discovery__label">{row.label}</span>
                <span className="happy-inference-discovery__detail">{detail}</span>
                {row.note ? (
                    <span className="happy-inference-discovery__note">{row.note}</span>
                ) : null}
            </span>
            <span className="happy-inference-discovery__scope">
                {pick ? (
                    <SegmentedControl
                        aria-label={`Who ${row.label} is for`}
                        disabled={props.locked || !pick.selected}
                        onChange={(value) =>
                            props.onScopeChange?.(row.id, value as InferenceDiscoveryScope)
                        }
                        segments={SCOPES.map((scope) => {
                            const refusal =
                                scope.value === "team" ? pick.teamRefusal : pick.personalRefusal;
                            return {
                                ...scope,
                                ...(refusal ? { disabled: true, title: refusal } : {}),
                            };
                        })}
                        size="compact"
                        value={pick.scope}
                    />
                ) : null}
            </span>
            <span className="happy-inference-discovery__end">
                <RowEnd state={row.state} />
            </span>
        </li>
    );
}

export function InferenceDiscoveryList(props: InferenceDiscoveryListProps) {
    const here = props.here ?? "this computer";
    const resting = props.status === "searching" || props.status === "waiting";
    return (
        <div
            className="happy-inference-discovery"
            data-happy-desktop-ui="inference-discovery"
            data-status={props.status}
        >
            {resting ? (
                <p className="happy-inference-discovery__resting" role="status">
                    <Spinner size={16} tone="muted" />
                    {props.status === "waiting"
                        ? `Waiting for ${here} to connect…`
                        : `Looking on ${here} for AI sign-ins and keys…`}
                </p>
            ) : props.status === "failed" ? (
                <p
                    className="happy-inference-discovery__resting"
                    data-tone="attention"
                    role="status"
                >
                    <Icon name="alert" size={16} />
                    {props.error ?? `Looking on ${here} didn’t work.`}
                </p>
            ) : (
                <ul className="happy-inference-discovery__rows">
                    {props.rows.map((row) => (
                        <Row
                            key={row.id}
                            locked={props.status !== "ready"}
                            onScopeChange={props.onScopeChange}
                            onSelectedChange={props.onSelectedChange}
                            row={row}
                        />
                    ))}
                </ul>
            )}
        </div>
    );
}
