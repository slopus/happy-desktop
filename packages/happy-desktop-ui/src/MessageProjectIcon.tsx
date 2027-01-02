import { Avatar } from "./Avatar";
import type { MessageProjectFace } from "./messageReferences";

/**
 * The picture a Happy Cloud project wears beside its name: its own, or the mark
 * its row has without one. Neutral for a project that is not the reader's to
 * read, which shows nothing of its own.
 */
export function MessageProjectIcon(props: {
    face: MessageProjectFace;
    neutral?: boolean;
    size: "xxs" | "xs";
}) {
    return (
        <Avatar
            icon="project"
            initials=""
            size={props.size}
            type="agent"
            {...(props.neutral ? {} : { tint: "indigo" as const })}
            {...(props.face.imageUrl === undefined ? {} : { imageUrl: props.face.imageUrl })}
            {...(props.face.imageTile === undefined ? {} : { imageTile: props.face.imageTile })}
        />
    );
}
