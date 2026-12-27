import { expect, it } from "vitest";
import {
    happyAgentItemRoute,
    happyAgentRouteItem,
    happyAgentRouteVisit,
} from "../../sources/navigation/happyAgentLayoutRoute";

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
