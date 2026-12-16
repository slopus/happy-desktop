import { PageCaptureButtons } from "../../src/PageCaptureButtons";
import type { PageCapture } from "../../src/pageCapture";
import { ComponentPage, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-401";

/** A page of one flat colour: enough for the buttons to take and record something. */
function swatch(): Promise<Blob> {
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 200;
    return new Promise((resolve, reject) =>
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No picture.")))),
    );
}

const BLUEPRINT_CAPTURE: PageCapture = {
    pageScreenshot: swatch,
    pageFrame: async () => createImageBitmap(await swatch()),
};

const nothing = () => undefined;

export function PageCaptureButtonsPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="A screenshot and a recording of the page a toolbar stands over, handed to the owner as files: beside a conversation they join its draft, elsewhere they are saved."
            title="Page capture buttons"
        >
            <Specimen
                detail="The camera takes the page as it is now. The video camera starts a recording and becomes the stop button, in the error colour, until it is pressed or the recording stops on its own. Pressing it here records this blank page."
                label="Ready"
                number="401.1"
                stage="surface"
            >
                <div style={{ display: "flex", gap: "2px" }}>
                    <PageCaptureButtons
                        capture={BLUEPRINT_CAPTURE}
                        destination="for the chat"
                        onCaptured={nothing}
                    />
                </div>
            </Specimen>
            <Specimen
                detail="Before the host's engine has a page to read, or while the page failed or its server is away, both buttons are disabled in place, so nothing beside them moves when they come back."
                label="Unavailable"
                number="401.2"
                stage="surface"
            >
                <div style={{ display: "flex", gap: "2px" }}>
                    <PageCaptureButtons onCaptured={nothing} />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
