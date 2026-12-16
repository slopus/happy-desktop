import chiefOfStaffPicture from "../assets/animations/chief-of-staff.webp?url";
import chiefOfStaffVideo from "../assets/animations/chief-of-staff.mp4?url";
import { thumbHashToDataURL } from "thumbhash";
import { EmptyStateVideo } from "./EmptyStateVideo";

// Generated from the bundled chief-of-staff.webp at 100 × 100 RGBA.
const chiefOfStaffPreview = thumbHashToDataURL(
    new Uint8Array([
        163, 200, 9, 103, 24, 231, 185, 152, 127, 120, 150, 124, 117, 167, 106, 135, 120, 103, 135,
        64, 72, 8, 131, 3,
    ]),
);

/**
 * The Chief of Staff's own picture, the one Happy Cloud gives the bot: its
 * ThumbHash until the picture paints. The Chief of Staff never wears a
 * placeholder. `animated` plays its short clip once over the picture, which
 * stays the poster and the fallback (reduced motion, or a clip that fails).
 */
export function ChiefOfStaffScene(props: {
    readonly size: number;
    readonly play?: "on-appear" | "on-demand";
    readonly animated?: boolean;
}) {
    return (
        <EmptyStateVideo
            {...(props.animated ? { src: chiefOfStaffVideo } : {})}
            play={props.play ?? "on-appear"}
            poster={chiefOfStaffPicture}
            preview={chiefOfStaffPreview}
            size={props.size}
        />
    );
}
