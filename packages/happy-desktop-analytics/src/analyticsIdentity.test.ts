import { expect, it } from "vitest";
import catalogJson from "../catalog.json";
import { analyticsRuleOf, analyticsValueAllowed } from "./analyticsCatalog";
import { analyticsAccountProperties, analyticsHash, analyticsSha256 } from "./analyticsIdentity";

const catalog = catalogJson as unknown as {
    readonly identity: {
        readonly hash: {
            readonly test_vectors: readonly { readonly input: string; readonly output: string }[];
        };
    };
};

const SERVER = "k3x9q2m7p0a4b8c1d5e6f7g2";
const USER = "m4p8q2r6s0t3v7w1x5y9z2a4";
const AGENT = "h7j3k9m2n5p8q1r4s6t0v3w5";

it("hashes the catalog's test vectors exactly", () => {
    const vectors = catalog.identity.hash.test_vectors;
    expect(vectors.length).toBeGreaterThan(0);
    for (const { input, output } of vectors) expect(analyticsHash(input), input).toBe(output);
});

it("computes SHA-256 across block boundaries", () => {
    expect(analyticsSha256("a".repeat(55))).toBe(
        "9f4390f8d30c2dd92ec9f095b65e2b9ae9b0a925a5258e241c9f1e910f734318",
    );
    expect(analyticsSha256("a".repeat(56))).toBe(
        "b35439a4ac6f0948b6d6f9e3c6af0f5f590ce20f1bde7090ef7970686ec6738a",
    );
    expect(analyticsSha256("a".repeat(64))).toBe(
        "ffe054fe7ae0cb6dc65c3af9b61d5209f439851db43d0ba5997337df154668eb",
    );
});

it("attributes a Happy Cloud event to the server and the reader on it", () => {
    expect(
        analyticsAccountProperties({
            kind: "happy_cloud",
            serverId: SERVER,
            userId: USER,
            owner: true,
        }),
    ).toEqual({
        happy_identity: "d57d4ddd717264c9f15936f7363c2967",
        account_kind: "happy_cloud",
        connection_hash: "b80a0513e78e12adeb67c08224c895fd",
        member_role: "owner",
    });
    // No profile saved yet: the install's own ID, the server still known.
    expect(
        analyticsAccountProperties({
            kind: "happy_cloud",
            serverId: SERVER,
            userId: undefined,
            owner: false,
        }),
    ).toEqual({
        happy_identity: null,
        account_kind: "happy_cloud",
        connection_hash: "b80a0513e78e12adeb67c08224c895fd",
        member_role: "member",
    });
    expect(
        analyticsAccountProperties({
            kind: "happy_cloud",
            serverId: undefined,
            userId: USER,
            owner: undefined,
        }),
    ).toEqual({
        happy_identity: null,
        account_kind: "happy_cloud",
        connection_hash: null,
        member_role: null,
    });
});

it("attributes an event on a computer to its agent, and one elsewhere to nobody", () => {
    expect(analyticsAccountProperties({ kind: "my_computer", agentId: AGENT })).toEqual({
        happy_identity: "5557bc1b55d86ecf107cc178cc656c3d",
        account_kind: "my_computer",
        connection_hash: "ae1a514e954a010911c973b46fc98173",
        member_role: null,
    });
    // An older Happy Agent reports no instance.
    expect(analyticsAccountProperties({ kind: "my_computer", agentId: undefined })).toEqual({
        happy_identity: null,
        account_kind: "my_computer",
        connection_hash: null,
        member_role: null,
    });
    for (const kind of ["team_server", "none"] as const)
        expect(analyticsAccountProperties({ kind })).toEqual({
            happy_identity: null,
            account_kind: kind,
            connection_hash: null,
            member_role: null,
        });
});

it("treats an id that does not match its pattern as unknown", () => {
    for (const agentId of ["", "H7J3K9M2N5P8Q1R4S6T0V3W5", "7j3k9m2n5p8q1r4s6t0v3w5x", `${AGENT}x`])
        expect(analyticsAccountProperties({ kind: "my_computer", agentId }).connection_hash).toBe(
            null,
        );
    expect(
        analyticsAccountProperties({
            kind: "happy_cloud",
            serverId: SERVER,
            userId: "user_01HZX",
            owner: undefined,
        }).happy_identity,
    ).toBe(null);
});

it("lets only the catalog's shapes through as identity values", () => {
    const identity = analyticsRuleOf("app_opened", "happy_identity")!;
    const hash = analyticsRuleOf("app_opened", "connection_hash")!;
    expect(
        [
            "d57d4ddd717264c9f15936f7363c2967",
            "0123456789abcdef",
            "00000000-0000-4000-8000-000000000000",
            "D57D4DDD717264C9F15936F7363C2967",
            SERVER,
            null,
        ].map((value) => analyticsValueAllowed(identity, value)),
    ).toEqual([true, true, true, false, false, false]);
    expect(
        ["d57d4ddd717264c9f15936f7363c2967", "0123456789abcdef", null].map((value) =>
            analyticsValueAllowed(hash, value),
        ),
    ).toEqual([true, false, true]);
});
