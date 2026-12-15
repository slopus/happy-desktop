import { OnboardingSky } from "../../src/OnboardingSky";
import { ThemeScope } from "../../src/ThemeScope";
import { WelcomeEntryCards, type WelcomeHandoffCode } from "../../src/WelcomeEntryCards";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-403";

const noop = () => undefined;
/* An inert sign-in payload: its key is 32 bytes of plain words, which no relay has issued. */
const INERT = "HAPPY1:sign-in:aW5lcnQtcmV2aWV3LXNhbXBsZS1ub3QtYS1rZXktMDA";

/** A patch of the onboarding sky, the only surface the cards are drawn on. */
function Sky(props: {
    appearance: "light" | "dark";
    code: WelcomeHandoffCode;
    busy?: boolean;
    handoff?: boolean;
}) {
    return (
        <ThemeScope mode={props.appearance}>
            <div
                data-appearance={props.appearance}
                data-backdrop="sky"
                style={{
                    alignItems: "center",
                    display: "flex",
                    height: "440px",
                    justifyContent: "center",
                    position: "relative",
                    width: "920px",
                }}
            >
                <OnboardingSky appearance={props.appearance} />
                <div
                    style={{ display: "flex", justifyContent: "center", width: "100%", zIndex: 1 }}
                >
                    <WelcomeEntryCards
                        cloud={{
                            actionLabel: "Setup Happy Cloud",
                            points: [
                                "Always-on agents",
                                "Invite your team",
                                "Connect multiple computers",
                            ],
                            onAction: noop,
                            tag: "Beta",
                            title: "Happy Cloud",
                        }}
                        {...(props.handoff === false
                            ? {}
                            : {
                                  handoff: {
                                      code: props.code,
                                      copy: "From Happy app on your phone scan this code to finish setup.",
                                      title: "I started setup on my phone",
                                  },
                              })}
                        selfHost={{
                            actionLabel: "Self host on this computer",
                            ...(props.busy ? { busy: true } : {}),
                            points: ["Runs on this computer", "Your data stays here", "No account needed"],
                            onAction: noop,
                            status: props.busy
                                ? { text: "Setting up Happy on this computer…" }
                                : null,
                            title: "Self-host Happy",
                        }}
                    />
                </div>
            </div>
        </ThemeScope>
    );
}

export function WelcomeEntryCardsPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="The first launch's three ways in, one row of equal glass cards (232–272 px, 16 px apart, 856 px at most): I started from mobile with its live code already up, Self-host Happy, and Start a new cloud server with Beta on its top edge. The code's 200 px room is held whatever the code is doing, so nothing moves."
            title="Welcome entry cards"
        >
            <Specimen detail="a code to scan" label="Dark sky" number="01" stage="surface">
                <Sky appearance="dark" code={{ kind: "code", data: INERT }} />
            </Specimen>
            <Specimen detail="a code to scan" label="Light sky" number="02" stage="surface">
                <Sky appearance="light" code={{ kind: "code", data: INERT }} />
            </Specimen>
            <Specimen
                detail="a phone scanned it: its emoji in the code's room"
                label="Claimed"
                number="03"
                stage="surface"
            >
                <Sky
                    appearance="dark"
                    code={{ kind: "claimed", emoji: ["🦊", "🌵", "🚲", "🍋"] }}
                />
            </Specimen>
            <Specimen detail="getting a code" label="Loading" number="04" stage="surface">
                <Sky appearance="dark" code={{ kind: "loading" }} />
            </Specimen>
            <Specimen
                detail="no code could be had; asked again by itself, or now"
                label="Offline"
                number="05"
                stage="surface"
            >
                <Sky
                    appearance="dark"
                    code={{
                        kind: "offline",
                        message: "Happy Cloud isn't reachable right now. Try again.",
                        onRetry: noop,
                    }}
                />
            </Specimen>
            <Specimen
                detail="Self-host busy, its status under its action"
                label="Setting up"
                number="06"
                stage="surface"
            >
                <Sky appearance="dark" busy code={{ kind: "code", data: INERT }} />
            </Specimen>
            <Specimen
                detail="a shell that cannot sign in from a phone: two cards"
                label="No handoff"
                number="07"
                stage="surface"
            >
                <Sky appearance="dark" code={{ kind: "loading" }} handoff={false} />
            </Specimen>
        </ComponentPage>
    );
}
