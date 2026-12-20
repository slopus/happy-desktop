import { t } from "happy-desktop-i18n";
import { useState } from "react";
import { Button } from "./Button";
import { Tooltip } from "./Tooltip";
import { Ionicon } from "./vectorIcons/VectorIcon";
import {
    pageRecordingStart,
    pageScreenshotTake,
    type PageCapture,
    type PageRecording,
} from "./pageCapture";

export interface PageCaptureButtonsProps {
    /** The host's capture of the page on screen. Absent, the buttons wait for one. */
    capture?: PageCapture;
    /** Where a screenshot or a finished recording goes, as a file. */
    onCaptured(file: File): void;
    /** What the buttons say a capture is for, after "Take a screenshot". */
    destination?: string;
    disabled?: boolean;
}

/**
 * C-401 PageCaptureButtons — a screenshot and a recording of the page a
 * toolbar stands over. The camera takes the page as it is now; the video
 * camera starts recording, and turns into the stop button, drawn in the
 * danger colour, until the recording is stopped or stops on its own. Each
 * result is handed to the owner as a file, which decides where it goes.
 */
export function PageCaptureButtons(props: PageCaptureButtonsProps) {
    const [recording, recordingSet] = useState<PageRecording | undefined>(undefined);
    const [busy, busySet] = useState(false);
    const capture = props.capture;
    const unavailable = props.disabled === true || capture === undefined;
    const words = t().shell.pageCapture;
    const destination = props.destination;

    const deliver = (file: Promise<File>) => {
        busySet(true);
        file.then(props.onCaptured)
            .catch((error: unknown) => console.error("The page could not be captured.", error))
            .finally(() => busySet(false));
    };
    const screenshot = () => {
        if (capture) deliver(pageScreenshotTake(capture));
    };
    const recordingStop = (current: PageRecording) => {
        recordingSet((held) => (held === current ? undefined : held));
        deliver(current.stop());
    };
    const recordingToggle = () => {
        if (recording) {
            recordingStop(recording);
            return;
        }
        if (!capture) return;
        const started: PageRecording = pageRecordingStart(capture, () => recordingStop(started));
        recordingSet(started);
    };

    return (
        <>
            <Tooltip
                label={destination ? words.screenshotTo({ destination }) : words.screenshot}
                placement="bottom"
            >
                <Button
                    aria-label={words.screenshot}
                    disabled={unavailable || busy}
                    iconOnly
                    onClick={screenshot}
                    size="small"
                    variant="ghost"
                >
                    <Ionicon name="camera-outline" size={14} />
                </Button>
            </Tooltip>
            <Tooltip
                label={
                    recording
                        ? destination
                            ? words.stopRecordingTo({ destination })
                            : words.stopRecording
                        : words.record
                }
                placement="bottom"
            >
                <Button
                    aria-label={recording ? words.stopRecording : words.record}
                    aria-pressed={recording !== undefined}
                    className="happy-page-capture__record"
                    data-recording={recording ? "" : undefined}
                    disabled={recording ? false : unavailable || busy}
                    iconOnly
                    onClick={recordingToggle}
                    size="small"
                    variant="ghost"
                >
                    <Ionicon name={recording ? "stop-circle" : "videocam-outline"} size={14} />
                </Button>
            </Tooltip>
        </>
    );
}
