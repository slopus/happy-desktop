import { describe, expect, it } from "vitest";
import { happyAgentEndpointServerSame } from "./happyAgentEndpointServer.js";

const STORED = "https://llm.example.com/v1";

/* Two addresses are on one server when their scheme, host and port agree. */
describe("the server an address names", () => {
    it.each([
        ["the same address", STORED],
        ["another path", "https://llm.example.com/openai/v2"],
        ["the host in capitals", "https://LLM.Example.com/v1"],
        ["the scheme's own port", "https://llm.example.com:443/v1"],
        ["a dot after the host", "https://llm.example.com./v1"],
        ["spaces around it", ` ${STORED} `],
    ])("stays the same with %s", (_name, address) => {
        expect(happyAgentEndpointServerSame(STORED, address)).toBe(true);
        expect(happyAgentEndpointServerSame(address, STORED)).toBe(true);
    });

    it.each([
        ["another host", "https://other.example.com/v1"],
        ["another port", "https://llm.example.com:8443/v1"],
        ["another scheme", "http://llm.example.com/v1"],
        ["no address, the vendor's own", ""],
        ["an address not typed whole", "https://"],
    ])("changes with %s", (_name, address) => {
        expect(happyAgentEndpointServerSame(STORED, address)).toBe(false);
        expect(happyAgentEndpointServerSame(address, STORED)).toBe(false);
    });

    it("is the vendor's own while both are empty", () => {
        expect(happyAgentEndpointServerSame("", " ")).toBe(true);
    });
});
