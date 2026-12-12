import { useState, type CSSProperties } from "react";
import { Avatar } from "../../src/Avatar";
import { FeedActorFaces } from "../../src/pages/feed/feedPresentation";
import { HandbookFaces } from "../../src/pages/handbook/handbookPresentation";
import { SurfaceMemberStack } from "../../src/pages/surfaces/surfacePresentation";
import { PersonOpenButton, PersonOpenContext } from "../../src/PersonOpen";
import { ViewerStack } from "../../src/ViewerStack";
import { ComponentPage, Specimen } from "../kit";
import { VIEWERS_MIXED, VIEWERS_NOW, VIEWERS_ZONE } from "./viewerStackFixtures";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-396";

const row: CSSProperties = { display: "flex", alignItems: "center", gap: "16px" };
const column: CSSProperties = { display: "flex", flexDirection: "column", gap: "16px" };

/** Who the last click opened, said under the specimens that open people. */
function Opened(props: { userId: string | undefined }) {
    return (
        <span style={{ color: "var(--text-secondary)", fontSize: 13 }}>
            {props.userId === undefined ? "Click a face or a name." : `Opened ${props.userId}`}
        </span>
    );
}

export function PersonOpenButtonPage() {
    const [opened, setOpened] = useState<string>();
    return (
        <ComponentPage
            number={componentNumber}
            summary="A person's face or name as the button that opens their profile, wherever it is drawn. The app provides where people open through PersonOpenContext: the profile page, or the side pane of a surface that has one. Without it, and for an agent, a face is only a face."
            title="Person open button"
        >
            <PersonOpenContext value={setOpened}>
                <Specimen
                    detail="The box of what it wraps · a face dims a little under the pointer, a name underlines · 2px focus ring"
                    label="A face and a name"
                    number="01"
                    stage="surface"
                >
                    <div style={column}>
                        <div style={row}>
                            <PersonOpenButton name="Noor Haddad" userId="u-noor">
                                <Avatar initials="NH" placeholderSeed="u-noor" size="sm" />
                            </PersonOpenButton>
                            <span>
                                Created by{" "}
                                <PersonOpenButton name="Noor Haddad" userId="u-noor" variant="text">
                                    Noor Haddad
                                </PersonOpenButton>
                            </span>
                        </div>
                        <Opened userId={opened} />
                    </div>
                </Specimen>
                <Specimen
                    detail="The feed's actors, a Surface's members, and the handbook's people: each person's face opens them; an agent's does not"
                    label="Faces in a stack"
                    number="02"
                    stage="surface"
                >
                    <div style={column}>
                        <div style={row}>
                            <FeedActorFaces
                                actors={[
                                    {
                                        key: "user:u-noor",
                                        userId: "u-noor",
                                        name: "Noor Haddad",
                                        face: { initials: "NH", placeholderSeed: "u-noor" },
                                    },
                                    {
                                        key: "agent:a-1",
                                        name: "Release bot",
                                        face: { initials: "RB", type: "agent" },
                                    },
                                    {
                                        key: "user:u-remy",
                                        userId: "u-remy",
                                        name: "Remy Chen",
                                        face: { initials: "RC", placeholderSeed: "u-remy" },
                                    },
                                ]}
                                count={3}
                            />
                            <SurfaceMemberStack
                                members={[
                                    { key: "u-ada", userId: "u-ada", name: "Ada Park" },
                                    { key: "u-sam", userId: "u-sam", name: "Sam Okafor" },
                                ]}
                            />
                            <HandbookFaces
                                people={[
                                    { id: "u-jamie", userId: "u-jamie", name: "Jamie Flores" },
                                    { id: "a-joy", kind: "agent", name: "Joy" },
                                ]}
                            />
                        </div>
                        <Opened userId={opened} />
                    </div>
                </Specimen>
                <Specimen
                    detail="Each person in the list of who looked opens them; the row keeps its 28px"
                    label="Who is here"
                    number="03"
                    stage="surface"
                >
                    <div style={{ ...column, alignItems: "flex-end", minHeight: 200, width: 480 }}>
                        <ViewerStack
                            listOpen
                            now={VIEWERS_NOW}
                            viewers={VIEWERS_MIXED}
                            zone={VIEWERS_ZONE}
                        />
                    </div>
                </Specimen>
            </PersonOpenContext>
            <Specimen
                detail="Nowhere to open people, as in a component's own blueprint: the face is only a face"
                label="Without PersonOpenContext"
                number="04"
                stage="surface"
            >
                <PersonOpenButton name="Noor Haddad" userId="u-noor">
                    <Avatar initials="NH" placeholderSeed="u-noor" size="sm" />
                </PersonOpenButton>
            </Specimen>
        </ComponentPage>
    );
}
