import { t } from "happy-desktop-i18n";
import { happyAgentEndpointServerSame } from "happy-desktop-state";
import { useId, useState } from "react";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { Checkbox } from "../../Checkbox";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { Select } from "../../Select";
import { TextField } from "../../TextField";

/**
 * How an API key signs requests to an endpoint of its own: as its vendor
 * does, as `Authorization: Bearer`, as `x-api-key`, or not at all.
 */
export type HappyAgentProviderAuth = "default" | "bearer" | "x-api-key" | "none";

/** One header an API key adds to every request to its endpoint. The value is a secret. */
export interface HappyAgentProviderHeader {
    readonly name: string;
    readonly value: string;
}

/** A header row while it is typed; `id` keeps its fields in place as rows come and go. */
export interface HappyAgentProviderHeaderRow extends HappyAgentProviderHeader {
    readonly id: number;
}

/** The vendor an endpoint of a key's own speaks for, as the fields word it. */
export interface HappyAgentProviderEndpointVendor {
    readonly name: string;
    /** Its own API, the placeholder of an empty endpoint. */
    readonly official: string;
    /** How it signs its own requests: `Authorization: Bearer` or `x-api-key`. */
    readonly signs: "bearer" | "x-api-key";
}

const SIGNS: Record<HappyAgentProviderEndpointVendor["signs"], string> = {
    bearer: "Authorization: Bearer",
    "x-api-key": "x-api-key",
};

function authOptions(vendor: HappyAgentProviderEndpointVendor) {
    const words = t().settingsGeneral.connectionFields;
    return [
        {
            value: "default",
            label: words.authDefault({ vendor: vendor.name, signs: SIGNS[vendor.signs] }),
        },
        { value: "bearer", label: words.authBearer },
        { value: "x-api-key", label: words.authApiKey },
        { value: "none", label: words.noToken },
    ];
}

function authOf(value: string): HappyAgentProviderAuth {
    return value === "bearer" || value === "x-api-key" || value === "none" ? value : "default";
}

/** How an API key signs requests to its endpoint. */
export function HappyAgentProviderAuthSelect(props: {
    readonly vendor: HappyAgentProviderEndpointVendor;
    readonly value: HappyAgentProviderAuth;
    readonly disabled?: boolean;
    onChange: (auth: HappyAgentProviderAuth) => void;
}) {
    return (
        <Select
            disabled={props.disabled === true}
            fullWidth
            label={t().settingsGeneral.connectionFields.auth}
            onValueChange={(value) => props.onChange(authOf(value))}
            options={authOptions(props.vendor)}
            value={props.value}
        />
    );
}

/** Whether an endpoint of the team's own makes images, so GPT image requests may go to it. */
export function HappyAgentProviderSupportsImages(props: {
    readonly checked: boolean;
    readonly disabled?: boolean;
    onChange: (supportsImages: boolean) => void;
}) {
    const words = t().settingsGeneral.connectionFields;
    const hint = useId();
    return (
        <Box
            className="happy-agent-provider-images"
            data-happy-desktop-ui="happy-agent-provider-supports-images"
        >
            <Checkbox
                aria-describedby={hint}
                checked={props.checked}
                disabled={props.disabled === true}
                label={words.supportsImages}
                onChange={props.onChange}
            />
            <span className="happy-agent-provider-images__hint" id={hint}>
                {words.supportsImagesHint}
            </span>
        </Box>
    );
}

/** The headers as they are sent: rows without a name dropped. */
export function happyAgentProviderHeadersOf(
    rows: readonly HappyAgentProviderHeaderRow[],
): readonly HappyAgentProviderHeader[] {
    return rows
        .filter((row) => row.name.trim() !== "")
        .map((row) => ({ name: row.name.trim(), value: row.value }));
}

/** Whether every named header has its value. */
export function happyAgentProviderHeadersComplete(
    rows: readonly HappyAgentProviderHeaderRow[],
): boolean {
    return rows.every((row) => row.name.trim() === "" || row.value.trim() !== "");
}

/**
 * Headers added to every request to the endpoint, one row each: its name,
 * its value masked, and a way to take it out. None show until one is added.
 */
export function HappyAgentProviderHeadersEditor(props: {
    readonly rows: readonly HappyAgentProviderHeaderRow[];
    readonly disabled?: boolean;
    onChange: (rows: readonly HappyAgentProviderHeaderRow[]) => void;
}) {
    const disabled = props.disabled === true;
    const update = (id: number, change: Partial<HappyAgentProviderHeader>): void =>
        props.onChange(props.rows.map((row) => (row.id === id ? { ...row, ...change } : row)));
    const add = (): void =>
        props.onChange([
            ...props.rows,
            { id: Math.max(0, ...props.rows.map((row) => row.id)) + 1, name: "", value: "" },
        ]);
    const words = t().settingsGeneral.connectionFields;
    return (
        <Box
            className="happy-agent-provider-headers"
            data-happy-desktop-ui="happy-agent-provider-headers"
        >
            {props.rows.length > 0 ? (
                <span className="happy-agent-provider-add__label">{words.headers}</span>
            ) : null}
            {props.rows.map((row) => (
                <Box className="happy-agent-provider-headers__row" key={row.id}>
                    <TextField
                        aria-label={words.headerName}
                        autoComplete="off"
                        disabled={disabled}
                        fullWidth
                        onValueChange={(name) => update(row.id, { name })}
                        placeholder={words.headerPlaceholder}
                        value={row.name}
                    />
                    <TextField
                        aria-label={words.headerValue({ name: row.name || words.header })}
                        autoComplete="off"
                        disabled={disabled}
                        fullWidth
                        onValueChange={(value) => update(row.id, { value })}
                        placeholder={words.valuePlaceholder}
                        type="password"
                        value={row.value}
                    />
                    <Button
                        aria-label={words.removeHeader({ name: row.name || words.headerLower })}
                        disabled={disabled}
                        icon="close"
                        iconOnly
                        onClick={() =>
                            props.onChange(props.rows.filter((other) => other.id !== row.id))
                        }
                        size="small"
                        variant="ghost"
                    />
                </Box>
            ))}
            <Box className="happy-agent-provider-headers__add">
                <Button disabled={disabled} icon="plus" onClick={add} size="small" variant="ghost">
                    {words.addHeader}
                </Button>
            </Box>
        </Box>
    );
}

/** A token's connection as it is stored, which the editor starts from. */
export interface HappyAgentProviderConnection {
    /** Its own endpoint; the vendor's own API when absent. */
    readonly url?: string;
    readonly auth: HappyAgentProviderAuth;
    /** The headers it sends, by name: their values never come back. */
    readonly headerNames: readonly string[];
    /** Whether its endpoint makes images; absent where the server or the vendor takes no such word. */
    readonly supportsImages?: boolean;
}

/**
 * What the editor saves. `headers` only when they were replaced; `secret` only
 * when asked for; `supportsImages` only when it was asked.
 */
export interface HappyAgentProviderConnectionChange {
    readonly baseUrl: string;
    readonly auth: HappyAgentProviderAuth;
    readonly headers?: readonly HappyAgentProviderHeader[];
    readonly secret?: string;
    readonly supportsImages?: boolean;
}

/**
 * One token's endpoint, auth and headers, in a dialog over its provider.
 * Stored header values are never shown: they are kept, or replaced as a
 * whole set. A token that took no key asks for one before it signs again,
 * and an endpoint on another server asks for the key and headers again.
 */
export function HappyAgentProviderConnectionDialog(props: {
    readonly vendor: HappyAgentProviderEndpointVendor;
    readonly connection: HappyAgentProviderConnection;
    /** The token it is for, such as "Backup key". */
    readonly subject: string;
    readonly busy: boolean;
    readonly error?: { readonly title: string; readonly message: string };
    onClose: () => void;
    onSave: (change: HappyAgentProviderConnectionChange) => void;
}) {
    const stored = props.connection;
    const [baseUrl, setBaseUrl] = useState(stored.url ?? "");
    const [auth, setAuth] = useState<HappyAgentProviderAuth>(stored.auth);
    const [secret, setSecret] = useState("");
    const [supportsImages, setSupportsImages] = useState(stored.supportsImages === true);
    // Undefined until a header is typed or taken out.
    const [typedRows, setRows] = useState<readonly HappyAgentProviderHeaderRow[] | undefined>(
        undefined,
    );
    const [replacing, setReplacing] = useState(false);
    const busy = props.busy;
    const custom = baseUrl.trim() !== "";
    const moved = !happyAgentEndpointServerSame(stored.url ?? "", baseUrl);
    const signs = !custom || auth !== "none";
    const keyNeeded = signs && (moved || stored.auth === "none");
    // Undefined while the stored headers are kept: typing the stored server back keeps them again.
    const rows =
        stored.headerNames.length === 0
            ? typedRows
            : moved || replacing
              ? (typedRows ??
                stored.headerNames.map((name, index) => ({ id: index + 1, name, value: "" })))
              : undefined;
    const complete =
        (!keyNeeded || secret.trim() !== "") &&
        (!custom || rows === undefined || happyAgentProviderHeadersComplete(rows));
    const close = (): void => {
        if (!busy) props.onClose();
    };
    const save = (): void => {
        if (busy || !complete) return;
        props.onSave({
            baseUrl,
            auth: custom ? auth : "default",
            ...(custom && rows !== undefined ? { headers: happyAgentProviderHeadersOf(rows) } : {}),
            ...(keyNeeded ? { secret } : {}),
            ...(custom && stored.supportsImages !== undefined ? { supportsImages } : {}),
        });
    };
    const words = t().settingsGeneral.connectionFields;
    return (
        <ModalOverlay onDismiss={close}>
            <Modal
                busy={busy}
                footer={
                    <Button disabled={!complete && !busy} loading={busy} onClick={save}>
                        {t().common.action.save}
                    </Button>
                }
                frame="anchored"
                icon="link"
                onClose={close}
                size="medium"
                subheader={
                    <span className="happy-agent-provider-add__subject">{props.subject}</span>
                }
                title={words.connection}
            >
                <Box
                    className="happy-agent-provider-add"
                    data-happy-desktop-ui="happy-agent-ai-provider-connection"
                >
                    {props.error ? (
                        <Banner tone="danger" title={props.error.title}>
                            {props.error.message}
                        </Banner>
                    ) : null}
                    <TextField
                        autoComplete="off"
                        autoFocus
                        disabled={busy}
                        fullWidth
                        hint={words.endpointHint({ vendor: props.vendor.name })}
                        label={words.endpoint}
                        onSubmit={save}
                        onValueChange={setBaseUrl}
                        placeholder={props.vendor.official}
                        value={baseUrl}
                    />
                    {custom ? (
                        <HappyAgentProviderAuthSelect
                            disabled={busy}
                            onChange={setAuth}
                            value={auth}
                            vendor={props.vendor}
                        />
                    ) : null}
                    {keyNeeded ? (
                        <TextField
                            autoComplete="off"
                            disabled={busy}
                            fullWidth
                            {...(moved && stored.auth !== "none" ? { hint: words.keyAgain } : {})}
                            label={words.token}
                            onSubmit={save}
                            onValueChange={setSecret}
                            type="password"
                            value={secret}
                        />
                    ) : null}
                    {custom ? (
                        <>
                            {rows === undefined && stored.headerNames.length > 0 ? (
                                <Box className="happy-agent-provider-headers__stored">
                                    <span className="happy-agent-provider-add__hint">
                                        {words.sendsHeaders({
                                            names: stored.headerNames.join(
                                                t().settingsGeneral.list.separator,
                                            ),
                                        })}
                                    </span>
                                    <Button
                                        disabled={busy}
                                        onClick={() => setReplacing(true)}
                                        size="small"
                                        variant="ghost"
                                    >
                                        {words.replaceHeaders}
                                    </Button>
                                </Box>
                            ) : (
                                <HappyAgentProviderHeadersEditor
                                    disabled={busy}
                                    onChange={setRows}
                                    rows={rows ?? []}
                                />
                            )}
                            {stored.supportsImages === undefined ? null : (
                                <HappyAgentProviderSupportsImages
                                    checked={supportsImages}
                                    disabled={busy}
                                    onChange={setSupportsImages}
                                />
                            )}
                        </>
                    ) : null}
                </Box>
            </Modal>
        </ModalOverlay>
    );
}
