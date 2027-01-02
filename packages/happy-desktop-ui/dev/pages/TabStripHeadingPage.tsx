import { TabStripHeading } from "../../src/TabStripHeading";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-431";

const FACE = { initials: "", icon: "project", tint: "indigo" } as const;

const at = (width: number, name: string, placeholder = false) => (
    <div style={{ display: "flex", height: 40, width }}>
        <TabStripHeading face={FACE} name={name} placeholder={placeholder} scope={name} />
    </div>
);

export function TabStripHeadingPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="What every tab of a strip is part of, said once in front of them: a picture and a name, and no tab. Its name gives way before any tab does, down to the picture."
            title="TabStripHeading"
        >
            <Specimen
                detail="20px picture, 6px, name at 13/600"
                label="Named"
                number="01"
                stage="surface"
            >
                {at(320, "Checkout redesign")}
            </Specimen>
            <Specimen
                detail="Its name has not been given yet"
                label="Placeholder"
                number="02"
                stage="surface"
            >
                {at(320, "New project", true)}
            </Specimen>
            <Specimen
                detail="120px: the name ends in an ellipsis"
                label="Short of room"
                number="03"
                stage="surface"
            >
                {at(120, "Checkout redesign")}
            </Specimen>
            <Specimen detail="42px: the picture alone" label="No room" number="04" stage="surface">
                {at(42, "Checkout redesign")}
            </Specimen>
        </ComponentPage>
    );
}
