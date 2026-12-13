import { HappyAgentSpacesPage } from "../../src/pages/spaces/HappyAgentSpacesPage";
import { ComponentPage, Specimen } from "../kit";
import { spaceCatalog, spaceTime, team } from "./spaceFixtures";

export const componentNumber = "P-067";
const noop = () => undefined;
const actions = {
    onLibraryOpen: noop,
    onQueryChange: noop,
    onFilterChange: noop,
    onLoadMore: noop,
    onCreate: noop,
    onOpen: noop,
    onManage: noop,
    onMembershipChange: noop,
    onErrorDismiss: noop,
};

export function HappyAgentSpacesBlueprintPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            title="Spaces"
            summary="The shared apps in a server, including private drafts, joined Spaces and apps to discover."
        >
            {[
                { label: "All Spaces", catalog: spaceCatalog, online: true, width: 960 },
                {
                    label: "Search, empty",
                    catalog: { ...spaceCatalog, query: "budget", spaces: [] },
                    online: true,
                    width: 460,
                },
                {
                    label: "Reading",
                    catalog: { ...spaceCatalog, loading: true, spaces: [] },
                    online: true,
                    width: 460,
                },
                { label: "Offline", catalog: spaceCatalog, online: false, width: 540 },
            ].map(({ label, catalog, online, width }, index) => (
                <Specimen
                    key={label}
                    label={label}
                    number={String(index + 1).padStart(2, "0")}
                    detail={`${width} × 512 px · 60 px rows`}
                    stage="surface"
                >
                    <div style={{ display: "flex", width, height: 512 }}>
                        <HappyAgentSpacesPage
                            {...actions}
                            catalog={catalog}
                            team={team}
                            online={online}
                            time={spaceTime}
                        />
                    </div>
                </Specimen>
            ))}
        </ComponentPage>
    );
}
