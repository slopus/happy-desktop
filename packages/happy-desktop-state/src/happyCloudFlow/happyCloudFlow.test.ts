import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import {
    happyCloudFlowForm,
    happyCloudFlowStart,
    happyCloudFlowStep,
    type HappyCloudFlow,
    type HappyCloudFlowEffect,
    type HappyCloudFlowEvent,
    type HappyCloudFlowHome,
    type HappyCloudFlowResult,
    type HappyCloudFlowScreen,
} from "./happyCloudFlow.js";

/*
 * `happyCloudFlowStep` replayed against every trace the Lean model wrote: the
 * 30 named scenarios and the 200 random traces of `cloud_flow.json`. After
 * every event the effects and the whole flow must be the model's, exactly.
 *
 * `cloud_flow.json` is a byte-for-byte copy of
 * `packages/happy-cloud-flow/vectors/cloud_flow.json` in the `happy`
 * repository, taken at commit b04869827171dd4b5bf30a22f6d614abd6485e96
 * (2026-12-09). It MUST be copied again, and `VECTORS_SHA256` below updated,
 * whenever the model changes; it is never edited here, and the formatter
 * leaves it alone (`.oxfmtrc.json`). A client that disagrees with the vectors
 * is wrong: fix `happyCloudFlow.ts`, never the vectors or this test.
 *
 * Servers, names and passes are numbers in the vectors and strings here:
 * server 17 is "s17", name 7 is "n7", pass 40 is "p40".
 */

const VECTORS_SHA256 = "a7d4e39e945fe5e65f53876207f08a10196c73c0096193a88ed5212760079b28";

type Json = null | boolean | number | string | readonly Json[] | { readonly [key: string]: Json };
type JsonObject = { readonly [key: string]: Json };

interface VectorStep {
    readonly event: JsonObject;
    readonly effects: readonly JsonObject[];
    readonly flow: JsonObject;
}

interface Vectors {
    readonly scenarios: readonly {
        readonly name: string;
        readonly what: string;
        readonly steps: readonly VectorStep[];
    }[];
    readonly random: readonly (readonly VectorStep[])[];
}

const bytes = readFileSync(new URL("./cloud_flow.json", import.meta.url));
const vectors = JSON.parse(bytes.toString("utf8")) as Vectors;

const server = (value: Json | undefined): string => `s${String(value)}`;
const name = (value: Json | undefined): string => `n${String(value)}`;
const pass = (value: Json | undefined): string => `p${String(value)}`;
const numberOf = (value: string, prefix: string): number => {
    if (!value.startsWith(prefix)) throw new Error(`${value} is not a ${prefix}`);
    return Number(value.slice(prefix.length));
};

function homeRead(value: Json | undefined): HappyCloudFlowHome {
    const home = value as { readonly waitlist: boolean; readonly servers: readonly number[] };
    return { waitlist: home.waitlist, servers: home.servers.map(server) };
}

function resultRead(value: JsonObject): HappyCloudFlowResult {
    switch (value.type) {
        case "home":
            return { type: "home", home: homeRead(value.home) };
        case "created":
            return { type: "created", server: server(value.server) };
        case "rejected":
            return { type: "rejected", problem: value.problem as "taken" | "refused" | "failed" };
        case "admitted":
            return {
                type: "admitted",
                access: value.access as "active" | "waitlisted" | "banned",
                pass: pass(value.pass),
            };
        case "ready":
        case "failed":
        case "expired":
            return { type: value.type };
        default:
            throw new Error(`Unknown result ${JSON.stringify(value)}`);
    }
}

function eventRead(value: JsonObject): HappyCloudFlowEvent {
    switch (value.type) {
        case "opened":
            return { type: "opened", account: value.account as boolean };
        case "openedKept":
            return { type: "openedKept", server: server(value.server) };
        case "serverTapped":
            return { type: "serverTapped", server: server(value.server) };
        case "submitted":
            return { type: "submitted", name: name(value.name) };
        case "answer":
            return {
                type: "answer",
                ticket: value.ticket as number,
                result: resultRead(value.result as JsonObject),
            };
        case "dismissed":
        case "signedIn":
        case "back":
        case "retry":
        case "createTapped":
        case "anotherAccount":
        case "sessionEnded":
        case "tick":
            return { type: value.type };
        default:
            throw new Error(`Unknown event ${JSON.stringify(value)}`);
    }
}

/* The model's own JSON, as `Vectors.lean` writes it: every field, nothing left out. */

function homeWrite(home: HappyCloudFlowHome): Json {
    // The account is the client's, carried with the list; the model has none.
    expect(home.account).toBeUndefined();
    return { waitlist: home.waitlist, servers: home.servers.map((s) => numberOf(s, "s")) };
}

const homeOptionWrite = (home: HappyCloudFlowHome | undefined): Json =>
    home === undefined ? null : homeWrite(home);

function screenWrite(screen: HappyCloudFlowScreen): Json {
    const form = happyCloudFlowForm(screen) ?? null;
    switch (screen.kind) {
        case "closed":
        case "signedOut":
        case "loadFailed":
            return { screen: screen.kind };
        case "loading":
            return { screen: "loading", ticket: screen.ticket };
        case "list":
            return { screen: "list", home: homeWrite(screen.home), reload: screen.reload ?? null };
        case "naming":
            return {
                screen: "naming",
                home: homeWrite(screen.home),
                form,
                problem: screen.problem ?? null,
            };
        case "creating":
            return {
                screen: "creating",
                home: homeWrite(screen.home),
                form,
                name: numberOf(screen.name, "n"),
                ticket: screen.ticket,
            };
        case "connecting":
        case "entering":
        case "keeping":
            return {
                screen: screen.kind,
                home: homeOptionWrite(screen.home),
                server: numberOf(screen.server, "s"),
                ticket: screen.ticket,
            };
        case "failed":
        case "banned":
            return {
                screen: screen.kind,
                home: homeOptionWrite(screen.home),
                server: numberOf(screen.server, "s"),
            };
        case "reserved":
            return {
                screen: "reserved",
                home: homeOptionWrite(screen.home),
                server: numberOf(screen.server, "s"),
                asking: screen.asking ?? null,
            };
        case "entered":
            return { screen: "entered", server: numberOf(screen.server, "s") };
    }
}

const flowWrite = (flow: HappyCloudFlow): Json => ({
    screen: screenWrite(flow.screen),
    next: flow.next,
});

function effectWrite(effect: HappyCloudFlowEffect): Json {
    switch (effect.type) {
        case "load":
            return { type: "load", ticket: effect.ticket };
        case "create":
            return { type: "create", name: numberOf(effect.name, "n"), ticket: effect.ticket };
        case "ask":
            return { type: "ask", server: numberOf(effect.server, "s"), ticket: effect.ticket };
        case "enter":
            return {
                type: "enter",
                server: numberOf(effect.server, "s"),
                pass: numberOf(effect.pass, "p"),
                ticket: effect.ticket,
            };
        case "keep":
            return {
                type: "keep",
                server: numberOf(effect.server, "s"),
                pass: numberOf(effect.pass, "p"),
                ticket: effect.ticket,
            };
        case "open":
            return { type: "open", server: numberOf(effect.server, "s") };
        case "signOut":
        case "close":
            return { type: effect.type };
    }
}

/** Replays one trace from the start; every step's effects and flow are the model's. */
function replay(steps: readonly VectorStep[], label: string): void {
    let flow = happyCloudFlowStart;
    steps.forEach((expected, index) => {
        const [next, effects] = happyCloudFlowStep(flow, eventRead(expected.event));
        const at = `${label}, step ${String(index)}: ${JSON.stringify(expected.event)}`;
        expect(effects.map(effectWrite), `effects of ${at}`).toEqual(expected.effects);
        expect(flowWrite(next), `flow after ${at}`).toEqual(expected.flow);
        flow = next;
    });
}

it("replays the vectors the model wrote, unchanged since they were copied", async () => {
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new Uint8Array(bytes)));
    expect(Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("")).toBe(
        VECTORS_SHA256,
    );
    expect(vectors.scenarios).toHaveLength(30);
    expect(vectors.random).toHaveLength(200);
    for (const trace of vectors.random) expect(trace).toHaveLength(50);
});

for (const scenario of vectors.scenarios)
    it(`scenario ${scenario.name}: ${scenario.what}`, () => {
        expect(scenario.steps.length).toBeGreaterThan(0);
        replay(scenario.steps, scenario.name);
    });

it("replays all 200 random traces of taps and answers in any order", () => {
    vectors.random.forEach((trace, index) => replay(trace, `random ${String(index)}`));
});

it("carries the account with the list wherever the list goes, and never reads it", () => {
    const account = { email: "steve@example.com", name: "Steve" };
    const home: HappyCloudFlowHome = { waitlist: true, servers: [], account };
    let flow = happyCloudFlowStart;
    const send = (event: HappyCloudFlowEvent): readonly HappyCloudFlowEffect[] => {
        const [next, effects] = happyCloudFlowStep(flow, event);
        flow = next;
        return effects;
    };
    send({ type: "opened", account: true });
    send({ type: "answer", ticket: 0, result: { type: "home", home } });
    expect(flow.screen).toEqual({ kind: "naming", home, problem: undefined });
    send({ type: "submitted", name: "acme" });
    send({ type: "answer", ticket: 1, result: { type: "created", server: "acme" } });
    // The server just made is in the list at once, under the same account.
    expect(flow.screen).toMatchObject({
        kind: "connecting",
        home: { waitlist: true, servers: ["acme"], account },
    });
    send({
        type: "answer",
        ticket: 2,
        result: { type: "admitted", access: "waitlisted", pass: "cloud-acme" },
    });
    // Saved: You're on the waitlist, under the same account.
    send({ type: "answer", ticket: 3, result: { type: "ready" } });
    expect(flow.screen).toMatchObject({ kind: "reserved", home: { account } });
    expect(send({ type: "back" })).toEqual([{ type: "load", ticket: 4 }]);
    expect(flow.screen).toEqual({
        kind: "list",
        home: { waitlist: true, servers: ["acme"], account },
        reload: 4,
    });
});
