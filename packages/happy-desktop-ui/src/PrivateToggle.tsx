import { Button } from "./Button";
import { Tooltip } from "./Tooltip";
import { t } from "happy-desktop-i18n";

export type PrivateToggleProps = {
    /** Whether it is private. */
    value: boolean;
    onChange?: (value: boolean) => void;
    /** Holds it, such as while the Happy Agent is away. */
    disabled?: boolean;
    className?: string;
    "data-testid"?: string;
};

/**
 * C-430 PrivateToggle — one lock that makes something private, for what is
 * shared unless it is set. Off it says only what it does; on, the lock stands
 * on its own fill. Its name is "Private" either way, so it never claims that a
 * thing is shared.
 */
export function PrivateToggle(props: PrivateToggleProps) {
    const label = t().conversation.taskAudience.private;
    return (
        <Tooltip label={label} placement="bottom">
            <Button
                aria-label={label}
                aria-pressed={props.value}
                className={["happy-private-toggle", props.className].filter(Boolean).join(" ")}
                data-testid={props["data-testid"]}
                disabled={props.disabled === true}
                icon="lock"
                iconOnly
                onClick={() => props.onChange?.(!props.value)}
                size="small"
                variant="ghost"
            />
        </Tooltip>
    );
}
