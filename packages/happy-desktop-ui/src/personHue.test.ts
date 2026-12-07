import { describe, expect, it } from "vitest";
import { personNameTone } from "./personHue";

/* The vectors every platform shares: FNV-1a 32-bit over the user ID's UTF-8
   bytes, unsigned, modulo the seven name colours. */
describe("personNameTone", () => {
    it.each([
        ["a", 5],
        ["ab", 2],
        ["kirill", 5],
        ["user1", 2],
        ["user2", 1],
        ["u01a21f69ba9e7102", 1],
        ["zz9", 1],
        ["héllo", 4],
    ])("gives %s colour %i", (userId, tone) => {
        expect(personNameTone(userId)).toBe(tone);
    });

    it("tells different people apart", () => {
        expect(new Set(["a", "ab", "user2", "héllo"].map(personNameTone)).size).toBe(4);
    });
});
