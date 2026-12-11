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

/** The one thing open over a group: its name or deletion, or one token's name, secret, connection or removal. */
export type HappyAgentAiProviderAction =
    | { readonly kind: "name" }
    | { readonly kind: "delete" }
    | {
          readonly kind: "label" | "secret" | "connection" | "remove";
          readonly credentialId: string;
      };

export interface HappyAgentAiProviderDialogsProps {
    /** The group the dialogs act on. */
    readonly name: string;
    /** Where a deleted group's accounts go, already worded: "Default", "Personal". */
    readonly deleteMovesTo?: string;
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
    onNameSave: (name: string) => void;
    /** Deletes the group; its accounts move to `deleteMovesTo`. */
    onDelete?: () => void;
}

function actionKey(action: HappyAgentAiProviderAction | undefined): string {
    if (!action) return "";
    return action.kind === "name" || action.kind === "delete"
        ? action.kind
        : `${action.kind}:${action.credentialId}`;
}

/** What is typed in the open action, and the action it was typed for. */
interface Held {
    readonly key: string;
    readonly value: string;
}

/**
 * The one action open over a group read inline in Settings: renaming or
 * deleting it, or renaming, replacing the secret of, pointing elsewhere or removing one of
 * its tokens, each in a dialog of its own; or the add form, adding a token or
 * signing one in again. Nothing is drawn while none is open.
 */
export function HappyAgentAiProviderDialogs(props: HappyAgentAiProviderDialogsProps) {
    const busy = props.busy === true;
    const action = props.action;
    const key = actionKey(action);
    const [held, setHeld] = useState<Held | undefined>(undefined);
    const opened =
        action && action.kind !== "name" && action.kind !== "delete"
            ? props.credentials.find((entry) => entry.id === action.credentialId)
            : undefined;
    const value =
        held?.key === key
            ? held.value
            : action?.kind === "name"
              ? props.name
              : action?.kind === "label"
                ? (opened?.label ?? "")
                : "";
    const valueUpdate = (next: string): void => setHeld({ key, value: next });
    const add = props.add;
    const count = props.credentials.length;
    const reauthOf = add?.credentialId
        ? props.credentials.find((entry) => entry.id === add.credentialId)
        : undefined;
    return (
        <>
            {action?.kind === "name" ? (
                <ActionDialog
                    busy={busy}
                    confirm="Save"
                    confirmDisabled={value.trim() === ""}
                    error={props.error}
                    icon="edit"
                    onClose={props.onActionCancel}
                    onConfirm={() => props.onNameSave(value)}
                    subject={props.name}
                    title="Rename group"
                >
                    <TextField
                        autoFocus
                        disabled={busy}
                        fullWidth
                        label="Group name"
                        onSubmit={() => {
                            if (value.trim() !== "") props.onNameSave(value);
                        }}
                        onValueChange={valueUpdate}
                        value={value}
                    />
                </ActionDialog>
            ) : action?.kind === "delete" && props.onDelete ? (
                <ActionDialog
                    busy={busy}
                    confirm="Delete group"
                    danger
                    error={props.error}
                    icon="trash"
                    onClose={props.onActionCancel}
                    onConfirm={props.onDelete}
                    title={`Delete “${props.name}”?`}
                >
                    <span className="happy-agent-ai-provider-dialogs__text">
                        {count === 0
                            ? "It holds no accounts."
                            : `Its ${count === 1 ? "account moves" : `${String(count)} accounts move`} to ${props.deleteMovesTo ?? "Default"} and keep serving from there.`}
                    </span>
                </ActionDialog>
            ) : action?.kind === "label" && opened ? (
                <ActionDialog
                    busy={busy}
                    confirm="Save"
                    confirmDisabled={value.trim() === ""}
                    error={props.error}
                    icon="edit"
                    onClose={props.onActionCancel}
                    onConfirm={() => props.onCredentialLabelSave(value)}
                    subject={`${props.name} · ${opened.meta}`}
                    title="Rename token"
                >
                    <TextField
                        autoFocus
                        disabled={busy}
                        fullWidth
                        label="Token name"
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
                    confirm={opened.replaceWith === "token" ? "Replace token" : "Replace key"}
                    confirmDisabled={value.trim() === ""}
                    error={props.error}
                    icon="lock"
                    onClose={props.onActionCancel}
                    onConfirm={() => props.onCredentialSecretSave(value)}
                    subject={opened.label}
                    title={
                        opened.replaceWith === "token" ? "Replace setup token" : "Replace API key"
                    }
                >
                    <TextField
                        autoComplete="off"
                        autoFocus
                        disabled={busy}
                        fullWidth
                        hint="The old one stops being used once the new one is saved. The name, usage and switch stay."
                        label={opened.replaceWith === "token" ? "New setup token" : "New API key"}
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
            ) : action?.kind === "remove" && opened ? (
                <ActionDialog
                    busy={busy}
                    confirm="Remove"
                    danger
                    error={props.error}
                    icon="trash"
                    onClose={props.onActionCancel}
                    onConfirm={() => props.onCredentialRemove(opened.id)}
                    title={`Remove “${opened.label}”?`}
                >
                    <span className="happy-agent-ai-provider-dialogs__text">
                        {`Agents stop using it right away. It is removed from ${props.name}.`}
                    </span>
                </ActionDialog>
            ) : add ? (
                <HappyAgentProviderTokenDialog
                    {...add.form}
                    onClose={add.onClose}
                    {...(reauthOf
                        ? { reauth: true, subject: reauthOf.label, title: "Sign in again" }
                        : { subject: props.name, title: "Add token" })}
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
                                Cancel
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
