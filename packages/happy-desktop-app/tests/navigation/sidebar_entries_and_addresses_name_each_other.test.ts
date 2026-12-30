import { happyAgentSidebarItemKeyRead } from "happy-desktop-state";
import { expect, it } from "vitest";
import {
    happyAgentItemRoute,
    happyAgentRouteItem,
    happyAgentRouteVisit,
} from "../../sources/navigation/happyAgentLayoutRoute";

import {
    happyAgentRouteParse,
    happyAgentRoutePath,
    happyAgentRoutePathParse,
} from "../../sources/navigation/happyAgentRoute";

const SERVER = { id: "cloud", bots: [], tasks: [] };

it("opens a vault's sidebar entry on its tab, which stands as that entry wherever it is in it", () => {
    const tab = { kind: "vault", happyAgentId: "cloud", vaultId: "vlt_studio" } as const;
    expect(happyAgentItemRoute("vault:vlt_studio", SERVER)).toEqual(tab);
    for (const route of [tab, { ...tab, itemId: "itm_plan" }]) {
        expect(happyAgentRouteItem(route, SERVER)).toBe("vault:vlt_studio");
        expect(happyAgentRouteVisit(route, SERVER)).toBe("vault:vlt_studio");
    }
});

it("keeps the list of vaults an entry of its own", () => {
    const files = { kind: "files", happyAgentId: "cloud" } as const;
    expect(happyAgentRouteItem(files, SERVER)).toBe("nav:files");
    expect(happyAgentItemRoute("nav:files", SERVER)).toEqual(files);
});

it("keeps the page of every quest an entry of its own", () => {
    const page = { kind: "quests", happyAgentId: "cloud" } as const;
    expect(happyAgentRoutePath(page)).toBe("/quests/cloud");
    expect(happyAgentRoutePathParse("/quests/cloud")).toEqual(page);
    // As history keeps it.
    expect(happyAgentRouteParse({ ...page })).toEqual(page);
    expect(happyAgentItemRoute("nav:quests", SERVER)).toEqual(page);
    expect(happyAgentRouteVisit(page, SERVER)).toBe("nav:quests");
});

it("drops an address or a tab of a quest saved before a quest was a task", () => {
    expect(happyAgentRoutePathParse("/quests/cloud/q1")).toBeUndefined();
    expect(
        happyAgentRouteParse({ kind: "quest", happyAgentId: "cloud", questId: "q1" }),
    ).toBeUndefined();
    expect(happyAgentSidebarItemKeyRead("quest:q1")).toBeUndefined();
});
