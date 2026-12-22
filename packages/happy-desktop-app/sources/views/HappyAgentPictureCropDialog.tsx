import type { HappyAgentPictureCropStore } from "happy-desktop-state";
import { ProfilePhotoCropDialog } from "happy-desktop-ui";
import { useSyncExternalStore } from "react";

/**
 * The crop a picture picked for a task, a Space, a channel, an artifact, a bot
 * or a team is chosen in, while one is open; confirming it sends the square.
 */
export function HappyAgentPictureCropDialog(props: { crop: HappyAgentPictureCropStore }) {
    const snapshot = useSyncExternalStore(props.crop.subscribe, props.crop.get, props.crop.get);
    if (!snapshot.crop) return null;
    return (
        <ProfilePhotoCropDialog
            // A new picture is a new crop, centred afresh.
            key={snapshot.crop.imageUrl}
            onCancel={props.crop.pictureCropCancel}
            onConfirm={props.crop.pictureCropConfirm}
            source={snapshot.crop}
            {...(snapshot.crop.error === undefined ? {} : { error: snapshot.crop.error })}
        />
    );
}
