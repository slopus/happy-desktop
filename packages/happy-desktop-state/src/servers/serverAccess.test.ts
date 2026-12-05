import { HappyAgentApiError } from "@slopus/happy-agent-client";
import { describe, expect, it } from "vitest";
import {
    serverAccessAnswer,
    serverAccessOf,
    serverAccessRefusal,
    serverAccessRefusalOf,
} from "./serverAccess.js";

const JSON_TYPE = "application/json; charset=utf-8";

describe("serverAccessAnswer", () => {
    it("reads each access the server names", () => {
        expect(serverAccessAnswer(200, JSON_TYPE, '{"access":"active"}')).toBe("active");
        expect(serverAccessAnswer(200, JSON_TYPE, '{"access":"waitlisted"}')).toBe("waitlisted");
        expect(serverAccessAnswer(200, JSON_TYPE, '{"access":"banned"}')).toBe("banned");
    });

    it("waits on an access it does not know, or a body it cannot read", () => {
        expect(serverAccessAnswer(200, JSON_TYPE, '{"access":"paused"}')).toBe("waitlisted");
        expect(serverAccessAnswer(200, JSON_TYPE, "{}")).toBe("waitlisted");
        expect(serverAccessAnswer(200, JSON_TYPE, "not json")).toBe("waitlisted");
    });

    it("lets everyone into a server older than the route", () => {
        expect(serverAccessAnswer(404, "text/plain", "Not Found")).toBe("active");
    });

    it("says a person who is not a member is forbidden", () => {
        expect(serverAccessAnswer(403, JSON_TYPE, '{"code":"forbidden"}')).toBe("forbidden");
    });

    it("reads the state refusals as the route's own answer", () => {
        expect(serverAccessAnswer(403, JSON_TYPE, '{"code":"server_waitlisted"}')).toBe(
            "waitlisted",
        );
        expect(serverAccessAnswer(403, JSON_TYPE, '{"code":"server_banned"}')).toBe("banned");
    });

    it("leaves anything else undecided", () => {
        expect(serverAccessAnswer(401, JSON_TYPE, '{"code":"invalid_token"}')).toBeUndefined();
        expect(serverAccessAnswer(403, "text/html", "<h1>Forbidden</h1>")).toBeUndefined();
        expect(serverAccessAnswer(500, JSON_TYPE, '{"code":"internal"}')).toBeUndefined();
        expect(serverAccessAnswer(502, null, "")).toBeUndefined();
    });
});

describe("serverAccessRefusal", () => {
    it("is a JSON 403 whose code names the server's state", () => {
        expect(serverAccessRefusal(403, JSON_TYPE, '{"code":"server_waitlisted"}')).toBe(
            "waitlisted",
        );
        expect(
            serverAccessRefusal(403, "Application/JSON", '{"code":"server_banned","error":"x"}'),
        ).toBe("banned");
    });

    it("is nothing for another code, another status, or an edge's page", () => {
        expect(serverAccessRefusal(403, JSON_TYPE, '{"code":"forbidden"}')).toBeUndefined();
        expect(serverAccessRefusal(401, JSON_TYPE, '{"code":"server_banned"}')).toBeUndefined();
        expect(
            serverAccessRefusal(403, "text/html", '{"code":"server_waitlisted"}'),
        ).toBeUndefined();
        expect(serverAccessRefusal(403, null, "")).toBeUndefined();
    });
});

describe("serverAccessRefusalOf", () => {
    it("finds the refusal on a client error, through its causes", () => {
        const waitlisted = new HappyAgentApiError(403, "Waitlisted", "server_waitlisted", null);
        expect(serverAccessRefusalOf(waitlisted)).toBe("waitlisted");
        expect(serverAccessRefusalOf(new Error("Catalog failed", { cause: waitlisted }))).toBe(
            "waitlisted",
        );
        expect(
            serverAccessRefusalOf(new HappyAgentApiError(403, "Banned", "server_banned", null)),
        ).toBe("banned");
    });

    it("is nothing for any other failure", () => {
        expect(
            serverAccessRefusalOf(new HappyAgentApiError(403, "No", "forbidden", null)),
        ).toBeUndefined();
        expect(
            serverAccessRefusalOf(new HappyAgentApiError(409, "x", "server_banned", null)),
        ).toBeUndefined();
        expect(serverAccessRefusalOf(new Error("offline"))).toBeUndefined();
        expect(serverAccessRefusalOf("server_banned")).toBeUndefined();
    });
});

describe("serverAccessOf", () => {
    it("knows active and banned, and waits on the rest", () => {
        expect(serverAccessOf("active")).toBe("active");
        expect(serverAccessOf("banned")).toBe("banned");
        expect(serverAccessOf("waitlisted")).toBe("waitlisted");
        expect(serverAccessOf(undefined)).toBe("waitlisted");
    });
});
