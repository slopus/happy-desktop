import { t } from "happy-desktop-i18n";
import { SegmentedControl } from "../../SegmentedControl";
import { TextField } from "../../TextField";

/** The next top-up's amount: a preset, or one typed. */
export interface HappyAgentTopUpChoice {
    /** Preset amounts by value, with their labels. */
    readonly presets: readonly { readonly value: string; readonly label: string }[];
    /** The preset picked, or `custom`. */
    readonly selected: string;
    /** The typed amount while `custom` is picked. */
    readonly custom: string;
    /** The currency's symbol before the typed amount. */
    readonly symbol: string;
    /** Why the typed amount cannot be paid, for example "From $5 to $1,000"; empty while none is typed. */
    readonly invalid?: string;
}

/**
 * The amounts credit is bought in, and the field for another one: the two
 * controls Settings › Billing and a conversation out of credit share. They
 * stand in whatever row their owner lays out.
 */
export function HappyAgentTopUpAmount(props: {
    readonly choice: HappyAgentTopUpChoice;
    readonly disabled?: boolean;
    onSelect(value: string): void;
    onCustomChange(value: string): void;
    onSubmit(): void;
}) {
    const words = t().settingsAccess.payments;
    const { choice } = props;
    return (
        <>
            <SegmentedControl
                aria-label={words.amount}
                disabled={props.disabled}
                onChange={props.onSelect}
                segments={[...choice.presets, { value: "custom", label: words.other }]}
                size="small"
                value={choice.selected}
            />
            {choice.selected === "custom" ? (
                <TextField
                    aria-label={words.amount}
                    autoFocus
                    className="happy-agent-payments__amount"
                    disabled={props.disabled}
                    leadingText={choice.symbol}
                    onSubmit={props.onSubmit}
                    onValueChange={props.onCustomChange}
                    placeholder="0"
                    size="small"
                    value={choice.custom}
                    {...(choice.invalid ? { error: choice.invalid } : {})}
                />
            ) : null}
        </>
    );
}
