import { t } from "happy-desktop-i18n";
import type { HappyAgentProjectCloneProvider } from "happy-desktop-state";
import type { CSSProperties } from "react";
import { Banner } from "./Banner";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { Modal } from "./Modal";
import { ModalOverlay } from "./ModalOverlay";
import { TextField } from "./TextField";
import { Ionicon, type IoniconName } from "./vectorIcons/VectorIcon";

export type HappyAgentProjectCloneDialogProps = {
    /** The source selected on the first page. */
    provider?: HappyAgentProjectCloneProvider;
    /** The repository address held by the caller while the dialog is open. */
    repository: string;
    /** True while the Happy Agent is creating the checkout. */
    submitting?: boolean;
    /** Why the last clone attempt failed, in the Happy Agent's own words. */
    error?: string;
    /** Why this Happy Agent cannot currently accept a clone request. */
    submitDisabledReason?: string;
    onProviderSelect: (provider: HappyAgentProjectCloneProvider) => void;
    onRepositoryChange: (repository: string) => void;
    onSubmit: () => void;
    onBack: () => void;
    onClose: () => void;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

const PROVIDERS: readonly {
    readonly id: HappyAgentProjectCloneProvider;
    readonly label: "GitHub" | "GitLab" | "custom";
    readonly icon: IoniconName;
}[] = [
    { id: "github", label: "GitHub", icon: "logo-github" },
    { id: "gitlab", label: "GitLab", icon: "logo-gitlab" },
    { id: "custom", label: "custom", icon: "code-slash-outline" },
];

function providerLabel(provider: HappyAgentProjectCloneProvider): string {
    return provider === "custom"
        ? t().shell.projectClone.custom
        : provider === "github"
          ? "GitHub"
          : "GitLab";
}

/** C-256 — Choose a repository source, then enter its HTTPS or SSH address. */
export function HappyAgentProjectCloneDialog(props: HappyAgentProjectCloneDialogProps) {
    const submitting = props.submitting === true;
    const guidance =
        props.provider === undefined
            ? undefined
            : t().shell.projectClone[
                  props.provider === "custom" ? "customAddress" : props.provider
              ];
    const submittable =
        props.provider !== undefined &&
        props.repository.trim().length > 0 &&
        !submitting &&
        props.submitDisabledReason === undefined;
    return (
        <ModalOverlay
            onDismiss={() => {
                if (!submitting) props.onClose();
            }}
        >
            <Modal
                className={props.className}
                data-testid={props["data-testid"]}
                footer={
                    props.provider === undefined ? undefined : (
                        <>
                            <Button disabled={submitting} onClick={props.onClose} variant="ghost">
                                {t().common.action.cancel}
                            </Button>
                            <Button
                                disabled={!submittable}
                                onClick={props.onSubmit}
                                title={props.submitDisabledReason}
                                variant="primary"
                            >
                                {submitting
                                    ? t().shell.projectClone.cloning
                                    : t().shell.projectClone.clone}
                            </Button>
                        </>
                    )
                }
                frame="anchored"
                anchorHeight={420}
                icon="branch"
                onBack={props.provider === undefined ? undefined : props.onBack}
                backLabel={t().common.action.back}
                onClose={submitting ? undefined : props.onClose}
                size="medium"
                style={props.style}
                title={t().shell.projectClone.title}
                busy={submitting}
            >
                <div
                    className="happy-agent-project-clone-dialog"
                    data-happy-desktop-ui="happy-agent-project-clone-dialog"
                >
                    {props.submitDisabledReason ? (
                        <Banner tone="neutral" title={t().shell.happyAgentUnavailable}>
                            {props.submitDisabledReason}
                        </Banner>
                    ) : null}
                    {props.error ? (
                        <Banner tone="danger" title={t().shell.projectClone.failed}>
                            {props.error}
                        </Banner>
                    ) : null}
                    {props.provider === undefined ? (
                        <>
                            <h3 className="happy-agent-project-clone-dialog__prompt">
                                {t().shell.projectClone.chooseSource}
                            </h3>
                            <div className="happy-agent-project-clone-dialog__providers">
                                {PROVIDERS.map((provider) => (
                                    <button
                                        aria-label={providerLabel(provider.id)}
                                        className="happy-agent-project-clone-dialog__provider"
                                        data-happy-desktop-ui="project-clone-provider"
                                        data-provider={provider.id}
                                        key={provider.id}
                                        onClick={() => props.onProviderSelect(provider.id)}
                                        type="button"
                                    >
                                        <span
                                            aria-hidden="true"
                                            className="happy-agent-project-clone-dialog__provider-mark"
                                        >
                                            <Ionicon name={provider.icon} size={22} />
                                        </span>
                                        <span className="happy-agent-project-clone-dialog__provider-name">
                                            {providerLabel(provider.id)}
                                        </span>
                                        <Icon name="chevron-right" size={16} />
                                    </button>
                                ))}
                            </div>
                        </>
                    ) : (
                        <>
                            <p className="happy-agent-project-clone-dialog__selected-provider">
                                {providerLabel(props.provider)}
                            </p>
                            <TextField
                                autoFocus
                                disabled={submitting}
                                fullWidth
                                label={t().shell.projectClone.repository}
                                onSubmit={() => {
                                    if (submittable) props.onSubmit();
                                }}
                                onValueChange={props.onRepositoryChange}
                                placeholder={guidance?.placeholder}
                                value={props.repository}
                            />
                            <p
                                className="happy-agent-project-clone-dialog__hint"
                                data-happy-desktop-ui="happy-agent-project-clone-dialog-hint"
                            >
                                {guidance?.hint}
                            </p>
                        </>
                    )}
                </div>
            </Modal>
        </ModalOverlay>
    );
}
