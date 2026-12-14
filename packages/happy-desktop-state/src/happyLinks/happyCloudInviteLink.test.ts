import { expect, it } from "vitest";
import {
    happyCloudInviteLinkFormat,
    happyCloudInviteLinkParse,
    happyCloudInviteLinkRedact,
    happyCloudInviteTokenValid,
} from "./happyCloudInviteLink.js";
import { happyExternalLinkParse } from "./happyInstanceLink.js";

/*
 * An invitation is one token in the fragment of one of a few addresses. Nothing
 * else is an invite, and an invite address that does not carry exactly that
 * is invalid without Happy Cloud being asked. The same grammar reads a link
 * from the system, a message, the app's own browser and a page the app shows.
 */

const TOKEN = "q3T9vYk2mLx8RfA0pWn4cZs7HbE1uJd6GoV5iNy_-Xt";
const INVALID = { kind: "invalid" } as const;

it("reads every address an invitation is at", () => {
    expect(TOKEN).toHaveLength(43);
    for (const address of [
        "https://join.happy.engineering/",
        "https://join.happy.engineering",
        "HTTPS://JOIN.Happy.Engineering/",
        "happy://cloud/join",
        "https://happybases.com/join",
        "https://acme.happybases.com/join",
        "HTTPS://Acme.HappyBases.com/join",
    ]) {
        expect(happyCloudInviteLinkParse(`${address}#${TOKEN}`)).toEqual({
            kind: "invite",
            token: TOKEN,
        });
        // The window takes it from wherever a link reaches it.
        expect(happyExternalLinkParse(`${address}#${TOKEN}`)).toEqual({
            kind: "cloudInvite",
            invite: { kind: "invite", token: TOKEN },
        });
    }
});

it("leaves every other path, host and scheme to whatever else reads links", () => {
    for (const url of [
        `happy://cloud/joins#${TOKEN}`,
        `happy://cloud/join/#${TOKEN}`,
        `happy://cloud/join/extra#${TOKEN}`,
        `happy://cloud/invite#${TOKEN}`,
        `happy://cloud/#${TOKEN}`,
        `happy://clouds/join#${TOKEN}`,
        `happy://cloud/Join#${TOKEN}`,
        `happy://cloud/JOIN#${TOKEN}`,
        `happy://cloud/%6Aoin#${TOKEN}`,
        `happy://cloud/join%23${TOKEN}`,
        `happy://cloud:1/join#${TOKEN}`,
        `happy://user@cloud/join#${TOKEN}`,
        `happy:/cloud/join#${TOKEN}`,
        `happy:cloud/join#${TOKEN}`,
        ` happy://cloud/join#${TOKEN}`,
        `https://happybases.com/#${TOKEN}`,
        `https://happybases.com/join/#${TOKEN}`,
        `https://happybases.com/Join#${TOKEN}`,
        `https://happybases.com/%6Aoin#${TOKEN}`,
        `https://happybases.com/join;x#${TOKEN}`,
        `https://happybases.com//join#${TOKEN}`,
        `https://happybases.com/invite/${TOKEN}`,
        `https://happybases.com./join#${TOKEN}`,
        `https://happybases.com:443/join#${TOKEN}`,
        `https://:pass@happybases.com/join#${TOKEN}`,
        // No letter outside ASCII folds onto the host: a long s is not an s.
        `https://happyba\u017fes.com/join#${TOKEN}`,
        `https://acme.happybases.com/Join#${TOKEN}`,
        `https://acme.happybases.com:443/join#${TOKEN}`,
        `https://acme.happybases.com.example.com/join#${TOKEN}`,
        `https://join.happybases.com/#${TOKEN}`,
        `https://join.happy.engineering/join#${TOKEN}`,
        `https://join.happy.engineering//#${TOKEN}`,
        `https://join.happy.engineering:443/#${TOKEN}`,
        `https://join.happy.engineering.example.com/#${TOKEN}`,
        `https://user@join.happy.engineering/#${TOKEN}`,
        `http://join.happy.engineering/#${TOKEN}`,
        `https://happybases.com.example.com/join#${TOKEN}`,
        `https://happybases.computer/join#${TOKEN}`,
        `http://happybases.com/join#${TOKEN}`,
        `https://user@happybases.com/join#${TOKEN}`,
        `https://happybases.com:8443/join#${TOKEN}`,
        "happy://cloud/servers",
        "not a url",
        "",
    ]) {
        expect(happyCloudInviteLinkParse(url), url).toBeUndefined();
        expect(happyExternalLinkParse(url).kind, url).not.toBe("cloudInvite");
    }
});

it("compares the scheme and host in any letter case, and the path as written", () => {
    for (const address of [
        "HAPPY://CLOUD/join",
        "Happy://Cloud/join",
        "HTTPS://HAPPYBASES.COM/join",
        "https://HappyBases.com/join",
    ])
        expect(happyCloudInviteLinkParse(`${address}#${TOKEN}`), address).toEqual({
            kind: "invite",
            token: TOKEN,
        });
});

it("reads the token from the fragment alone and ignores a query", () => {
    // Links are decorated on their way to people; the token is still the fragment's.
    for (const url of [
        `happy://cloud/join?utm_source=mail#${TOKEN}`,
        `happy://cloud/join?#${TOKEN}`,
        `https://happybases.com/join?fbclid=abc#${TOKEN}`,
        `https://happybases.com/join?ref=mail&utm_source=x#${TOKEN}`,
        // A token in the query is not read, whatever it says: the fragment's is.
        `https://happybases.com/join?token=${"z".repeat(43)}#${TOKEN}`,
    ])
        expect(happyCloudInviteLinkParse(url), url).toEqual({ kind: "invite", token: TOKEN });
    // Without a fragment there is no token, so the query's is not one.
    for (const url of [
        `happy://cloud/join?token=${TOKEN}`,
        `happy://cloud/join?${TOKEN}`,
        `https://happybases.com/join?token=${TOKEN}`,
        `https://happybases.com/join?token=${TOKEN}#`,
        `https://happybases.com/join?token=${TOKEN}#short`,
        "https://happybases.com/join?",
    ])
        expect(happyCloudInviteLinkParse(url), url).toEqual(INVALID);
});

it("calls a missing, misshapen or extra-long token invalid", () => {
    for (const url of [
        "happy://cloud/join",
        "happy://cloud/join#",
        `happy://cloud/join#${TOKEN.slice(1)}`,
        `happy://cloud/join#${TOKEN}x`,
        `happy://cloud/join#${TOKEN.slice(1)}+`,
        `happy://cloud/join#${TOKEN.slice(1)}/`,
        `happy://cloud/join#${TOKEN.slice(1)}%`,
        `happy://cloud/join#${TOKEN.slice(2)}é`,
        `happy://cloud/join#${TOKEN}#${TOKEN}`,
        `happy://cloud/join#${TOKEN}?x=1`,
        `happy://cloud/join#${TOKEN}\n`,
        `happy://cloud/join# ${TOKEN}`,
        `happy://cloud/join#${"a".repeat(4096)}`,
        `https://happybases.com/join#${"a".repeat(100_000)}`,
        // Over-long is invalid even with a well-formed token at its end.
        `https://happybases.com/join?x=${"a".repeat(4096)}#${TOKEN}`,
        "https://happybases.com/join",
    ])
        expect(happyCloudInviteLinkParse(url), JSON.stringify(url.slice(0, 80))).toEqual(INVALID);
    expect(happyExternalLinkParse("happy://cloud/join#short")).toEqual({
        kind: "cloudInvite",
        invite: INVALID,
    });
});

it("knows a token by its shape alone", () => {
    expect(happyCloudInviteTokenValid(TOKEN)).toBe(true);
    for (const token of [
        "",
        TOKEN.slice(1),
        `${TOKEN}a`,
        `${TOKEN.slice(1)}.`,
        `${TOKEN.slice(1)} `,
    ])
        expect(happyCloudInviteTokenValid(token), token).toBe(false);
});

it("takes an invite's token off an address that is written down", () => {
    for (const [url, kept] of [
        [`https://happybases.com/join#${TOKEN}`, "https://happybases.com/join"],
        [`https://happybases.com/join?utm_source=mail#${TOKEN}`, "https://happybases.com/join"],
        [`https://happybases.com/join?token=${TOKEN}`, "https://happybases.com/join"],
        [`HTTPS://HappyBases.com/join#${TOKEN}`, "HTTPS://HappyBases.com/join"],
        [`happy://cloud/join#${TOKEN}`, "happy://cloud/join"],
        ["https://happybases.com/join#short", "https://happybases.com/join"],
        ["https://happybases.com/join", "https://happybases.com/join"],
    ] as const) {
        expect(happyCloudInviteLinkRedact(url), url).toBe(kept);
        expect(happyCloudInviteLinkRedact(url)).not.toContain(TOKEN);
    }
    // Any other address is kept whole, fragment and all.
    for (const url of [
        `https://happybases.com/joins#${TOKEN}`,
        "https://example.com/docs?page=2#install",
        "about:blank",
    ])
        expect(happyCloudInviteLinkRedact(url)).toBe(url);
});

it("hands an invite on in the app's own form", () => {
    const link = happyCloudInviteLinkParse(`https://happybases.com/join?utm_source=mail#${TOKEN}`);
    expect(link).toEqual({ kind: "invite", token: TOKEN });
    expect(happyCloudInviteLinkFormat(link!)).toBe(`happy://cloud/join#${TOKEN}`);
    expect(happyCloudInviteLinkFormat(INVALID)).toBe("happy://cloud/join");
    // Read back, each is what it was.
    expect(happyCloudInviteLinkParse(happyCloudInviteLinkFormat(link!))).toEqual(link);
    expect(happyCloudInviteLinkParse(happyCloudInviteLinkFormat(INVALID))).toEqual(INVALID);
});
