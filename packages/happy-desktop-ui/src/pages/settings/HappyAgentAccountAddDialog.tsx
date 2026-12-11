import { Button } from "../../Button";
import {
    CloudOnboardingProviderSaveLine,
    useCloudOnboardingProviderForm,
    type CloudOnboardingProviderDialogProps,
} from "../../CloudOnboardingProviderDialog";
import {
    CloudOnboardingProviderMark,
    CloudOnboardingProviderRows,
    cloudOnboardingProviderName,
    type CloudOnboardingProviderRow,
} from "../../CloudOnboardingProviderRows";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";

export interface HappyAgentAccountAddDialogProps {
    /** The providers, as onboarding's AI step lists them; each opens its form. */
    readonly rows: readonly CloudOnboardingProviderRow[];
    /** The chosen provider's form, once a row opened it. */
    readonly provider?: CloudOnboardingProviderDialogProps;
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
                                      aria-label="Back to providers"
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
                title={provider ? cloudOnboardingProviderName(provider.provider) : "Add account"}
            >
                {provider && form ? (
                    form.body
                ) : (
                    <CloudOnboardingProviderRows
                        layout="list"
                        rows={props.rows.map((row) =>
                            // A custom endpoint has a dialog of its own: this card makes way for it.
                            row.id === "custom" && row.onOpen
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
