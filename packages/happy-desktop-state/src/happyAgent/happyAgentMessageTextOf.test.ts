import { describe, expect, it } from "vitest";
import {
    COMPOSER_QUOTE_MAX_COUNT,
    COMPOSER_QUOTE_MAX_LENGTH,
    type ComposerAttachment,
    type ComposerMessageQuote,
} from "../modules/composer/composerState.js";
import { happyAgentMessageTextOf } from "./happyAgentComposerAttachment.js";

function quotes(...items: readonly Omit<ComposerMessageQuote, "id">[]): ComposerAttachment[] {
    return items.map((item, index) => ({ ...item, kind: "messageQuote", id: `q${String(index)}` }));
}

describe("happyAgentMessageTextOf", () => {
    it("writes each quote with its reply a blank line below, then the message", () => {
        expect(
            happyAgentMessageTextOf(
                "Overall, ship it.",
                quotes(
                    { text: "First passage", comment: "Yes, this part." },
                    { text: "Second passage" },
                ),
            ),
        ).toBe("> First passage\n\nYes, this part.\n\n> Second passage\n\nOverall, ship it.");
    });

    it("sends quotes alone when nothing was typed", () => {
        expect(happyAgentMessageTextOf("  \n", quotes({ text: "Only this" }))).toBe("> Only this");
        expect(happyAgentMessageTextOf("Untouched", [])).toBe("Untouched");
    });

    it("keeps a multi-paragraph quote and reply as one block each", () => {
        expect(
            happyAgentMessageTextOf(
                "",
                quotes({ text: "One.\r\n\r\nTwo.", comment: "Para A.\n\nPara B." }),
            ),
        ).toBe("> One.\n>\n> Two.\n\nPara A.\n\nPara B.");
    });

    it("fences code inside the quote, keeping its indentation", () => {
        expect(
            happyAgentMessageTextOf(
                "",
                quotes({ text: "  const x = 1;\n  return x;", codeBlock: true, language: "ts" }),
            ),
        ).toBe("> ```ts\n>   const x = 1;\n>   return x;\n> ```");
        expect(happyAgentMessageTextOf("", quotes({ text: "a ``` b", codeBlock: true }))).toBe(
            "> ````\n> a ``` b\n> ````",
        );
    });

    it("caps quote length and count", () => {
        const long = `${"word ".repeat(COMPOSER_QUOTE_MAX_LENGTH)}`;
        const [line] = happyAgentMessageTextOf("", quotes({ text: long })).split("\n");
        expect(line!.length).toBeLessThanOrEqual(COMPOSER_QUOTE_MAX_LENGTH + 2);
        expect(line!.endsWith("word…")).toBe(true);

        const many = Array.from({ length: COMPOSER_QUOTE_MAX_COUNT + 3 }, (_, index) => ({
            text: `q${String(index)}`,
        }));
        const sent = happyAgentMessageTextOf("", quotes(...many));
        expect(sent.match(/^> /gmu)?.length).toBe(COMPOSER_QUOTE_MAX_COUNT);
    });
});
