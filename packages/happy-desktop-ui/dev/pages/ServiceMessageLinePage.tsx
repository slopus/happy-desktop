import { type CSSProperties } from "react";
import { ServiceMessageLine } from "../../src/ServiceMessageLine";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-395";

const column: CSSProperties = {
    display: "flex",
    flexDirection: "column",
    width: "640px",
};

export function ServiceMessageLinePage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Something the server says in a conversation rather than anyone writing it: one centered, italic, faded line with no bubble and no author column. A line about a person leads with their face and name; anything else reads as the server's sentence."
            title="Service message line"
        >
            <Specimen
                detail="36px row · 20px face, 6px gap · 13/20 italic secondary text, the name in primary"
                label="About a person"
                number="01"
                stage="surface"
            >
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                    <div style={column}>
                        <ServiceMessageLine
                            subject={{ userId: "u-noor", name: "Noor Haddad" }}
                            text="joined the server"
                            time="3:04 PM"
                        />
                        <ServiceMessageLine
                            subject={{ userId: "u-remy", name: "Remy Chen" }}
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
                        subject={{ userId: "u-sam", name: "Samantha Okafor-Lindqvist" }}
                        text="joined the server"
                    />
                    <ServiceMessageLine text="The server's owner moved every channel into the new workspace." />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
