import type { CSSProperties } from "react";
import { IconTile, type IconTileProps } from "./IconTile";
import { PoolDial } from "./PoolDial";

export type CloudPoolSummaryProps = {
    readonly name: string;
    readonly tile: IconTileProps;
    /** The pool's used share, 0–100: the plain mean of its accounts'. */
    readonly utilization: number;
    /** Already worded: "3 accounts · 5 hours 30% · Week 41%". */
    readonly detail: string;
    readonly className?: string;
    readonly style?: CSSProperties;
};

/**
 * CloudPoolSummary — one Happy Cloud pool at a glance: its 40px dial of what
 * it has used, then the provider's name, that share in words and its windows.
 * It stands alone, so wherever usage is summed up can carry it.
 */
export function CloudPoolSummary(props: CloudPoolSummaryProps) {
    const used = `${String(Math.round(props.utilization))}% used`;
    return (
        <section
            className={["happy-cloud-pool-summary", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="cloud-pool-summary"
            style={props.style}
        >
            <PoolDial label={`${props.name}: ${used}`} size="summary" value={props.utilization} />
            <span className="happy-cloud-pool-summary__text">
                <span className="happy-cloud-pool-summary__name">
                    <IconTile {...props.tile} size="small" />
                    {props.name}
                </span>
                <span
                    className="happy-cloud-pool-summary__sentence"
                    data-happy-desktop-ui="cloud-pool-summary-sentence"
                >
                    {used}
                </span>
                <span className="happy-cloud-pool-summary__detail">{props.detail}</span>
            </span>
        </section>
    );
}
