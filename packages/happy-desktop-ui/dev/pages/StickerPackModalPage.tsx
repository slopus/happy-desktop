import { StickerPackModal } from "../../src/StickerPackModal";
import { ThemeScope } from "../../src/ThemeScope";
import { ComponentPage, Specimen } from "../kit";
import { stickerPack } from "./stickerFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-421";

const noop = () => undefined;

export function StickerPackModalPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="The pack a sent sticker is from, to look at: its title, who made it, and its stickers with the outline they are sent with. Nothing on it changes a pack."
            title="Sticker pack"
        >
            <div className="specimen-grid">
                {(["light", "dark"] as const).map((mode, index) => (
                    <Specimen
                        detail="four across · 80px pictures · an animated one plays at a press"
                        key={mode}
                        label={mode === "light" ? "A pack, light" : "A pack, dark"}
                        number={`SPM-0${String(index + 1)}`}
                        stage="surface"
                    >
                        <ThemeScope mode={mode}>
                            <StickerPackModal
                                onClose={noop}
                                read={{ status: "ready", pack: stickerPack }}
                            />
                        </ThemeScope>
                    </Specimen>
                ))}
                <Specimen
                    detail="asked for by id, not answered yet"
                    label="Reading"
                    number="SPM-03"
                    stage="surface"
                >
                    <StickerPackModal onClose={noop} read={{ status: "loading" }} />
                </Specimen>
                <Specimen
                    detail="taken down, or not the reader’s to see · the sent sticker stays as it was"
                    label="Gone"
                    number="SPM-04"
                    stage="surface"
                >
                    <StickerPackModal onClose={noop} read={{ status: "missing" }} />
                </Specimen>
            </div>
        </ComponentPage>
    );
}
