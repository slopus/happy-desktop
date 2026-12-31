import { describe, expect, it } from "vitest";
import { parseProjectCloneAddress } from "./happyAgentProjectClone.js";

describe("parseProjectCloneAddress", () => {
    it("parses GitHub owner/repository shorthand", () => {
        expect(parseProjectCloneAddress("github", "microsoft/vscode")).toEqual({
            name: "vscode",
            source: { kind: "github", repository: "microsoft/vscode" },
        });
    });

    it("parses nested GitLab group paths", () => {
        expect(parseProjectCloneAddress("gitlab", "group/subgroup/project")).toEqual({
            name: "project",
            source: {
                kind: "git",
                url: "https://gitlab.com/group/subgroup/project.git",
            },
        });
    });

    it.each([
        ["git@github.com:microsoft/vscode.git", "vscode"],
        ["ssh://git@gitlab.com/group/subgroup/project.git", "project"],
        ["https://git.example.test/team/example.git", "example"],
    ])("preserves the selected repository address %s", (address, name) => {
        expect(parseProjectCloneAddress("custom", address)).toEqual({
            name,
            source: { kind: "git", url: address },
        });
    });

    it("preserves GitHub SSH addresses instead of converting them to HTTPS", () => {
        expect(parseProjectCloneAddress("github", "git@github.com:microsoft/vscode.git")).toEqual({
            name: "vscode",
            source: { kind: "git", url: "git@github.com:microsoft/vscode.git" },
        });
    });

    it.each([
        ["github", "https://gitlab.com/group/project.git"],
        ["github", "https://github.com/group/project.git?ref=main"],
        ["custom", "ssh://git:secret@git.example.test/team/private.git"],
        ["custom", "git@git.example.test:team\\private.git"],
        ["custom", "file:///tmp/project"],
        ["custom", "ext::sh"],
    ] as const)("rejects invalid %s address %s", (provider, address) => {
        expect(parseProjectCloneAddress(provider, address)).toBeUndefined();
    });
});
