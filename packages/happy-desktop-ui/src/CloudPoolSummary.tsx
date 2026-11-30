import type { CSSProperties } from "react";
import { IconTile, type IconTileProps } from "./IconTile";
import { PoolDial, type PoolDialStatus } from "./PoolDial";

export type CloudPoolSummaryProps = {
    readonly name: string;
    readonly tile: IconTileProps;
    /** The burn rate: expected mean utilization over the next 7 days, 0–100. Null: not worked out yet. */
    readonly burn: number | null;
    /** From the burn: the dial's tone. */
    readonly status: PoolDialStatus;
    /** Whether the pool will be there when asked: the sentence's tone, never the dial's. */
    readonly availability: PoolDialStatus;
    /** Already worded: "Fine this week", "Runs out Thu 2 PM for ~6 h". */
    readonly sentence: string;
    /** Already worded: "54% used now, peaks 88% Thu". */
    readonly detail: string;
    readonly className?: string;
    readonly style?: CSSProperties;
};

/**
 * CloudPoolSummary — one Happy Cloud pool at a glance: its 40px dial, then
 * the provider's name, one sentence in the availability's tone and what it
 * uses now. It stands alone, so wherever usage is summed up can carry it.
 */
export function CloudPoolSummary(props: CloudPoolSummaryProps) {
    return (
        <section
            className={["happy-cloud-pool-summary", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="cloud-pool-summary"
            style={props.style}
        >
            <PoolDial
                label={`${props.name} burn rate: ${props.burn === null ? "not known yet" : `${String(Math.round(props.burn))}%`}`}
                size="summary"
                status={props.status}
                {...(props.burn === null ? {} : { value: props.burn })}
            />
            <span className="happy-cloud-pool-summary__text">
                <span className="happy-cloud-pool-summary__name">
                    <IconTile {...props.tile} size="small" />
                    {props.name}
                </span>
                <span
                    className="happy-cloud-pool-summary__sentence"
                    data-happy-desktop-ui="cloud-pool-summary-sentence"
                    data-status={props.availability}
                >
                    {props.sentence}
                </span>
                <span className="happy-cloud-pool-summary__detail">{props.detail}</span>
            </span>
        </section>
    );
}
