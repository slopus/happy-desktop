import { EmojiStickerPicker, StickerSuggestions } from "../../src/StickerPicker";
import { ThemeScope } from "../../src/ThemeScope";
import type { ThemeMode } from "../../src/ThemeScope";
import { stickersFind } from "../../src/stickerSearch";
import { ComponentPage, DimensionRule, Specimen } from "../kit";
import { stickerPack, stickerPacks, useStickerFixture } from "./stickerFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-420";

const noop = () => undefined;

function Picker(props: {
    readonly mode: ThemeMode;
    readonly tab?: "emoji" | "stickers";
    readonly bare?: boolean;
    readonly empty?: boolean;
    readonly emojiOnly?: boolean;
}) {
    const stickers = useStickerFixture({
        tab: props.tab ?? "stickers",
        ...(props.bare ? { packs: [stickerPack], recent: [], serverRecent: [] } : {}),
        ...(props.empty ? { packs: [], recent: [], serverRecent: [] } : {}),
        ...(props.emojiOnly ? { onSend: undefined } : {}),
    });
    return (
        <ThemeScope mode={props.mode}>
            <EmojiStickerPicker onEmojiSelect={noop} stickers={stickers} />
        </ThemeScope>
    );
}

export function EmojiStickerPickerPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="The composer’s one panel for emoji and stickers. A sticker is sent at a tap and leaves the draft alone. The strip jumps to a pack and follows the scroll; only the rows on screen are drawn. It offers no way to change a pack: the server’s own assistant does that."
            title="Emoji and sticker picker"
        >
            <div className="specimen-grid">
                <Specimen
                    detail="5 columns · 72px cells · recently used, used on this server, then each pack"
                    label="Stickers, light"
                    number="ESP-01"
                    stage="surface"
                >
                    <Picker mode="light" />
                    <DimensionRule label="width 378" />
                </Specimen>
                <Specimen
                    detail="the same panel on the dark palette"
                    label="Stickers, dark"
                    number="ESP-02"
                    stage="surface"
                >
                    <Picker mode="dark" />
                </Specimen>
                <Specimen
                    detail="every emoji, for the draft · 10 columns · 36px slots"
                    label="Emoji"
                    number="ESP-03"
                    stage="surface"
                >
                    <Picker mode="light" tab="emoji" />
                </Specimen>
                <Specimen
                    detail="one catalog pack, nothing sent yet and no pack of one’s own: the last line opens the assistant"
                    label="No pack of one’s own"
                    number="ESP-04"
                    stage="surface"
                >
                    <Picker bare mode="light" />
                </Specimen>
                <Specimen
                    detail="editing a message sends no sticker: emoji alone, without tabs"
                    label="While editing"
                    number="ESP-05"
                    stage="surface"
                >
                    <Picker emojiOnly mode="light" />
                </Specimen>
                <Specimen
                    detail="no packs and nothing sent, as on a new server: only who makes them"
                    label="Nothing yet"
                    number="ESP-06"
                    stage="surface"
                >
                    <Picker empty mode="light" />
                </Specimen>
                <Specimen
                    detail="over the composer while the draft is one emoji, 🎉"
                    label="Suggestions"
                    number="ESP-07"
                    stage="surface"
                >
                    <div style={{ width: "378px" }}>
                        <StickerSuggestions
                            emoji="🎉"
                            found={stickersFind(stickerPacks, "🎉")}
                            onSelect={noop}
                        />
                    </div>
                </Specimen>
            </div>
        </ComponentPage>
    );
}
