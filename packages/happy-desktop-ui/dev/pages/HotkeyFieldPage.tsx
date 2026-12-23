import type { Hotkey } from "happy-desktop-state";
import { HotkeyField } from "../../src/HotkeyField";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-422";

const noop = () => undefined;
const usual: Hotkey = { key: "Space", modifiers: ["control", "option"] };
const longest: Hotkey = { key: "Space", modifiers: ["control", "option", "shift", "command"] };

const STATES = [
    { label: "Set", number: "S-01", props: { value: usual } },
    { label: "Every modifier", number: "S-02", props: { value: longest } },
    { label: "Refused by the system", number: "S-03", props: { value: usual, invalid: true } },
    { label: "Off", number: "S-04", props: { value: usual, disabled: true } },
] as const;

export function HotkeyFieldPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="A system-wide keyboard shortcut and the way to change it. Press it, then the new shortcut; Escape and a press elsewhere keep the one it had. The well is 160 × 28 whatever it shows."
            title="Hotkey field"
        >
            <div className="specimen-grid specimen-grid--sizes">
                {STATES.map((state) => (
                    <Specimen
                        detail="well 160×28"
                        key={state.number}
                        label={state.label}
                        number={state.number}
                        stage="surface"
                    >
                        <div style={{ display: "flex", justifyContent: "center", padding: "28px" }}>
                            <HotkeyField
                                {...state.props}
                                aria-label={state.label}
                                onChange={noop}
                            />
                        </div>
                    </Specimen>
                ))}
            </div>
        </ComponentPage>
    );
}
