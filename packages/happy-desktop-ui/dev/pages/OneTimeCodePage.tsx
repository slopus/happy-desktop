import { OneTimeCode } from "../../src/OneTimeCode";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-405";

/* Every time here is pinned so the page renders the same twice: the product
   passes a ticking clock, the blueprint passes these. */
const STARTED_AT = Date.parse("2026-12-17T09:00:00Z");
const PERIOD = 30_000;

const column = {
    display: "flex",
    flexDirection: "column" as const,
    gap: "16px",
    width: "360px",
};

export function OneTimeCodePage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="A sign-in code as an authenticator app shows it: large monospace digits in two groups, a wait ring and whole seconds left, and a copy action that takes the digits alone. It owns no timer; the surface passes its clock's now."
            title="One-time code"
        >
            <Specimen
                detail="28/34 mono digits · groups 10px apart · 14px ring and 13/18 seconds · copy at the trailing edge"
                label="Across one period"
                number="01"
                stage="surface"
            >
                <div style={column}>
                    {[0, 12_000, 29_200].map((spent) => (
                        <OneTimeCode
                            code="492039"
                            copyLabel="Copy code"
                            expiresAt={STARTED_AT + PERIOD}
                            key={spent}
                            now={STARTED_AT + spent}
                            startedAt={STARTED_AT}
                        />
                    ))}
                </div>
            </Specimen>

            <Specimen
                detail="seven digits split 3 + 4, eight split 4 + 4"
                label="Longer codes"
                number="02"
                stage="surface"
            >
                <div style={column}>
                    {["4920391", "49203917"].map((code) => (
                        <OneTimeCode
                            code={code}
                            copyLabel="Copy code"
                            expiresAt={STARTED_AT + PERIOD}
                            key={code}
                            now={STARTED_AT + 6_000}
                            startedAt={STARTED_AT}
                        />
                    ))}
                </div>
            </Specimen>

            <Specimen
                detail="at zero the digits dim until the next code arrives"
                label="Expired"
                number="03"
                stage="surface"
            >
                <div style={column}>
                    <OneTimeCode
                        code="492039"
                        copyLabel="Copy code"
                        expiresAt={STARTED_AT + PERIOD}
                        now={STARTED_AT + PERIOD}
                        startedAt={STARTED_AT}
                    />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
