import type { ReactNode } from "react";
import {
    TASK_PIN_GROUP_GLYPHS,
    TaskPinGroupDialog,
    type TaskPinGroupDialogProps,
} from "../../src/TaskPinGroupDialog";
import { ComponentPage, Specimen } from "../kit";

export const componentNumber = "C-376";

const PICTURE =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAT0lEQVR4nGPorvk+ufrTrOp3i6perqx8srHiwY6K2wfKrzNgFT1edokBq+j5srMMWEWvlZ5kwCp6r+QIA1bRp8X7GbCKvi3ezYBV9EvRNgD7aoNVazUeBQAAAABJRU5ErkJggg==";

/** Gives each fixed overlay a desktop-sized, clipping-safe specimen window. */
function frame(children: ReactNode) {
    return (
        <div
            style={{
                background: "var(--groupped-background)",
                border: "1px solid var(--surface-pressed-overlay)",
                borderRadius: "8px",
                height: "560px",
                overflow: "hidden",
                position: "relative",
                transform: "translateZ(0)",
                width: "760px",
            }}
        >
            {children}
        </div>
    );
}

const noop = () => undefined;

const BASE: TaskPinGroupDialogProps = {
    glyphs: TASK_PIN_GROUP_GLYPHS,
    mark: { kind: "none" },
    mode: "create",
    name: "",
    nameMax: 64,
    onClose: noop,
    onGlyphSelect: noop,
    onImagePick: noop,
    onNameChange: noop,
    onSave: noop,
};

export function TaskPinGroupDialogPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Names a pin group and gives it a glyph from Ionicons or Octicons, an uploaded picture, or nothing: a new group for the task being pinned, or one the reader has."
            title="TaskPinGroupDialog"
        >
            <Specimen
                detail="480px · new group · no name yet, so it cannot be made"
                label="New group"
                number="01"
                stage="app"
            >
                {frame(<TaskPinGroupDialog {...BASE} />)}
            </Specimen>
            <Specimen
                detail="480px · named, with a glyph chosen"
                label="Glyph"
                number="02"
                stage="app"
            >
                {frame(
                    <TaskPinGroupDialog
                        {...BASE}
                        mark={{ glyph: { name: "rocket-outline", set: "ionicons" }, kind: "glyph" }}
                        name="Launch"
                    />,
                )}
            </Specimen>
            <Specimen
                detail="480px · editing a group that wears a picture"
                label="Picture"
                number="03"
                stage="app"
            >
                {frame(
                    <TaskPinGroupDialog
                        {...BASE}
                        mark={{ kind: "image", url: PICTURE }}
                        mode="edit"
                        name="Design reviews"
                    />,
                )}
            </Specimen>
            <Specimen
                detail="480px · a name past 64 characters, and the server's refusal"
                label="Errors"
                number="04"
                stage="app"
            >
                {frame(
                    <TaskPinGroupDialog
                        {...BASE}
                        error="You already have as many groups as you may (100)."
                        mode="edit"
                        name="A group name that keeps going well past the sixty-four characters a group may have"
                    />,
                )}
            </Specimen>
            <Specimen
                detail="a sidebar folder: the same name and mark, and who it is shared with"
                label="Folder, shared with chosen people"
                number="05"
                stage="app"
            >
                {frame(
                    <TaskPinGroupDialog
                        {...BASE}
                        mark={{ kind: "glyph", glyph: { set: "ionicons", name: "people-outline" } }}
                        name="Team room"
                        noun="folder"
                        sharing={{
                            audience: "users",
                            people: [
                                { id: "mia", label: "Mia Chen", chosen: true },
                                { id: "sam", label: "Sam Ortiz", chosen: false },
                                { id: "ira", label: "Ira Patel", chosen: true },
                            ],
                            onAudienceChange: noop,
                            onPersonToggle: noop,
                        }}
                    />,
                )}
            </Specimen>
        </ComponentPage>
    );
}
