import { Button } from "../../../Button";
import { Icon } from "../../../Icon";
import { t } from "happy-desktop-i18n";

/** One step of a path, the root first; `id` is the folder's own, `null` at the root. */
export interface VaultPathStep<Id extends string = string> {
    readonly id: Id | null;
    readonly name: string;
}

export interface VaultPathBarProps<Id extends string = string> {
    /** Where back goes: out of what is open, or up a folder. */
    back: { readonly label: string; readonly go: () => void };
    /** From the root to the folder shown. */
    steps: readonly VaultPathStep<Id>[];
    /** What is open in the last folder, after the steps, where that is not the folder itself. */
    open?: string;
    /** Whether an entry or a file can be dropped on a step. */
    drops?: boolean;
    onFolderOpen: (folderId: Id | null) => void;
}

/**
 * The bar over a listing of folders: back, then the path to what is shown,
 * each folder of it pressed to go there. A vault and a task's Context draw it
 * alike, and neither draws it at the root.
 */
export function VaultPathBar<Id extends string>(props: VaultPathBarProps<Id>) {
    return (
        <nav aria-label={t().surfaces.vault.page.whereYouAre} className="happy-vault__bar">
            <Button
                aria-label={props.back.label}
                className="happy-vault__back"
                icon="chevron-left"
                iconOnly
                onClick={props.back.go}
                size="small"
                title={props.back.label}
                variant="ghost"
            />
            <span className="happy-vault__crumbs">
                {props.steps.map((step, index) => {
                    const current = index === props.steps.length - 1 && props.open === undefined;
                    return (
                        <span className="happy-vault__crumb-step" key={step.id ?? ""}>
                            {index === 0 ? null : <CrumbSeparator />}
                            <button
                                aria-current={current ? "location" : undefined}
                                className="happy-vault__crumb"
                                {...(props.drops ? { "data-vault-drop": step.id ?? "" } : {})}
                                onClick={() => props.onFolderOpen(step.id)}
                                title={step.name}
                                type="button"
                            >
                                {step.name}
                            </button>
                        </span>
                    );
                })}
                {props.open === undefined ? null : (
                    <span className="happy-vault__crumb-step">
                        <CrumbSeparator />
                        <span aria-current="location" className="happy-vault__crumb" data-static="">
                            {props.open}
                        </span>
                    </span>
                )}
            </span>
        </nav>
    );
}

function CrumbSeparator() {
    return (
        <span aria-hidden="true" className="happy-vault__crumb-separator">
            <Icon name="chevron-right" size={12} />
        </span>
    );
}
