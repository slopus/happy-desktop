import { Sticker, StickerCell, stickerPictureOf } from "../../src/Sticker";
import { ThemeScope, type ThemeMode } from "../../src/ThemeScope";
import { ComponentPage, FullScreenSpecimen, Specimen } from "../kit";
import {
    StickerAgentConversation,
    StickerChannelConversation,
    stickerCactus,
    stickerDog,
    stickerMug,
    stickerStar,
} from "./stickerFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-419";

const shapes = [stickerMug, stickerCactus, stickerDog, stickerStar] as const;
const appearances = ["light", "dark"] as const satisfies readonly ThemeMode[];

const ground = {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "32px",
    boxSizing: "border-box",
    padding: "24px",
    background: "var(--surface)",
} as const;

export function StickerPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="A sticker as sent: the picture alone, its longest side 180px, over a 1.5px white outline and a soft shadow that follow its edge. Both are drawn once into its canvas, so nothing filters while it scrolls. An animated one plays once in view, holds its last frame, and plays again at a press."
            title="Sticker"
        >
            {appearances.map((mode, index) => (
                <Specimen
                    detail="square · tall 73 × 180 · wide 180 × 67 · animated, 20 frames once"
                    key={mode}
                    label={mode === "light" ? "Every shape, light" : "Every shape, dark"}
                    number={`ST-0${String(index + 1)}`}
                    stage="surface"
                >
                    <ThemeScope mode={mode}>
                        <div data-testid={`sticker-shapes-${mode}`} style={ground}>
                            {shapes.map((item) => (
                                <Sticker
                                    key={item.id}
                                    picture={stickerPictureOf(item)}
                                    playId={`shapes-${mode}-${item.id}`}
                                />
                            ))}
                        </div>
                    </ThemeScope>
                </Specimen>
            ))}
            <Specimen
                detail="72px cell · 60px picture, no outline · still until the pointer or the keyboard is on it"
                label="To choose"
                number="ST-03"
                stage="surface"
            >
                <div style={{ display: "flex" }}>
                    {shapes.map((item) => (
                        <StickerCell
                            key={item.id}
                            onSelect={() => undefined}
                            picture={stickerPictureOf(item)}
                        />
                    ))}
                </div>
            </Specimen>
            {appearances.map((mode, index) => (
                <FullScreenSpecimen
                    detail="no bubble, no tool line, no album · “View pack” in the context menu"
                    key={`agent-${mode}`}
                    label={`With an agent, ${mode}`}
                    number={`ST-0${String(index + 4)}`}
                    screen={`stickers-agent-${mode}`}
                    window={{ width: 760, height: 860 }}
                >
                    <ThemeScope mode={mode}>
                        <div
                            style={{
                                display: "flex",
                                height: "100%",
                                background: "var(--surface)",
                            }}
                        >
                            <StickerAgentConversation
                                agent={[stickerStar]}
                                id={`sticker-agent-${mode}`}
                                own={[stickerMug, stickerDog]}
                            />
                        </div>
                    </ThemeScope>
                </FullScreenSpecimen>
            ))}
            {appearances.map((mode, index) => (
                <FullScreenSpecimen
                    detail="other people’s, one’s own, and a reply that reads “🎉 Sticker”"
                    key={`channel-${mode}`}
                    label={`In a channel, ${mode}`}
                    number={`ST-0${String(index + 6)}`}
                    screen={`stickers-channel-${mode}`}
                    window={{ width: 760, height: 980 }}
                >
                    <ThemeScope mode={mode}>
                        <div
                            style={{
                                display: "flex",
                                height: "100%",
                                background: "var(--surface)",
                            }}
                        >
                            <StickerChannelConversation
                                id={`sticker-channel-${mode}`}
                                messages={[
                                    { author: "u-jamie", text: "The new build is out." },
                                    { author: "u-jamie", sticker: stickerStar },
                                    { author: "u-ada", text: "Well done!", replyTo: 1 },
                                    { author: "u-ada", sticker: stickerDog, replyTo: 1 },
                                    {
                                        author: "u-remy",
                                        sticker: stickerCactus,
                                        forwardedFrom: "u-jamie",
                                    },
                                ]}
                            />
                        </div>
                    </ThemeScope>
                </FullScreenSpecimen>
            ))}
        </ComponentPage>
    );
}
