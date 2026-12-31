import { t } from "happy-desktop-i18n";
import { useState, type ReactNode } from "react";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import type { IconName } from "../../Icon";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { TextField } from "../../TextField";
import {
    HappyAgentProviderTokenDialog,
    type HappyAgentProviderAddFormProps,
} from "./HappyAgentProviderAddDialog";
import {
    HappyAgentProviderConnectionDialog,
    type HappyAgentProviderConnection,
    type HappyAgentProviderConnectionChange,
    type HappyAgentProviderEndpointVendor,
} from "./HappyAgentProviderConnectionFields";

/** One token behind a provider, as its dialogs name it: an API key, a setup token or a sign-in. Never the secret. */
export interface HappyAgentAiProviderCredentialRow {
    readonly id: string;
    readonly label: string;
    /** What it is, already worded, such as "Anthropic · API key". */
    readonly meta: string;
    /** What a new secret replaces it with: an API key or a setup token; absent for a sign-in. */
    readonly replaceWith?: "key" | "token";
    /**
     * Where and how an API key connects, when it may say: its own endpoint,
     * such as a proxy, its auth and its headers' names. Absent for a sign-in
     * or setup token, which always run on the vendor's own.
     */
    readonly connection?: HappyAgentProviderConnection & {
        readonly vendor: HappyAgentProviderEndpointVendor;
    };
}

/** The one thing open over an account: its name, secret, connection or removal. */
export interface HappyAgentAiProviderAction {
    readonly kind: "label" | "secret" | "connection" | "remove" | "recheck";
    readonly result?: { readonly ok: boolean; readonly message: string };
    readonly credentialId: string;
}

export interface HappyAgentAiProviderDialogsProps {
    /** The connection the account is kept in, as the dialogs name it. */
    readonly name: string;
    /** Its tokens, so the open action can name the one it is about. */
    readonly credentials: readonly HappyAgentAiProviderCredentialRow[];
    readonly action?: HappyAgentAiProviderAction;
    /** The open action's change is out. */
    readonly busy?: boolean;
    readonly error?: { readonly title: string; readonly message: string };
    /** The add form: signing `credentialId` in again, or adding a token to this provider. */
    readonly add?: {
        readonly credentialId?: string;
        readonly form: HappyAgentProviderAddFormProps;
        onClose: () => void;
    };
    onActionCancel: () => void;
    onCredentialLabelSave: (label: string) => void;
    onCredentialSecretSave: (secret: string) => void;
    /** An empty `baseUrl` sends it to the vendor's own API again. */
    onCredentialConnectionSave: (change: HappyAgentProviderConnectionChange) => void;
    onCredentialRemove: (credentialId: string) => void;
    onCredentialRecheck: () => void;
}

function actionKey(action: HappyAgentAiProviderAction | undefined): string {
    if (!action) return "";
    return `${action.kind}:${action.credentialId}`;
}

/** What is typed in the open action, and the action it was typed for. */
interface Held {
    readonly key: string;
    readonly value: string;
}

/**
 * The one action open over an account read inline in Settings: renaming,
 * replacing the secret of, pointing elsewhere or removing it, each in a dialog of its own; or the add form, adding a token or
 * signing one in again. Nothing is drawn while none is open.
 */
export function HappyAgentAiProviderDialogs(props: HappyAgentAiProviderDialogsProps) {
    const busy = props.busy === true;
    const action = props.action;
    const key = actionKey(action);
    const [held, setHeld] = useState<Held | undefined>(undefined);
    const opened = action
        ? props.credentials.find((entry) => entry.id === action.credentialId)
        : undefined;
    const value =
        held?.key === key ? held.value : action?.kind === "label" ? (opened?.label ?? "") : "";
    const valueUpdate = (next: string): void => setHeld({ key, value: next });
    const add = props.add;
    const reauthOf = add?.credentialId
        ? props.credentials.find((entry) => entry.id === add.credentialId)
        : undefined;
    const words = t().settingsGeneral.aiProviderDialogs;
    const check = t().settingsAccess.cloudAccounts;
    return (
        <>
            {action?.kind === "label" && opened ? (
                <ActionDialog
                    busy={busy}
                    confirm={t().common.action.save}
                    confirmDisabled={value.trim() === ""}
                    error={props.error}
                    icon="edit"
                    onClose={props.onActionCancel}
                    onConfirm={() => props.onCredentialLabelSave(value)}
                    subject={`${props.name} · ${opened.meta}`}
                    title={words.renameToken}
                >
                    <TextField
                        autoFocus
                        disabled={busy}
                        fullWidth
                        label={words.tokenName}
                        onSubmit={() => {
                            if (value.trim() !== "") props.onCredentialLabelSave(value);
                        }}
                        onValueChange={valueUpdate}
                        value={value}
                    />
                </ActionDialog>
            ) : action?.kind === "secret" && opened ? (
                <ActionDialog
                    busy={busy}
                    confirm={opened.replaceWith === "token" ? words.replaceToken : words.replaceKey}
                    confirmDisabled={value.trim() === ""}
                    error={props.error}
                    icon="lock"
                    onClose={props.onActionCancel}
                    onConfirm={() => props.onCredentialSecretSave(value)}
                    subject={opened.label}
                    title={
                        opened.replaceWith === "token"
                            ? words.replaceSetupToken
                            : words.replaceApiKey
                    }
                >
                    <TextField
                        autoComplete="off"
                        autoFocus
                        disabled={busy}
                        fullWidth
                        hint={words.replaceHint}
                        label={
                            opened.replaceWith === "token" ? words.newSetupToken : words.newApiKey
                        }
                        onSubmit={() => {
                            if (value.trim() !== "") props.onCredentialSecretSave(value);
                        }}
                        onValueChange={valueUpdate}
                        type="password"
                        value={value}
                    />
                </ActionDialog>
            ) : action?.kind === "connection" && opened?.connection ? (
                <HappyAgentProviderConnectionDialog
                    busy={busy}
                    connection={opened.connection}
                    {...(props.error ? { error: props.error } : {})}
                    onClose={props.onActionCancel}
                    onSave={props.onCredentialConnectionSave}
                    subject={opened.label}
                    vendor={opened.connection.vendor}
                />
            ) : action?.kind === "recheck" && opened ? (
                <ModalOverlay onDismiss={props.onActionCancel}>
                    <Modal
                        anchorHeight={236}
                        busy={busy}
                        description={opened.label}
                        footer={
                            action.result ? (
                                <Button onClick={props.onActionCancel}>
                                    {t().common.action.done}
                                </Button>
                            ) : (
                                <>
                                    <Button
                                        disabled={busy}
                                        onClick={props.onActionCancel}
                                        variant="secondary"
                                    >
                                        {t().common.action.cancel}
                                    </Button>
                                    <Button loading={busy} onClick={props.onCredentialRecheck}>
                                        {check.checkNow}
                                    </Button>
                                </>
                            )
                        }
                        frame="anchored"
                        icon="repeat"
                        onClose={props.onActionCancel}
                        size="small"
                        title={
                            action.result
                                ? action.result.ok
                                    ? check.checkPassed
                                    : check.checkFailed
                                : check.checkNow
                        }
                    >
                        <div className="happy-agent-cloud-reset__message" role="status">
                            {action.result?.message ?? check.checkCost}
                        </div>
                    </Modal>
                </ModalOverlay>
            ) : action?.kind === "remove" && opened ? (
                <ActionDialog
                    busy={busy}
                    confirm={t().common.action.remove}
                    danger
                    error={props.error}
                    icon="trash"
                    onClose={props.onActionCancel}
                    onConfirm={() => props.onCredentialRemove(opened.id)}
                    title={words.removeTitle({ name: opened.label })}
                >
                    <span className="happy-agent-ai-provider-dialogs__text">
                        {words.removeDescription({ provider: props.name })}
                    </span>
                </ActionDialog>
            ) : add ? (
                <HappyAgentProviderTokenDialog
                    {...add.form}
                    onClose={add.onClose}
                    {...(reauthOf
                        ? { reauth: true, subject: reauthOf.label, title: words.signInAgain }
                        : { subject: props.name, title: words.addToken })}
                />
            ) : null}
        </>
    );
}

/**
 * One action in a dialog of its own over the page: its fields, and the one
 * button that does it. Removing is a confirmation, so it alone has Cancel.
 */
function ActionDialog(props: {
    readonly children?: ReactNode;
    readonly title: string;
    readonly subject?: string;
    readonly icon: IconName;
    readonly error?: { readonly title: string; readonly message: string };
    readonly busy: boolean;
    readonly confirm: string;
    readonly confirmDisabled?: boolean;
    readonly danger?: boolean;
    onClose: () => void;
    onConfirm: () => void;
}) {
    const busy = props.busy;
    const close = (): void => {
        if (!busy) props.onClose();
    };
    const confirm = (
        <Button
            disabled={props.confirmDisabled === true && !busy}
            loading={busy}
            onClick={props.onConfirm}
            variant={props.danger ? "danger" : "primary"}
        >
            {props.confirm}
        </Button>
    );
    return (
        <ModalOverlay onDismiss={close}>
            <Modal
                busy={busy}
                footer={
                    props.danger ? (
                        <>
                            <Button disabled={busy} onClick={close} variant="secondary">
                                {t().common.action.cancel}
                            </Button>
                            {confirm}
                        </>
                    ) : (
                        confirm
                    )
                }
                icon={props.icon}
                onClose={close}
                size={props.danger ? "small" : "medium"}
                {...(props.subject === undefined
                    ? {}
                    : {
                          subheader: (
                              <span className="happy-agent-provider-add__subject">
                                  {props.subject}
                              </span>
                          ),
                      })}
                {...(props.danger ? { tone: "danger" as const } : {})}
                title={props.title}
            >
                <Box
                    className="happy-agent-ai-provider-dialogs__dialog"
                    data-happy-desktop-ui="happy-agent-ai-provider-action"
                >
                    {props.error ? (
                        <Banner tone="danger" title={props.error.title}>
                            {props.error.message}
                        </Banner>
                    ) : null}
                    {props.children}
                </Box>
            </Modal>
        </ModalOverlay>
    );
}
