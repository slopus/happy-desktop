import { t } from "happy-desktop-i18n";
import { Button } from "../../Button";
import { Modal } from "../../Modal";
import { TextField } from "../../TextField";
import { Ionicon } from "../../vectorIcons/VectorIcon";
import { HANDBOOK_FOLDER_ICONS, handbookFolderIcon } from "./handbookTree";

export interface HappyAgentHandbookFolderDialogProps {
    /** Making a folder, or renaming one. */
    readonly mode: "create" | "edit";
    /** A category: a top-level folder, which wears an icon. */
    readonly topLevel: boolean;
    /** Where the new folder goes, as "Engineering › Reliability"; absent for a category. */
    readonly parentPath?: string;
    readonly name: string;
    readonly icon: string | null;
    readonly saving: boolean;
    readonly error?: string;
    readonly onNameChange: (value: string) => void;
    readonly onIconChange: (value: string) => void;
    readonly onSubmit: () => void;
    readonly onClose: () => void;
    readonly "data-testid"?: string;
}

/**
 * HappyAgentHandbookFolderDialog — names a new folder or renames one; a
 * category also picks its icon from the house set. Folders are organization:
 * the change takes effect at once, with nothing to apply.
 */
export function HappyAgentHandbookFolderDialog(props: HappyAgentHandbookFolderDialogProps) {
    const words = t().content.handbook;
    const icon = handbookFolderIcon(props.icon);
    const title =
        props.mode === "edit"
            ? props.topLevel
                ? words.editCategory
                : words.renameFolder
            : props.topLevel
              ? words.newCategory
              : words.newFolder;
    return (
        <Modal
            busy={props.saving}
            data-testid={props["data-testid"]}
            footer={
                <>
                    <Button disabled={props.saving} onClick={props.onClose} variant="secondary">
                        {t().common.action.cancel}
                    </Button>
                    <Button
                        data-testid="happy-handbook-folder-save"
                        disabled={props.name.trim().length === 0}
                        loading={props.saving}
                        onClick={props.onSubmit}
                        variant="primary"
                    >
                        {props.mode === "edit" ? t().common.action.save : t().common.action.create}
                    </Button>
                </>
            }
            icon="folder"
            onClose={props.onClose}
            size="medium"
            title={title}
        >
            <div
                className="happy-handbook-folder-dialog"
                data-happy-desktop-ui="handbook-folder-dialog"
            >
                {props.parentPath === undefined ? null : (
                    <p className="happy-handbook-folder-dialog__lead">
                        {words.inPath({ path: props.parentPath })}
                    </p>
                )}
                <TextField
                    autoFocus
                    data-testid="happy-handbook-folder-name"
                    disabled={props.saving}
                    fullWidth
                    label={t().common.word.name}
                    onSubmit={props.onSubmit}
                    onValueChange={props.onNameChange}
                    placeholder={
                        props.topLevel ? words.categoryPlaceholder : words.folderPlaceholder
                    }
                    value={props.name}
                    {...(props.error === undefined ? {} : { error: props.error })}
                />
                {props.topLevel ? (
                    <fieldset className="happy-handbook-folder-dialog__icons">
                        <legend className="happy-handbook-folder-dialog__legend">
                            {words.icon}
                        </legend>
                        <div className="happy-handbook-icon-grid" role="radiogroup">
                            {HANDBOOK_FOLDER_ICONS.map((name) => (
                                <button
                                    aria-checked={name === icon}
                                    aria-label={words.folderIcon({ icon: name })}
                                    className="happy-handbook-icon-grid__option"
                                    data-happy-desktop-ui="handbook-icon-option"
                                    disabled={props.saving}
                                    key={name}
                                    onClick={() => props.onIconChange(name)}
                                    role="radio"
                                    type="button"
                                >
                                    <Ionicon name={name} size={16} />
                                </button>
                            ))}
                        </div>
                    </fieldset>
                ) : null}
            </div>
        </Modal>
    );
}
