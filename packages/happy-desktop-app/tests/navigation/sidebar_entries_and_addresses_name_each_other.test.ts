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

it("keeps the page of every quest and each quest's tab entries of their own", () => {
    const page = { kind: "quests", happyAgentId: "cloud" } as const;
    expect(happyAgentRoutePath(page)).toBe("/quests/cloud");
    expect(happyAgentRoutePathParse("/quests/cloud")).toEqual(page);
    // As history keeps it.
    expect(happyAgentRouteParse({ ...page })).toEqual(page);
    expect(happyAgentItemRoute("nav:quests", SERVER)).toEqual(page);
    expect(happyAgentRouteVisit(page, SERVER)).toBe("nav:quests");
    const tab = { kind: "quest", happyAgentId: "cloud", questId: "q1" } as const;
    expect(happyAgentRoutePathParse("/quests/cloud/q1")).toEqual(tab);
    expect(happyAgentRouteVisit(tab, SERVER)).toBe("quest:q1");
});
