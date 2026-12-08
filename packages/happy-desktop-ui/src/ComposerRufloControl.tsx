import { HappyAgentControlMenu } from "./HappyAgentSessionControls";

export type ComposerRufloControlProps = {
    /**
     * Why "On" cannot be picked for this conversation, said beside it: the
     * general switch is off in Settings, or Ruflo cannot run on this computer.
     */
    onUnavailable: string;
    disabled?: boolean;
    /** Renders the menu already open, for a blueprint or test. */
    previewOpen?: boolean;
    className?: string;
    "data-testid"?: string;
};

/**
 * The composer footer's Ruflo switch for one conversation, beside the access
 * mode. Ruflo is not a model and changes nothing the model picker sets. It is
 * off, and "On" is shown with the reason it cannot be chosen; there is no "on"
 * state until a Ruflo runtime exists to report one.
 */
export function ComposerRufloControl(props: ComposerRufloControlProps) {
    return (
        <HappyAgentControlMenu
            className={["happy-composer-ruflo-control", props.className].filter(Boolean).join(" ")}
            data-testid={props["data-testid"]}
            disabled={props.disabled}
            items={[
                { kind: "item", id: "off", label: "Off", checked: true },
                {
                    kind: "item",
                    id: "on",
                    label: "On",
                    disabled: true,
                    detail: props.onUnavailable,
                },
            ]}
            menuLabel="Ruflo for this conversation"
            menuNote="Ruflo is an optional orchestration engine, not a model. It never changes model, effort, speed, or account."
            menuPlacement="above"
            menuWidth={280}
            onSelect={() => undefined}
            previewOpen={props.previewOpen}
            value="Ruflo · Off"
            variant="ghost"
        />
    );
}
