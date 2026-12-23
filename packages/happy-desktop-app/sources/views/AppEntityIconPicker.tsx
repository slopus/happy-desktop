import { t } from "happy-desktop-i18n";
import {
    happyAgentEntityTile,
    type HappyAgentEntityAvatarsStore,
    type HappyAgentEntityIconPicker,
    type HappyAgentEntityIconPickerWorn,
    type HappyAgentPictureCropStore,
} from "happy-desktop-state";
import {
    EntityIconPicker,
    type EntityIconPickerFace,
    filePick,
    PICTURE_PICKER_ACCEPT,
    ProfilePhotoCropDialog,
} from "happy-desktop-ui";
import { useSyncExternalStore } from "react";
import { ownerInitials } from "../agentFaces";

/**
 * Whether Settings draws the picker and crop of a target: a repository's or
 * the server's own picture, edited from their Settings pages, where the
 * sidebar's picker is not on screen.
 */
export function appEntityIconSettingsOwned(target: { readonly kind: string }): boolean {
    return target.kind === "repository" || target.kind === "node";
}

/** What an entity wears when the picker opens, as its row draws it, else its placeholder. */
export function appEntityIconWornFace(target: {
    readonly name: string;
    readonly avatar: HappyAgentEntityIconPickerWorn | null;
    readonly automatonId?: string;
    readonly repositoryId?: string;
}): EntityIconPickerFace {
    return {
        initials: ownerInitials(target.name),
        ...(target.avatar
            ? {
                  imageUrl: target.avatar.url,
                  ...(target.avatar.icon
                      ? { imageTile: happyAgentEntityTile(target.avatar.icon) }
                      : {}),
              }
            : { placeholderSeed: target.automatonId ?? target.repositoryId ?? target.name }),
    };
}

/**
 * What the picker's preview draws once something is picked in it: the pick,
 * as the server will draw it. Undefined before a pick, and for a picture.
 */
export function iconPickerChosenFace(
    picker: HappyAgentEntityIconPicker | undefined,
): EntityIconPickerFace | undefined {
    const chosen = picker?.chosen;
    if (picker === undefined || chosen === undefined) return undefined;
    switch (chosen.kind) {
        case "emoji":
            return { initials: "", imageTile: { emoji: chosen.emoji } };
        case "art": {
            const url = picker.art.find((tile) => tile.name === chosen.name)?.url;
            return url === undefined
                ? undefined
                : { initials: "", imageUrl: url, imageTile: "neutral" };
        }
        case "icon": {
            const url = picker.tiles.find((tile) => tile.name === chosen.name)?.url;
            const darkColor = picker.darkColors[picker.colors.indexOf(picker.color)];
            return url === undefined
                ? undefined
                : {
                      initials: "",
                      imageUrl: url,
                      imageTile: { color: picker.color, ...(darkColor ? { darkColor } : {}) },
                  };
        }
    }
}

/**
 * The icon picker and its crop, as Settings draws them for a repository or the
 * server itself (`capabilities.entityAvatarsEverywhere`). Its name field is the
 * one place their names change, where `onRename` is given; else it is read-only.
 */
export function AppEntityIconPicker(props: {
    readonly store: HappyAgentEntityAvatarsStore;
    /** The crop every picked picture goes through, drawn over the window. */
    readonly pictureCrop?: HappyAgentPictureCropStore;
    /** Renames the target the picker is open for; absent where the reader may not. */
    readonly onRename?: (name: string) => void;
}) {
    const store = props.store;
    const pictureCrop = props.pictureCrop;
    const snapshot = useSyncExternalStore(store.subscribe, store.get);
    const picker = snapshot.picker;
    const target = picker?.target;
    const crop = snapshot.crop;
    return (
        <>
            {picker && target && (target.kind === "repository" || target.kind === "node") ? (
                <EntityIconPicker
                    key={target.kind === "node" ? "node" : `repository:${target.repositoryId}`}
                    art={picker.art}
                    at={picker.at}
                    catalog={picker.catalog}
                    {...(picker.chosen ? { chosen: picker.chosen } : {})}
                    color={picker.color}
                    colors={picker.colors}
                    darkColors={picker.darkColors}
                    emoji={picker.emoji}
                    face={iconPickerChosenFace(picker) ?? appEntityIconWornFace(target)}
                    onArtChoose={store.pickerArtChoose}
                    onClose={store.pickerClose}
                    onColorChoose={store.pickerColorChoose}
                    onEmojiChoose={store.pickerEmojiChoose}
                    onIconChoose={store.pickerIconChoose}
                    onRemove={() => {
                        store.avatarRemove(target);
                        store.pickerClose();
                    }}
                    onTabChoose={store.pickerTabChoose}
                    {...(props.onRename ? { onTitleCommit: props.onRename } : {})}
                    onUpload={() => {
                        store.pickerClose();
                        filePick(PICTURE_PICKER_ACCEPT, (file) =>
                            pictureCrop
                                ? pictureCrop.pictureChoose({ kind: "entity", target }, file)
                                : store.avatarChoose(target, file),
                        );
                    }}
                    removable={picker.pictured}
                    tab={picker.tab}
                    tabs={picker.tabs}
                    tiles={picker.tiles}
                    title={
                        target.kind === "node"
                            ? target.name || t().app.iconPicker.title
                            : target.name
                    }
                />
            ) : null}
            {crop && appEntityIconSettingsOwned(crop.target) ? (
                <ProfilePhotoCropDialog
                    key={crop.view.imageUrl}
                    onCancel={store.cropCancel}
                    onConfirm={store.cropConfirm}
                    purpose="picture"
                    source={crop.view}
                />
            ) : null}
        </>
    );
}
