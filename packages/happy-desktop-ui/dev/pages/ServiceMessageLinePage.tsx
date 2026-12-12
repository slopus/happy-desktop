import { type CSSProperties } from "react";
import { ServiceMessageLine } from "../../src/ServiceMessageLine";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-395";

/** Someone a line is about, as a mention of them reads. */
function person(id: string, name: string) {
    return {
        href: `happy://users/${id}`,
        person: { type: "person", label: `@${name}`, name, self: false },
    } as const;
}

const column: CSSProperties = {
    display: "flex",
    flexDirection: "column",
    width: "640px",
};

export function ServiceMessageLinePage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Something the server says in a conversation rather than anyone writing it: one centered, italic, faded line with no bubble and no author column. A line about a person leads with their name, which opens their card as a mention does; anything else reads as the server's sentence."
            title="Service message line"
        >
            <Specimen
                detail="36px row · 13/20 italic secondary text · the name in primary, hover or focus opens their card"
                label="About a person"
                number="01"
                stage="surface"
            >
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                    <div style={column}>
                        <ServiceMessageLine
                            subject={person("u-noor", "Noor Haddad")}
                            text="joined the server"
                            time="3:04 PM"
                        />
                        <ServiceMessageLine
                            subject={person("u-remy", "Remy Chen")}
                            text="left the server"
                            time="3:12 PM"
                        />
                    </div>
                    <DimensionRule label="640 px wide · 36 px each" />
                </div>
            </Specimen>
            <Specimen
                detail="A generic line, or a type this client does not know: the server's text alone"
                label="The server's text"
                number="02"
                stage="surface"
            >
                <div style={column}>
                    <ServiceMessageLine text="The server is now called Happy Design." />
                    <ServiceMessageLine text="Remy Chen pinned a message." />
                </div>
            </Specimen>
            <Specimen
                detail="Too long for the row: one line ending in an ellipsis, the row keeps its 36px"
                label="Narrow"
                number="03"
                stage="surface"
            >
                <div style={{ ...column, width: "320px" }}>
                    <ServiceMessageLine
                        subject={person("u-sam", "Samantha Okafor-Lindqvist")}
                        text="joined the server"
                    />
                    <ServiceMessageLine text="The server's owner moved every channel into the new workspace." />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
