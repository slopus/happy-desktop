import { formatPercent, t } from "happy-desktop-i18n";
import type { CSSProperties } from "react";
import { IconTile, type IconTileProps } from "./IconTile";
import { PoolDial } from "./PoolDial";

export type CloudPoolSummaryProps = {
    readonly name: string;
    readonly tile: IconTileProps;
    /**
     * What the pool has left in its tightest window, 0–100: the lowest of its
     * windows' means, as its table's Average row reads them. Absent while
     * none of its accounts has a reading.
     */
    readonly left?: number;
    /** Already worded: "7 accounts · Weekly 53% left · Session 72% left", or "7 accounts". */
    readonly detail: string;
    readonly className?: string;
    readonly style?: CSSProperties;
};

/**
 * CloudPoolSummary — one Happy Cloud pool at a glance: its 40px dial of what
 * it has left, then the provider's name, that share in words and its windows.
 * It stands alone, so wherever usage is summed up can carry it.
 */
export function CloudPoolSummary(props: CloudPoolSummaryProps) {
    const words = t().onboarding.cloudPoolSummary;
    const left =
        props.left === undefined
            ? words.noUsage
            : words.left({ percent: formatPercent(Math.round(props.left) / 100) });
    return (
        <section
            className={["happy-cloud-pool-summary", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="cloud-pool-summary"
            style={props.style}
        >
            <PoolDial
                label={words.dialLabel({ name: props.name, left })}
                measure="left"
                size="summary"
                {...(props.left === undefined ? {} : { value: props.left })}
            />
            <span className="happy-cloud-pool-summary__text">
                <span className="happy-cloud-pool-summary__name">
                    <IconTile {...props.tile} size="small" />
                    {props.name}
                </span>
                <span
                    className="happy-cloud-pool-summary__sentence"
                    data-happy-desktop-ui="cloud-pool-summary-sentence"
                >
                    {left}
                </span>
                <span className="happy-cloud-pool-summary__detail">{props.detail}</span>
            </span>
        </section>
    );
}
