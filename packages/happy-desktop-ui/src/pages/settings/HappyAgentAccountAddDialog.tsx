import { t } from "happy-desktop-i18n";
import type { HappyAgentPluginImage } from "happy-desktop-state";
import { useState } from "react";
import { Banner } from "../../Banner";
import { Checkbox } from "../../Checkbox";
import { Button } from "../../Button";
import {
    CloudOnboardingProviderSaveLine,
    useCloudOnboardingProviderForm,
    type CloudAccountDialogProvider,
    type CloudOnboardingProviderDialogProps,
} from "../../CloudOnboardingProviderDialog";
import {
    CloudOnboardingProviderMark,
    CloudOnboardingProviderRows,
    cloudOnboardingProviderName,
    type CloudAccountProvider,
    type CloudOnboardingProviderRow,
} from "../../CloudOnboardingProviderRows";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { PluginMark } from "../plugins/pluginPresentation";

export interface HappyAgentAccountAddDialogProps {
    /** The providers, as onboarding's AI step lists them, and Google Gemini; each opens its form. */
    readonly rows: readonly CloudOnboardingProviderRow<CloudAccountProvider>[];
    /** The chosen provider's form, once a row opened it. */
    readonly provider?: CloudOnboardingProviderDialogProps<CloudAccountDialogProvider>;
    /** Back from a provider: the list again, also where a link opened the provider directly. */
    onRowsShow(): void;
    onClose(): void;
}

/**
 * Settings › Inference's "Add account": one card from the provider list to
 * the chosen provider's form — onboarding's own, titled with the provider,
 * led by a back button and the provider's mark — and back. The list is plain
 * rows parted by dividers; where the account is kept, team or private, is
 * said only once a provider is chosen, over the form that saves it. The
 * header's height and close button hold through every step, and the card's
 * top is set once for the tallest step.
 */
export function HappyAgentAccountAddDialog(props: HappyAgentAccountAddDialogProps) {
    const words = t().settingsAccess.accountAdd;
    const provider = props.provider;
    const closeAll = () => {
        provider?.onClose();
        props.onClose();
    };
    // Done ends the whole flow, not only the provider's step.
    const form = useCloudOnboardingProviderForm(
        provider ? { ...provider, onClose: closeAll } : undefined,
    );
    const done = provider?.phase === "done";
    const close = () => {
        if (form?.locked !== true) closeAll();
    };
    const back = () => {
        if (!provider || form?.locked === true) return;
        form?.forget();
        props.onRowsShow();
        provider.onClose();
    };
    return (
        <ModalOverlay onDismiss={close}>
            <Modal
                anchorHeight={ANCHOR_HEIGHT}
                busy={form?.locked === true}
                // The provider dialog's own body, chip and save line.
                className="happy-cloud-provider-dialog happy-agent-account-add"
                data-testid="happy-agent-account-add"
                {...(form?.footer ? { footer: form.footer } : {})}
                frame="anchored"
                {...(provider
                    ? {
                          leading: (
                              <span className="happy-agent-account-add__leading">
                                  <Button
                                      aria-label={words.backToProviders}
                                      disabled={form?.locked === true}
                                      icon="chevron-left"
                                      iconOnly
                                      onClick={back}
                                      size="small"
                                      variant="ghost"
                                  />
                                  <span className="happy-cloud-provider-dialog__chip">
                                      <CloudOnboardingProviderMark
                                          provider={provider.provider}
                                          size={provider.provider === "bedrock" ? 18 : 16}
                                      />
                                  </span>
                              </span>
                          ),
                          subheader: (
                              <CloudOnboardingProviderSaveLine
                                  disabled={provider.phase === "busy"}
                                  onChange={provider.onSaveToChange}
                                  saveTo={provider.saveTo}
                                  switchable={provider.saveToSwitchable && !done}
                                  team={provider.team}
                                  teamOnly={provider.provider === "bedrock"}
                              />
                          ),
                      }
                    : { icon: "plus" as const })}
                onClose={close}
                size="medium"
                title={provider ? cloudOnboardingProviderName(provider.provider) : words.title}
            >
                {provider && form ? (
                    form.body
                ) : (
                    <CloudOnboardingProviderRows
                        layout="list"
                        rows={props.rows.map((row) =>
                            // These providers have their own forms.
                            (row.id === "custom" || row.id === "plugin") && row.onOpen
                                ? {
                                      ...row,
                                      onOpen: () => {
                                          props.onClose();
                                          row.onOpen?.();
                                      },
                                  }
                                : row,
                        )}
                    />
                )}
            </Modal>
        </ModalOverlay>
    );
}

/** The tallest step: a provider's key form, as tall as in its own dialog. Every step hangs from the top this centres. */
const ANCHOR_HEIGHT = 476;

export interface HappyAgentPluginProviderDialogProps {
    readonly name: string;
    readonly pluginName: string;
    /** The plugin's picture, leading the header; the spark where it has none. */
    readonly image?: HappyAgentPluginImage | null;
    /** `locked` ones only the server's first payment makes available. */
    readonly models: readonly {
        readonly id: string;
        readonly name: string;
        readonly locked?: boolean;
    }[];
    readonly modelIds: readonly string[];
    readonly saving: boolean;
    readonly error?: string;
    onModelChange(id: string, selected: boolean): void;
    onSave(): void;
    onRemove?: () => void;
    onClose(): void;
    onBack?: () => void;
}

/** A plugin supplies access for the team. Only model choices are sent to the server. */
export function HappyAgentPluginProviderDialog(props: HappyAgentPluginProviderDialogProps) {
    const words = t().settingsAccess.pluginProvider;
    const [removing, setRemoving] = useState(false);
    const close = () => {
        if (!props.saving) props.onClose();
    };
    const locked = props.models.filter((model) => model.locked);
    const back = removing ? () => setRemoving(false) : props.onBack;
    const footer = removing ? (
        <>
            <Button disabled={props.saving} onClick={() => setRemoving(false)} variant="secondary">
                {t().common.action.cancel}
            </Button>
            <Button loading={props.saving} onClick={props.onRemove} variant="danger">
                {words.remove}
            </Button>
        </>
    ) : (
        <>
            {props.onRemove ? (
                <Button
                    disabled={props.saving}
                    onClick={() => setRemoving(true)}
                    variant="secondary"
                >
                    {words.removeEllipsis}
                </Button>
            ) : null}
            <Button disabled={!props.modelIds.length} loading={props.saving} onClick={props.onSave}>
                {props.onRemove ? t().common.action.save : words.add}
            </Button>
        </>
    );
    return (
        <ModalOverlay onDismiss={close}>
            <Modal
                anchorHeight={ANCHOR_HEIGHT}
                busy={props.saving}
                className="happy-cloud-provider-dialog"
                footer={footer}
                frame="anchored"
                {...(back
                    ? { onBack: back }
                    : props.image
                      ? { leading: <PluginMark image={props.image} size="dialog" /> }
                      : { icon: "spark" as const })}
                onClose={close}
                size="medium"
                title={removing ? words.removeTitle({ name: props.name }) : props.name}
            >
                {removing ? (
                    <span className="happy-cloud-provider-note">{words.removeNote}</span>
                ) : (
                    <>
                        <span className="happy-cloud-provider-note">
                            {words.chooseNote({ plugin: props.pluginName })}
                        </span>
                        {props.models
                            .filter((model) => !model.locked)
                            .map((model) => (
                                <Checkbox
                                    key={model.id}
                                    checked={props.modelIds.includes(model.id)}
                                    disabled={props.saving}
                                    label={model.name}
                                    onChange={(checked) => props.onModelChange(model.id, checked)}
                                />
                            ))}
                        {locked.length ? (
                            <span className="happy-cloud-provider-note">{words.lockedNote}</span>
                        ) : null}
                        {locked.map((model) => (
                            <Checkbox key={model.id} checked={false} disabled label={model.name} />
                        ))}
                    </>
                )}
                {props.error ? (
                    <Banner tone="danger" title={words.failed}>
                        {props.error}
                    </Banner>
                ) : null}
            </Modal>
        </ModalOverlay>
    );
}
