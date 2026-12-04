import { expect, it } from "vitest";
import catalogJson from "../catalog.json";
import { analyticsRuleOf, analyticsValueAllowed } from "./analyticsCatalog";
import {
    analyticsAccountProperties,
    analyticsHash,
    analyticsSha256,
    type AnalyticsAccount,
} from "./analyticsIdentity";

interface FixtureCase {
    readonly name: string;
    readonly input: {
        readonly account_kind: string;
        readonly install_id: string;
        readonly server_id?: string | null;
        readonly user_id?: string | null;
        readonly agent_id?: string | null;
        readonly anon_id?: string | null;
        readonly is_owner?: boolean | null;
    };
    readonly output: {
        readonly account_kind: string;
        readonly happy_identity: string;
        readonly connection_hash: string | null;
        readonly member_role: string | null;
    };
}

const catalog = catalogJson as unknown as {
    readonly identity: {
        readonly hash: {
            readonly test_vectors: readonly { readonly input: string; readonly output: string }[];
        };
        readonly attribution_fixture: { readonly cases: readonly FixtureCase[] };
    };
};

/** The account a fixture input describes, as this client holds one; the relay is the phones'. */
function accountOf(input: FixtureCase["input"]): AnalyticsAccount | undefined {
    switch (input.account_kind) {
        case "happy_cloud":
            return {
                kind: "happy_cloud",
                serverId: input.server_id ?? undefined,
                userId: input.user_id ?? undefined,
                owner: input.is_owner ?? undefined,
            };
        case "my_computer":
            return { kind: "my_computer", agentId: input.agent_id ?? undefined };
        case "team_server":
        case "none":
            return { kind: input.account_kind };
        default:
            return undefined;
    }
}

it("gives every case of the catalog's attribution fixture its four identity values", () => {
    const cases = catalog.identity.attribution_fixture.cases;
    expect(cases.length).toBeGreaterThan(0);
    const run = cases.filter((entry) => entry.input.account_kind !== "happy_relay");
    // The desktop has no relay account; every other case is its own.
    expect(cases.length - run.length).toBe(
        cases.filter((entry) => entry.output.account_kind === "happy_relay").length,
    );
    for (const { name, input, output } of run) {
        const account = accountOf(input);
        expect(account, name).toBeDefined();
        const properties = analyticsAccountProperties(account!);
        // A null identity is the install ID, filled in as the event leaves.
        expect(
            { ...properties, happy_identity: properties.happy_identity ?? input.install_id },
            name,
        ).toEqual(output);
    }
});

const SERVER = "k3x9q2m7p0a4b8c1d5e6f7g2";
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
