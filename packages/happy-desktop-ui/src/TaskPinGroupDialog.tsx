import { useRef, useState, type CSSProperties } from "react";
import { Banner } from "./Banner";
import { Button } from "./Button";
import { Checkbox } from "./Checkbox";
import { SegmentedControl } from "./SegmentedControl";
import { Icon } from "./Icon";
import { Modal } from "./Modal";
import { ModalOverlay } from "./ModalOverlay";
import { ReactionPicker } from "./ReactionPicker";
import { TextField } from "./TextField";
import { VectorGlyphIcon, type VectorGlyph } from "./vectorIcons/VectorIcon";

/** A pin group's mark as the dialog shows it: nothing, a glyph, or a picture. */
export type TaskPinGroupDialogMark =
    | { readonly kind: "none" }
    | { readonly kind: "glyph"; readonly glyph: VectorGlyph }
    | { readonly kind: "emoji"; readonly value: string }
    | { readonly kind: "image"; readonly url: string };

/** Who a folder is for: its maker alone, everyone on the server, or the people chosen. */
export type TaskPinGroupDialogAudience = "private" | "everyone" | "users";

/** One person a folder can be shared with, and whether they are chosen. */
export type TaskPinGroupDialogPerson = {
    readonly id: string;
    readonly label: string;
    readonly chosen: boolean;
};

/** The sharing a folder's dialog offers; a pin group has none. */
export type TaskPinGroupDialogSharing = {
    readonly audience: TaskPinGroupDialogAudience;
    /** Everyone else on the server, in the order to list them. */
    readonly people: readonly TaskPinGroupDialogPerson[];
    readonly onAudienceChange: (audience: TaskPinGroupDialogAudience) => void;
    readonly onPersonToggle: (id: string, chosen: boolean) => void;
};

export type TaskPinGroupDialogProps = {
    /** What the dialog names: a pin group, or a sidebar folder. Defaults to a group. */
    noun?: "group" | "folder";
    /** Who the folder is for, offered only for a folder. */
    sharing?: TaskPinGroupDialogSharing;
    /** `create` names a new group for the task being pinned; `edit` changes one. */
    mode: "create" | "edit";
    name: string;
    /** The longest name the group may have; longer ones cannot be saved. */
    nameMax: number;
    mark: TaskPinGroupDialogMark;
    /** The glyphs offered, in order. */
    glyphs: readonly VectorGlyph[];
    error?: string;
    onNameChange: (value: string) => void;
    /** A glyph chosen, or null for no mark. */
    onGlyphSelect: (glyph: VectorGlyph | null) => void;
    /** An emoji chosen for the mark; without it no emoji is offered. */
    onEmojiSelect?: (emoji: string) => void;
    onImagePick: (file: File) => void;
    onSave: () => void;
    onClose: () => void;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

/** The glyphs a pin group is offered, from both families. */
export const TASK_PIN_GROUP_GLYPHS: readonly VectorGlyph[] = [
    ...(
        [
            "folder-outline",
            "star-outline",
            "bookmark-outline",
            "flag-outline",
            "heart-outline",
            "flash-outline",
            "rocket-outline",
            "bug-outline",
            "briefcase-outline",
            "code-slash-outline",
            "construct-outline",
            "document-text-outline",
            "home-outline",
            "people-outline",
            "chatbubbles-outline",
            "calendar-outline",
            "bulb-outline",
            "pricetag-outline",
            "school-outline",
            "cloud-outline",
            "leaf-outline",
            "trophy-outline",
            "sparkles-outline",
        ] as const
    ).map((name) => ({ set: "ionicons" as const, name })),
    ...(
        ["git-branch", "git-pull-request", "repo", "issue-opened", "beaker", "package"] as const
    ).map((name) => ({ set: "octicons" as const, name })),
];

const IMAGE_ACCEPT = "image/png,image/jpeg,image/webp,image/gif";

function glyphSame(left: VectorGlyph, right: VectorGlyph): boolean {
    return left.set === right.set && left.name === right.name;
}

/**
 * C-376 TaskPinGroupDialog — names a pin group and gives it a mark: one of the
 * offered glyphs, an uploaded picture, or nothing. It makes a new group for the
 * task being pinned, or renames and re-marks one the reader has. The caller
 * owns the draft, so every state renders from props alone.
 */
export function TaskPinGroupDialog(props: TaskPinGroupDialogProps) {
    const imageInput = useRef<HTMLInputElement>(null);
    // Where the emoji picker hangs while it is open: under its button.
    const [emojiAt, setEmojiAt] = useState<{ readonly x: number; readonly y: number }>();
    const onEmojiSelect = props.onEmojiSelect;
    const name = props.name.trim();
    const nameLength = [...name].length;
    const tooLong = nameLength > props.nameMax;
    const sharing = props.sharing;
    const canSave =
        name !== "" &&
        !tooLong &&
        props.error === undefined &&
        !(sharing?.audience === "users" && !sharing.people.some((person) => person.chosen));
    const mark = props.mark;
    const folder = props.noun === "folder";
    return (
        <ModalOverlay onDismiss={props.onClose}>
            <Modal
                className={props.className}
                data-testid={props["data-testid"]}
                footer={
                    <Button disabled={!canSave} onClick={props.onSave}>
                        {props.mode === "create"
                            ? folder
                                ? "Create folder"
                                : "Pin to group"
                            : "Save"}
                    </Button>
                }
                icon="folder"
                onClose={props.onClose}
                size="medium"
                style={props.style}
                title={
                    props.mode === "create"
                        ? folder
                            ? "New folder"
                            : "New group"
                        : folder
                          ? "Edit folder"
                          : "Edit group"
                }
            >
                <div className="happy-task-pin-group" data-happy-desktop-ui="task-pin-group-dialog">
                    {props.error ? (
                        <Banner tone="danger" title="Not saved">
                            {props.error}
                        </Banner>
                    ) : null}
                    <TextField
                        autoFocus
                        fullWidth
                        {...(tooLong
                            ? {
                                  error: `${String(nameLength)} of ${String(props.nameMax)} characters. Shorten it to save.`,
                              }
                            : {})}
                        label="Name"
                        onSubmit={() => {
                            if (canSave) props.onSave();
                        }}
                        onValueChange={props.onNameChange}
                        placeholder="Launch"
                        value={props.name}
                    />
                    <div className="happy-task-pin-group__field">
                        <span className="happy-task-pin-group__label">Icon</span>
                        <div
                            aria-label="Icon"
                            className="happy-task-pin-group__glyphs"
                            data-happy-desktop-ui="task-pin-group-glyphs"
                            role="radiogroup"
                        >
                            <button
                                aria-checked={mark.kind === "none"}
                                aria-label="No icon"
                                className="happy-task-pin-group__glyph"
                                data-happy-desktop-ui="task-pin-group-glyph"
                                onClick={() => props.onGlyphSelect(null)}
                                role="radio"
                                type="button"
                            >
                                <Icon name="close" size={14} />
                            </button>
                            {props.glyphs.map((glyph) => (
                                <button
                                    aria-checked={
                                        mark.kind === "glyph" && glyphSame(mark.glyph, glyph)
                                    }
                                    aria-label={glyph.name}
                                    className="happy-task-pin-group__glyph"
                                    data-happy-desktop-ui="task-pin-group-glyph"
                                    key={`${glyph.set}:${glyph.name}`}
                                    onClick={() => props.onGlyphSelect(glyph)}
                                    role="radio"
                                    type="button"
                                >
                                    <VectorGlyphIcon glyph={glyph} size={16} />
                                </button>
                            ))}
                        </div>
                    </div>
                    {onEmojiSelect ? (
                        <div className="happy-task-pin-group__field">
                            <span className="happy-task-pin-group__label">Emoji</span>
                            <div className="happy-task-pin-group__picture">
                                {mark.kind === "emoji" ? (
                                    <span
                                        aria-hidden="true"
                                        className="happy-task-pin-group__emoji"
                                        data-happy-desktop-ui="task-pin-group-emoji"
                                    >
                                        {mark.value}
                                    </span>
                                ) : null}
                                <Button
                                    onClick={(event) => {
                                        const bounds = event.currentTarget.getBoundingClientRect();
                                        setEmojiAt({ x: bounds.left, y: bounds.bottom + 4 });
                                    }}
                                    size="small"
                                    variant="secondary"
                                >
                                    {mark.kind === "emoji" ? "Change" : "Choose"}
                                </Button>
                                {mark.kind === "emoji" ? (
                                    <Button
                                        onClick={() => props.onGlyphSelect(null)}
                                        size="small"
                                        variant="ghost"
                                    >
                                        Remove
                                    </Button>
                                ) : null}
                            </div>
                            {emojiAt ? (
                                <ReactionPicker
                                    label="Choose an emoji"
                                    onClose={() => setEmojiAt(undefined)}
                                    onSelect={(emoji) => {
                                        setEmojiAt(undefined);
                                        onEmojiSelect(emoji);
                                    }}
                                    x={emojiAt.x}
                                    y={emojiAt.y}
                                />
                            ) : null}
                        </div>
                    ) : null}
                    <div className="happy-task-pin-group__field">
                        <span className="happy-task-pin-group__label">Picture</span>
                        <div className="happy-task-pin-group__picture">
                            {mark.kind === "image" ? (
                                <img
                                    alt=""
                                    className="happy-task-pin-group__preview"
                                    data-happy-desktop-ui="task-pin-group-preview"
                                    src={mark.url}
                                />
                            ) : null}
                            <Button
                                onClick={(event) => {
                                    event.currentTarget.focus();
                                    imageInput.current?.click();
                                }}
                                size="small"
                                variant="secondary"
                            >
                                {mark.kind === "image" ? "Replace" : "Upload"}
                            </Button>
                            {mark.kind === "image" ? (
                                <Button
                                    onClick={() => props.onGlyphSelect(null)}
                                    size="small"
                                    variant="ghost"
                                >
                                    Remove
                                </Button>
                            ) : null}
                            <input
                                accept={IMAGE_ACCEPT}
                                hidden
                                onChange={(event) => {
                                    const file = event.currentTarget.files?.[0];
                                    // Picking the same file again is a new choice.
                                    event.currentTarget.value = "";
                                    if (file) props.onImagePick(file);
                                }}
                                ref={imageInput}
                                type="file"
                            />
                        </div>
                        <span className="happy-task-pin-group__note">
                            PNG, JPEG, WebP or GIF, up to 8 MB. It takes the icon&apos;s place.
                        </span>
                    </div>
                    {sharing ? (
                        <div className="happy-task-pin-group__field">
                            <span className="happy-task-pin-group__label">Shared with</span>
                            <SegmentedControl
                                aria-label="Shared with"
                                fullWidth
                                onChange={(value) =>
                                    sharing.onAudienceChange(value as TaskPinGroupDialogAudience)
                                }
                                segments={[
                                    { value: "private", label: "Only me" },
                                    { value: "everyone", label: "Everyone" },
                                    { value: "users", label: "Chosen people" },
                                ]}
                                size="small"
                                value={sharing.audience}
                            />
                            {sharing.audience === "users" ? (
                                <div
                                    className="happy-task-pin-group__people"
                                    data-happy-desktop-ui="task-pin-group-people"
                                >
                                    {sharing.people.length === 0 ? (
                                        <span className="happy-task-pin-group__note">
                                            Nobody else is on this server yet.
                                        </span>
                                    ) : (
                                        sharing.people.map((person) => (
                                            <Checkbox
                                                checked={person.chosen}
                                                key={person.id}
                                                label={person.label}
                                                onChange={(chosen) =>
                                                    sharing.onPersonToggle(person.id, chosen)
                                                }
                                            />
                                        ))
                                    )}
                                </div>
                            ) : null}
                            <span className="happy-task-pin-group__note">
                                {sharing.audience === "private"
                                    ? "Only you see this folder."
                                    : sharing.audience === "everyone"
                                      ? "Everyone on this server sees it and can arrange what is in it."
                                      : "The people you choose see it and can arrange what is in it."}
                            </span>
                        </div>
                    ) : null}
                </div>
            </Modal>
        </ModalOverlay>
    );
}
