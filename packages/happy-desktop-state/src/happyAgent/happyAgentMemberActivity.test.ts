import { expect, it } from "vitest";
import {
    HAPPY_AGENT_MEMBER_ACTIVITY_UNKNOWN_VENDOR,
    happyAgentMemberActivityRead,
} from "./happyAgentMemberActivity.js";

/* `GET /v0/usage/members` reads into maps per provider, days oldest first; a
 * person who never sent a message has no last-active time, and what the
 * server could not file under a provider stays under `unknown`. */
it("reads each person's days and totals, with null lastActiveAt and the unknown vendor", () => {
    const members = happyAgentMemberActivityRead({
        members: [
            {
                userId: "u-alice",
                daily: [
                    {
                        date: "2026-12-11",
                        messages: 2,
                        tokens: 900,
                        byVendor: {
                            "claude-code": { messages: 2, tokens: 800 },
                            [HAPPY_AGENT_MEMBER_ACTIVITY_UNKNOWN_VENDOR]: {
                                messages: 0,
                                tokens: 100,
                            },
                            codex: { messages: 0, tokens: 0 },
                        },
                    },
                    { date: "2026-12-01", messages: 1, tokens: 0, byVendor: {} },
                    { date: "not a day", messages: 5, tokens: 5, byVendor: {} },
                ],
                totals: {
                    messages: 3,
                    tokens: 900,
                    chats: 2,
                    byVendor: {
                        "claude-code": { messages: 2, tokens: 800 },
                        [HAPPY_AGENT_MEMBER_ACTIVITY_UNKNOWN_VENDOR]: { messages: 1, tokens: 100 },
                    },
                },
                activeDays: 2,
                lastActiveAt: 1_765_400_000_000,
            },
            {
                userId: "u-bob",
                daily: [{ date: "2026-12-10", messages: 0, tokens: 40, byVendor: {} }],
                totals: { messages: 0, tokens: 40, chats: 0, byVendor: {} },
                activeDays: 0,
                lastActiveAt: null,
            },
            { userId: "", daily: [] },
        ],
    });

    expect(members).toHaveLength(2);
    const [alice, bob] = members!;
    expect(alice!.daily.map((day) => day.date)).toEqual(["2026-12-01", "2026-12-11"]);
    expect(alice!.daily[1]!.byVendor).toEqual(
        new Map([
            ["claude-code", { messages: 2, tokens: 800 }],
            [HAPPY_AGENT_MEMBER_ACTIVITY_UNKNOWN_VENDOR, { messages: 0, tokens: 100 }],
        ]),
    );
    expect(alice!.totals).toEqual({
        messages: 3,
        tokens: 900,
        chats: 2,
        byVendor: new Map([
            ["claude-code", { messages: 2, tokens: 800 }],
            [HAPPY_AGENT_MEMBER_ACTIVITY_UNKNOWN_VENDOR, { messages: 1, tokens: 100 }],
        ]),
    });
    expect(alice!.lastActiveAt).toBe(1_765_400_000_000);
    expect(bob!.lastActiveAt).toBeNull();
    expect(bob!.totals.byVendor.size).toBe(0);
    expect(happyAgentMemberActivityRead({ people: [] })).toBeUndefined();
});
