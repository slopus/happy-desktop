import { HappyScanCode } from "../../src/HappyScanCode";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-402";

/* An inert sign-in payload: its key is 32 bytes of plain words, which no relay has issued. */
const INERT = "HAPPY1:sign-in:aW5lcnQtcmV2aWV3LXNhbXBsZS1ub3QtYS1rZXktMDA";

export function HappyScanCodePage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="The welcome's live handoff code for Happy's own scanner: a white disc whose symbol, at error correction H, is round dots and rounded finders around Happy's violet H, with a full quiet zone, an orbit of faint particles outside it and a slow light round the edge. The symbol never moves; under reduced motion nothing does."
            title="Happy scan code"
        >
            <Specimen
                detail="200 px as the welcome's card draws it · 240 px · 160 px"
                label="Sizes"
                number="01"
                stage="surface"
            >
                <div
                    style={{ alignItems: "center", display: "flex", gap: "40px", padding: "16px" }}
                >
                    <HappyScanCode data={INERT} size={200} />
                    <HappyScanCode data={INERT} size={240} />
                    <HappyScanCode data={INERT} size={160} />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
