import { createStore } from "zustand/vanilla";
import type { UserError } from "../types.js";
import type { HappyAgentEntityAvatarTarget } from "./happyAgentEntityAvatarsStore.js";
import {
    HAPPY_AGENT_PROFILE_PHOTO_SIZE,
    happyAgentProfilePhotoRead,
    happyAgentProfilePhotoSourceCheck,
    happyAgentProfilePhotoSourceError,
    type HappyAgentProfilePhotoCodec,
    type HappyAgentProfilePhotoCropRegion,
    type HappyAgentProfilePhotoCropSource,
} from "./happyAgentProfilePhoto.js";
import type { HappyAgentProfilePhotoCropView } from "./happyAgentProfileStore.js";
import type { HappyAgentBotId } from "./happyAgentTypes.js";

/** What a picture is being cropped for. */
export type HappyAgentPictureCropTarget =
    | { readonly kind: "entity"; readonly target: HappyAgentEntityAvatarTarget }
    | { readonly kind: "bot"; readonly botId: HappyAgentBotId }
    /** The team whose details are open. */
    | { readonly kind: "team" };

export interface HappyAgentPictureCropSnapshot {
    /** True while a picked file is being opened for cropping. */
    readonly opening: boolean;
    /** The picture being cropped, and why the last confirmed square could not be used. */
    readonly crop?: HappyAgentProfilePhotoCropView & { readonly error?: string };
    /** Why the last picked file could not be opened, and what it was for, until the next pick. */
    readonly failure?: {
        readonly target: HappyAgentPictureCropTarget;
        readonly error: UserError;
    };
}

/** The square the reader chose, encoded, for what it was picked for. */
export interface HappyAgentPictureCropped {
    readonly type: "pictureCropped";
    readonly target: HappyAgentPictureCropTarget;
    readonly image: Blob;
}

export interface HappyAgentPictureCropStore {
    get(): HappyAgentPictureCropSnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * Opens a picked file for the reader to choose its square, refusing first
     * what cannot be opened. A pick while another picture is open is ignored.
     */
    pictureChoose(target: HappyAgentPictureCropTarget, file: Blob): void;
    /** Draws the chosen square and hands it on as `pictureCropped`, closing the crop. */
    pictureCropConfirm(region: HappyAgentProfilePhotoCropRegion): void;
    pictureCropCancel(): void;
    failureDismiss(): void;
    [Symbol.dispose](): void;
}

const IDLE: HappyAgentPictureCropSnapshot = { opening: false };

/**
 * Every picture the reader sets on something other than their own profile, a
 * new server, or a new Surface — a task's, a Space's, a channel's, an
 * artifact's, a bot's, a team's — goes through this crop first, so it is
 * always a square the reader chose. The square goes to `output`, whose owner
 * sends it where the target says.
 */
export function happyAgentPictureCropStoreCreate(deps: {
    readonly codec: HappyAgentProfilePhotoCodec;
    readonly output?: (event: HappyAgentPictureCropped) => void;
}): HappyAgentPictureCropStore {
    const store = createStore<HappyAgentPictureCropSnapshot>()(() => IDLE);
    const output = deps.output ?? (() => undefined);
    let disposed = false;
    let open:
        | {
              readonly target: HappyAgentPictureCropTarget;
              source?: HappyAgentProfilePhotoCropSource;
          }
        | undefined;
    const close = (): void => {
        open?.source?.close();
        open = undefined;
    };
    return {
        get: () => store.getState(),
        subscribe: (listener) => (disposed ? () => undefined : store.subscribe(listener)),
        pictureChoose(target, file) {
            if (disposed || open !== undefined) return;
            const opening = { target };
            open = opening;
            store.setState({ opening: true }, true);
            void happyAgentProfilePhotoSourceCheck(file)
                .then(() => deps.codec.open(file))
                .then(
                    (source) => {
                        if (disposed || open !== opening) return source.close();
                        open = { target, source };
                        store.setState(
                            {
                                opening: false,
                                crop: {
                                    imageUrl: source.imageUrl,
                                    width: source.width,
                                    height: source.height,
                                },
                            },
                            true,
                        );
                    },
                    (error: unknown) => {
                        if (disposed || open !== opening) return;
                        open = undefined;
                        store.setState(
                            {
                                opening: false,
                                failure: {
                                    target,
                                    error: happyAgentProfilePhotoSourceError(error),
                                },
                            },
                            true,
                        );
                    },
                );
        },
        pictureCropConfirm(region) {
            const held = open;
            const source = held?.source;
            if (!held || !source) return;
            void source
                .crop(region, HAPPY_AGENT_PROFILE_PHOTO_SIZE)
                .then(async (image) => {
                    // Refused here, where the square can still be changed.
                    await happyAgentProfilePhotoRead(image);
                    return image;
                })
                .then(
                    (image) => {
                        if (disposed || open !== held) return;
                        close();
                        store.setState(IDLE, true);
                        output({ type: "pictureCropped", target: held.target, image });
                    },
                    (error: unknown) => {
                        const crop = store.getState().crop;
                        if (disposed || open !== held || !crop) return;
                        store.setState({
                            crop: {
                                ...crop,
                                error: happyAgentProfilePhotoSourceError(error).message,
                            },
                        });
                    },
                );
        },
        pictureCropCancel() {
            if (store.getState().crop === undefined) return;
            close();
            store.setState(IDLE, true);
        },
        failureDismiss() {
            if (store.getState().failure !== undefined) store.setState(IDLE, true);
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            close();
        },
    };
}
