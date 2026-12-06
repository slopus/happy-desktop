import { ComposerFooterBar } from "../../src/ConversationDock";
import { ComposerRufloControl } from "../../src/ComposerRufloControl";
import { HappyAgentControlMenu } from "../../src/HappyAgentSessionControls";
import { ComponentPage, Specimen } from "../kit";

export const componentNumber = "C-377";

/** The access mode the switch sits beside, as the composer footer shows it. */
function Auto() {
    return (
        <HappyAgentControlMenu
            items={[
                { kind: "item", id: "auto", label: "Auto", icon: "check" },
                { kind: "item", id: "full_access", label: "Full access" },
            ]}
            menuPlacement="above"
            menuWidth={200}
            onSelect={() => undefined}
            value="Auto"
            variant="ghost"
        />
    );
}

function Footer(props: { onUnavailable: string; open?: boolean }) {
    return (
        <div
            style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "flex-end",
                width: 480,
                height: props.open ? 220 : 40,
            }}
        >
            <ComposerFooterBar
                leading={
                    <>
                        <Auto />
                        <ComposerRufloControl
                            onUnavailable={props.onUnavailable}
                            previewOpen={props.open}
                        />
                    </>
                }
            />
        </div>
    );
}

export function ComposerRufloControlPage() {
    return (
        <ComponentPage
            number={componentNumber}
            title="Composer Ruflo control"
            summary="Ruflo's switch for one conversation, beside the access mode under the composer. Ruflo is not a model: its menu says so and changes nothing the model picker sets. There is no Ruflo runtime yet, so a conversation is always off and On says why it cannot be picked."
        >
            <Specimen
                number="01"
                label="Closed"
                detail="A quiet chip after Auto: Ruflo · Off."
                stage="surface"
            >
                <Footer onUnavailable="turned off in Settings" />
            </Specimen>
            <Specimen
                number="02"
                label="Turned off in Settings"
                detail="The general switch is off, which every conversation obeys."
                stage="surface"
            >
                <Footer onUnavailable="turned off in Settings" open />
            </Specimen>
            <Specimen
                number="03"
                label="Not available on this computer"
                detail="The general switch is on, but no Ruflo runtime is installed here."
                stage="surface"
            >
                <Footer onUnavailable="not available on this computer" open />
            </Specimen>
        </ComponentPage>
    );
}
