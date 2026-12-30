import { Button } from "../../src/Button";
import { Menu } from "../../src/Menu";
import { PopoverButton } from "../../src/PopoverButton";
import { QuestFindList } from "../../src/pages/quests/QuestFindList";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-426";

const PEOPLE = [
    { id: "ana", label: "Ana Ribeiro" },
    { id: "leo", label: "Leo Park" },
    { id: "steve", label: "Steve Korshakov" },
];

export function PopoverButtonPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Any control that opens a card beside itself, for an editor that is more than a list of choices. The card hangs off the window's overlay lane, sits under its trigger or over it where there is more room, takes the focus as it opens, keeps Tab inside, and hands the focus back on Escape or a choice."
            title="Popover button"
        >
            <div className="specimen-grid specimen-grid--sizes">
                <Specimen
                    detail="kind dialog, a list to find in"
                    label="Card"
                    number="PB-01"
                    stage="app"
                >
                    <PopoverButton
                        label="Assignee"
                        trigger={(trigger) => (
                            <Button {...trigger} size="small" variant="secondary">
                                Choose a person
                            </Button>
                        )}
                    >
                        {(close) => (
                            <QuestFindList
                                items={PEOPLE}
                                label="People"
                                noneLabel="Nobody by that name"
                                onChoose={close}
                                placeholder="Find a person"
                            />
                        )}
                    </PopoverButton>
                </Specimen>
                <Specimen
                    detail="kind menu, which brings its own surface"
                    label="Menu"
                    number="PB-02"
                    stage="app"
                >
                    <PopoverButton
                        kind="menu"
                        label="Status"
                        trigger={(trigger) => (
                            <Button {...trigger} size="small" variant="secondary">
                                Change status
                            </Button>
                        )}
                    >
                        {(close) => (
                            <Menu
                                items={[
                                    { kind: "item", id: "todo", label: "To do" },
                                    { kind: "item", id: "active", label: "In progress" },
                                    { kind: "item", id: "done", label: "Done" },
                                ]}
                                onSelect={close}
                            />
                        )}
                    </PopoverButton>
                </Specimen>
                <Specimen
                    detail="align end, held by the trigger's trailing edge"
                    label="Trailing edge"
                    number="PB-03"
                    stage="app"
                >
                    <div style={{ display: "flex", justifyContent: "flex-end", width: "320px" }}>
                        <PopoverButton
                            align="end"
                            label="About"
                            trigger={(trigger) => (
                                <Button {...trigger} size="small" variant="secondary">
                                    Details
                                </Button>
                            )}
                            width={240}
                        >
                            {(close) => (
                                <div style={{ display: "flex", padding: "12px" }}>
                                    <Button onClick={close} size="small" variant="primary">
                                        Close
                                    </Button>
                                </div>
                            )}
                        </PopoverButton>
                    </div>
                </Specimen>
            </div>
        </ComponentPage>
    );
}
