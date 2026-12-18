import { useState } from "react";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { Checkbox } from "../../Checkbox";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { ScrollArea } from "../../Scrollbar";
import { Select } from "../../Select";
import { Spinner } from "../../Spinner";
import { TextField } from "../../TextField";

/** The wire protocol a team's own provider speaks. */
export type HappyAgentCustomProviderProtocolId =
    | "openai_responses"
    | "openai_chat"
    | "anthropic_messages";

export const HAPPY_AGENT_CUSTOM_PROVIDER_PROTOCOL_LABELS: Record<
    HappyAgentCustomProviderProtocolId,
    string
> = {
    openai_responses: "OpenAI Responses",
    openai_chat: "OpenAI Chat Completions",
    anthropic_messages: "Anthropic Messages",
};

/** The protocols Happy Cloud serves today; the others are stored but offer nothing. */
const OFFERED: ReadonlySet<HappyAgentCustomProviderProtocolId> = new Set([
    "openai_responses",
    "openai_chat",
]);

export function happyAgentCustomProviderProtocolOffered(
    protocol: HappyAgentCustomProviderProtocolId,
): boolean {
    return OFFERED.has(protocol);
}

export interface HappyAgentCustomProviderModelValues {
    readonly id: string;
    readonly name: string;
    /** Tokens; the server chooses one when absent. */
    readonly contextWindow: number | null;
    readonly images: boolean;
}

/** A team's own provider, as the dialog shows and sends it. */
export interface HappyAgentCustomProviderValues {
    readonly providerId: string;
    readonly name: string;
    readonly baseUrl: string;
    readonly protocol: HappyAgentCustomProviderProtocolId;
    readonly promptCacheKey: boolean;
    readonly models: readonly HappyAgentCustomProviderModelValues[];
    /** A new key for the endpoint; absent keeps the one it has. Never shown back. */
    readonly apiKey?: string;
}

/** One model an endpoint listed, to pick from. */
export interface HappyAgentCustomProviderListedModel {
    /** The exact name the endpoint knows it by, which is what Happy sends. */
    readonly id: string;
    /** Tokens, when the endpoint says. */
    readonly contextWindow?: number;
}

/**
 * The models the endpoint serves, as the form last asked for them: being
 * read, read, or refused with the server's own sentence.
 */
export type HappyAgentCustomProviderEndpointModels =
    | { readonly status: "loading" }
    | { readonly status: "loaded"; readonly models: readonly HappyAgentCustomProviderListedModel[] }
    | { readonly status: "failed"; readonly message: string };

/** The most models one provider holds. */
export const HAPPY_AGENT_CUSTOM_PROVIDER_MODEL_LIMIT = 64;

export interface HappyAgentCustomProviderDialogProps {
    /** The provider being edited; absent while a new one is added. */
    readonly providerId?: string;
    /** What the server stores for the provider being edited, once read. */
    readonly values?: HappyAgentCustomProviderValues;
    readonly loading: boolean;
    readonly saving: boolean;
    readonly removing: boolean;
    /** Why reading, saving, or removing was refused. */
    readonly error?: string;
    /** What a new provider starts with, such as the endpoint and key typed for a vendor's key. */
    readonly prefill?: { readonly baseUrl: string; readonly apiKey: string };
    /** The models the endpoint listed when last asked; absent until asked. */
    readonly endpointModels?: HappyAgentCustomProviderEndpointModels;
    /**
     * Asks the endpoint for its models with the base URL and key typed.
     * Editing, an empty key asks with the one the provider has.
     */
    onModelsLoad?: (baseUrl: string, apiKey: string) => void;
    onSave: (values: HappyAgentCustomProviderValues) => void;
    onRemove?: () => void;
    onClose: () => void;
}

/**
 * Adds or edits a provider of the team's own: an endpoint that speaks a known
 * protocol, the models it serves, and the key it takes. A key is sent once and
 * never read back; editing without one keeps the key the endpoint has.
 */
export function HappyAgentCustomProviderDialog(props: HappyAgentCustomProviderDialogProps) {
    const busy = props.saving || props.removing;
    const close = (): void => {
        if (!busy) props.onClose();
    };
    return (
        <ModalOverlay onDismiss={close}>
            {props.providerId !== undefined && props.values === undefined ? (
                <Modal
                    footer={
                        <Button onClick={close} variant="ghost">
                            Close
                        </Button>
                    }
                    icon="globe"
                    onClose={close}
                    size="large"
                    title="Edit provider"
                >
                    <Box
                        className="happy-agent-custom-provider__form"
                        data-happy-desktop-ui="happy-agent-custom-provider"
                    >
                        {props.error ? (
                            <Banner tone="danger" title="Provider unavailable">
                                {props.error}
                            </Banner>
                        ) : (
                            <Box className="happy-agent-settings__pending">
                                <Spinner size={16} />
                                <span>Reading the provider…</span>
                            </Box>
                        )}
                    </Box>
                </Modal>
            ) : (
                <HappyAgentCustomProviderForm {...props} onClose={close} />
            )}
        </ModalOverlay>
    );
}

interface ModelDraft {
    /** Local row key; a model's own ID is what the person types. */
    readonly key: number;
    readonly id: string;
    readonly name: string;
    readonly contextWindow: string;
    readonly images: boolean;
}

interface Draft {
    readonly providerId: string;
    /** Whether the ID still follows the name, until the person types their own. */
    readonly providerIdFollows: boolean;
    readonly name: string;
    readonly baseUrl: string;
    readonly apiKey: string;
    readonly protocol: HappyAgentCustomProviderProtocolId;
    readonly promptCacheKey: boolean;
    readonly models: readonly ModelDraft[];
    readonly nextKey: number;
    /** Why the form can't be sent, shown once the person tries. */
    readonly invalid?: string;
    readonly confirmingRemove: boolean;
    /** The base URL and key the model list was last asked with, so a blur asks only for new input. */
    readonly asked?: string;
    /** What the endpoint's list is narrowed to. */
    readonly filter: string;
}

const LIMIT = HAPPY_AGENT_CUSTOM_PROVIDER_MODEL_LIMIT;
/** A list this long gets a filter. */
const FILTER_FROM = 8;

function askedOf(baseUrl: string, apiKey: string): string {
    return `${baseUrl.trim()}\u0000${apiKey.trim()}`;
}

function contextLabel(tokens: number): string {
    return tokens >= 1_000_000 && tokens % 1_000_000 === 0
        ? `${String(tokens / 1_000_000)}M context`
        : `${String(Math.round(tokens / 1000))}K context`;
}

/** A row nobody has typed in yet, which a picked model takes the place of. */
function modelBlank(model: ModelDraft): boolean {
    return model.id.trim() === "" && model.name.trim() === "" && model.contextWindow.trim() === "";
}

const PROVIDER_ID = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/u;

function providerIdFrom(name: string): string {
    return name
        .toLowerCase()
        .replace(/[^a-z0-9]+/gu, "-")
        .replace(/^-+|-+$/gu, "")
        .slice(0, 40)
        .replace(/-+$/u, "");
}

function draftOf(
    values: HappyAgentCustomProviderValues | undefined,
    prefill: HappyAgentCustomProviderDialogProps["prefill"],
): Draft {
    const models = (
        values?.models ?? [{ id: "", name: "", contextWindow: null, images: false }]
    ).map(
        (model, key): ModelDraft => ({
            key,
            id: model.id,
            name: model.name,
            contextWindow: model.contextWindow === null ? "" : String(model.contextWindow),
            images: model.images,
        }),
    );
    return {
        providerId: values?.providerId ?? "",
        providerIdFollows: values === undefined,
        name: values?.name ?? "",
        baseUrl: values?.baseUrl ?? prefill?.baseUrl ?? "",
        apiKey: values ? "" : (prefill?.apiKey ?? ""),
        protocol: values?.protocol ?? "openai_responses",
        promptCacheKey: values?.promptCacheKey ?? false,
        models,
        nextKey: models.length,
        confirmingRemove: false,
        // Opening one already asks: an edit with what it stores, a prefill with what it brings.
        ...(values
            ? { asked: askedOf(values.baseUrl, "") }
            : prefill
              ? { asked: askedOf(prefill.baseUrl, prefill.apiKey) }
              : {}),
        filter: "",
    };
}

/** The values to send, or the first reason they can't be sent. */
function valuesOf(draft: Draft): HappyAgentCustomProviderValues | string {
    const name = draft.name.trim();
    if (!name) return "Give the provider a name.";
    if (!PROVIDER_ID.test(draft.providerId))
        return "The provider ID takes lowercase letters, digits and dashes, and starts and ends with a letter or digit.";
    const baseUrl = draft.baseUrl.trim();
    if (!/^https:\/\/\S+$/u.test(baseUrl)) return "The base URL is a public HTTPS address.";
    if (draft.models.length === 0) return "Add the models this provider serves.";
    if (draft.models.length > LIMIT)
        return `A provider holds up to ${String(LIMIT)} models. Remove ${String(draft.models.length - LIMIT)}.`;
    const seen = new Set<string>();
    const models: HappyAgentCustomProviderModelValues[] = [];
    for (const model of draft.models) {
        const id = model.id.trim();
        if (!id) return "Every model needs the name the endpoint knows it by.";
        if (seen.has(id)) return `${id} is listed twice.`;
        seen.add(id);
        const window = model.contextWindow.trim();
        const contextWindow = window === "" ? null : Number(window);
        if (contextWindow !== null && (!Number.isInteger(contextWindow) || contextWindow <= 0))
            return `The context window of ${id} is a whole number of tokens.`;
        models.push({ id, name: model.name.trim() || id, contextWindow, images: model.images });
    }
    return {
        providerId: draft.providerId,
        name,
        baseUrl,
        protocol: draft.protocol,
        promptCacheKey: draft.protocol === "anthropic_messages" ? false : draft.promptCacheKey,
        models,
        ...(draft.apiKey.trim() ? { apiKey: draft.apiKey.trim() } : {}),
    };
}

function HappyAgentCustomProviderForm(props: HappyAgentCustomProviderDialogProps) {
    const [draft, setDraft] = useState<Draft>(() => draftOf(props.values, props.prefill));
    const editing = props.providerId !== undefined;
    const busy = props.saving || props.removing;
    const update = (change: Partial<Draft>): void => {
        const { invalid: _cleared, ...rest } = draft;
        setDraft({ ...rest, ...change });
    };
    const modelUpdate = (key: number, change: Partial<ModelDraft>): void =>
        update({
            models: draft.models.map((model) =>
                model.key === key ? { ...model, ...change } : model,
            ),
        });
    const submit = (): void => {
        if (busy) return;
        const values = valuesOf(draft);
        if (typeof values === "string") setDraft({ ...draft, invalid: values });
        else props.onSave(values);
    };
    const message = draft.invalid ?? props.error;
    /* The list can be asked for once the endpoint is named and, for a new
       provider, its key is typed; editing, the stored key stands in. */
    const listable =
        props.onModelsLoad !== undefined &&
        /^https:\/\/\S+$/u.test(draft.baseUrl.trim()) &&
        (editing || draft.apiKey.trim() !== "");
    const listing = props.endpointModels;
    const asked = askedOf(draft.baseUrl, draft.apiKey);
    const modelsLoad = (): void => {
        if (!listable || busy || listing?.status === "loading") return;
        setDraft({ ...draft, asked });
        props.onModelsLoad?.(draft.baseUrl.trim(), draft.apiKey.trim());
    };
    /** Asks once both are complete and the person leaves either field with something new. */
    const modelsLoadOnBlur = (): void => {
        if (draft.asked !== asked) modelsLoad();
    };
    const listed = listing?.status === "loaded" ? listing.models : [];
    const filter = draft.filter.trim().toLowerCase();
    const shown =
        filter === "" ? listed : listed.filter((model) => model.id.toLowerCase().includes(filter));
    const present = new Set(draft.models.map((model) => model.id.trim()));
    /** The rows with these models added, after any blank row they take the place of. */
    const modelsPick = (picked: readonly HappyAgentCustomProviderListedModel[]): void => {
        const kept = draft.models.filter((model) => !modelBlank(model));
        const room = LIMIT - kept.length;
        const added = picked
            .filter((model) => !present.has(model.id))
            .slice(0, Math.max(0, room))
            .map(
                (model, index): ModelDraft => ({
                    key: draft.nextKey + index,
                    id: model.id,
                    name: "",
                    contextWindow:
                        model.contextWindow === undefined ? "" : String(model.contextWindow),
                    images: false,
                }),
            );
        update({ models: [...kept, ...added], nextKey: draft.nextKey + added.length });
    };
    const modelUnpick = (id: string): void =>
        update({ models: draft.models.filter((model) => model.id.trim() !== id) });
    const unpicked = listed.filter((model) => !present.has(model.id)).length;
    const full = draft.models.filter((model) => !modelBlank(model)).length >= LIMIT;
    const protocolOptions = (
        Object.keys(
            HAPPY_AGENT_CUSTOM_PROVIDER_PROTOCOL_LABELS,
        ) as HappyAgentCustomProviderProtocolId[]
    ).map((protocol) => ({
        value: protocol,
        label: OFFERED.has(protocol)
            ? HAPPY_AGENT_CUSTOM_PROVIDER_PROTOCOL_LABELS[protocol]
            : `${HAPPY_AGENT_CUSTOM_PROVIDER_PROTOCOL_LABELS[protocol]} (not served yet)`,
        disabled: !OFFERED.has(protocol) && protocol !== props.values?.protocol,
    }));
    const footer = draft.confirmingRemove ? (
        <>
            <span className="happy-agent-custom-provider__confirm">
                Remove {props.values?.name}? Agents on its models stop working.
            </span>
            <Button
                disabled={busy}
                onClick={() => update({ confirmingRemove: false })}
                variant="ghost"
            >
                Keep
            </Button>
            <Button loading={props.removing} onClick={props.onRemove} variant="danger">
                Remove provider
            </Button>
        </>
    ) : (
        <>
            {editing && props.onRemove ? (
                <Button
                    className="happy-agent-custom-provider__remove"
                    disabled={busy}
                    icon="trash"
                    onClick={() => update({ confirmingRemove: true })}
                    variant="ghost"
                >
                    Remove
                </Button>
            ) : null}
            <Button disabled={busy} onClick={props.onClose} variant="ghost">
                Cancel
            </Button>
            <Button disabled={props.removing} loading={props.saving} onClick={submit}>
                {editing ? "Save" : "Add provider"}
            </Button>
        </>
    );
    return (
        <Modal
            footer={footer}
            frame="anchored"
            icon="globe"
            onClose={busy ? undefined : props.onClose}
            size="large"
            title={editing ? `Edit ${props.values?.name ?? "provider"}` : "Add a provider"}
        >
            <Box
                className="happy-agent-custom-provider__form"
                data-happy-desktop-ui="happy-agent-custom-provider"
            >
                {message ? (
                    <Banner tone="danger" title={editing ? "Not saved" : "Not added"}>
                        {message}
                    </Banner>
                ) : null}
                <Box className="happy-agent-custom-provider__pair">
                    <TextField
                        autoFocus={!editing}
                        disabled={busy}
                        fullWidth
                        label="Name"
                        onValueChange={(name) =>
                            update(
                                draft.providerIdFollows
                                    ? { name, providerId: providerIdFrom(name) }
                                    : { name },
                            )
                        }
                        placeholder="Acme vLLM"
                        value={draft.name}
                    />
                    <TextField
                        disabled={busy || editing}
                        fullWidth
                        hint={
                            editing
                                ? "Can't change."
                                : "Only names this provider in Happy. Never sent to the endpoint."
                        }
                        label="Provider ID"
                        onValueChange={(providerId) =>
                            update({ providerId, providerIdFollows: false })
                        }
                        placeholder="acme"
                        value={draft.providerId}
                    />
                </Box>
                <TextField
                    disabled={busy}
                    fullWidth
                    hint="A public HTTPS address, for example https://llm.example.com/v1"
                    label="Base URL"
                    onBlur={modelsLoadOnBlur}
                    onValueChange={(baseUrl) => update({ baseUrl })}
                    placeholder="https://llm.example.com/v1"
                    value={draft.baseUrl}
                />
                <TextField
                    autoComplete="off"
                    disabled={busy}
                    fullWidth
                    hint={
                        editing
                            ? "Leave it empty to keep the key it has."
                            : "Happy sends one request with it before counting the provider."
                    }
                    label="API key"
                    onBlur={modelsLoadOnBlur}
                    onValueChange={(apiKey) => update({ apiKey })}
                    placeholder={editing ? "Unchanged" : "sk-…"}
                    type="password"
                    value={draft.apiKey}
                />
                <Select
                    disabled={busy}
                    fullWidth
                    hint={
                        OFFERED.has(draft.protocol)
                            ? "How Happy talks to the endpoint."
                            : "Happy Cloud doesn’t serve this protocol yet, so the provider offers no models."
                    }
                    label="Protocol"
                    onValueChange={(protocol) =>
                        update({ protocol: protocol as HappyAgentCustomProviderProtocolId })
                    }
                    options={protocolOptions}
                    value={draft.protocol}
                />
                {draft.protocol === "anthropic_messages" ? null : (
                    <Checkbox
                        checked={draft.promptCacheKey}
                        disabled={busy}
                        label="Send a prompt cache key, for endpoints that route cached prompts by it"
                        onChange={(promptCacheKey) => update({ promptCacheKey })}
                    />
                )}
                <Box className="happy-agent-custom-provider__models">
                    <Box className="happy-agent-custom-provider__models-head">
                        <Box className="happy-agent-custom-provider__models-heading">
                            <span className="happy-agent-custom-provider__models-title">
                                Models
                            </span>
                            <span className="happy-agent-custom-provider__models-note">
                                Happy sends each model name to the endpoint exactly as written here.
                                The provider ID is never added to it.
                            </span>
                        </Box>
                        {props.onModelsLoad ? (
                            <Button
                                disabled={
                                    !listable ||
                                    busy ||
                                    (listing?.status === "loaded" && draft.asked === asked)
                                }
                                icon="list"
                                loading={listing?.status === "loading"}
                                onClick={modelsLoad}
                                size="small"
                                variant="secondary"
                            >
                                Load models
                            </Button>
                        ) : null}
                    </Box>
                    {listing?.status === "loading" ? (
                        <Box
                            className="happy-agent-custom-provider__listing-pending"
                            data-happy-desktop-ui="happy-agent-custom-provider-listing"
                        >
                            <Spinner size={16} />
                            <span>Asking the endpoint for its models…</span>
                        </Box>
                    ) : listing?.status === "failed" ? (
                        <Banner tone="warning" title="No model list">
                            {`${listing.message} You can still type the model names below.`}
                        </Banner>
                    ) : listing?.status === "loaded" ? (
                        <Box
                            className="happy-agent-custom-provider__listing"
                            data-happy-desktop-ui="happy-agent-custom-provider-listing"
                        >
                            <Box className="happy-agent-custom-provider__listing-bar">
                                {listed.length > FILTER_FROM ? (
                                    <TextField
                                        aria-label="Filter models"
                                        disabled={busy}
                                        leadingIcon="search"
                                        onValueChange={(value) => update({ filter: value })}
                                        placeholder="Filter models"
                                        size="small"
                                        value={draft.filter}
                                    />
                                ) : null}
                                <span className="happy-agent-custom-provider__listing-count">
                                    {listed.length === 1
                                        ? "The endpoint serves 1 model"
                                        : `The endpoint serves ${String(listed.length)} models`}
                                </span>
                                <Button
                                    disabled={busy || unpicked === 0 || full}
                                    icon="plus"
                                    onClick={() => modelsPick(listed)}
                                    size="small"
                                    variant="ghost"
                                >
                                    Add all
                                </Button>
                            </Box>
                            {listed.length === 0 ? (
                                <span className="happy-agent-custom-provider__listing-empty">
                                    The endpoint listed no models. Type their names below.
                                </span>
                            ) : (
                                <ScrollArea className="happy-agent-custom-provider__listing-scroll">
                                    <Box className="happy-agent-custom-provider__listing-rows">
                                        {shown.map((model) => (
                                            <Box
                                                className="happy-agent-custom-provider__listing-row"
                                                data-happy-desktop-ui="happy-agent-custom-provider-listed-model"
                                                key={model.id}
                                            >
                                                <Checkbox
                                                    checked={present.has(model.id)}
                                                    disabled={
                                                        busy || (!present.has(model.id) && full)
                                                    }
                                                    label={model.id}
                                                    onChange={(checked) =>
                                                        checked
                                                            ? modelsPick([model])
                                                            : modelUnpick(model.id)
                                                    }
                                                />
                                                {model.contextWindow === undefined ? null : (
                                                    <span className="happy-agent-custom-provider__listing-meta">
                                                        {contextLabel(model.contextWindow)}
                                                    </span>
                                                )}
                                            </Box>
                                        ))}
                                        {shown.length === 0 ? (
                                            <span className="happy-agent-custom-provider__listing-empty">
                                                No model matches “{draft.filter.trim()}”.
                                            </span>
                                        ) : null}
                                    </Box>
                                </ScrollArea>
                            )}
                            {listed.length > LIMIT ? (
                                <span className="happy-agent-custom-provider__listing-note">
                                    {`A provider holds up to ${String(LIMIT)} models, so Add all stops at ${String(LIMIT)}.`}
                                </span>
                            ) : null}
                        </Box>
                    ) : null}
                    <Box
                        className="happy-agent-custom-provider__table"
                        data-happy-desktop-ui="happy-agent-custom-provider-models"
                    >
                        {draft.models.length > 0 ? (
                            <Box
                                className="happy-agent-custom-provider__model happy-agent-custom-provider__model--head"
                                data-happy-desktop-ui="happy-agent-custom-provider-model-head"
                            >
                                <span>Model name, sent exactly as typed</span>
                                <span>Display name</span>
                                <span>Context</span>
                            </Box>
                        ) : null}
                        {draft.models.map((model) => (
                            <Box
                                className="happy-agent-custom-provider__model"
                                data-happy-desktop-ui="happy-agent-custom-provider-model"
                                key={model.key}
                            >
                                <TextField
                                    aria-label="Model name, sent exactly as typed"
                                    disabled={busy}
                                    fullWidth
                                    onValueChange={(id) => modelUpdate(model.key, { id })}
                                    placeholder="e.g. moonshotai/Kimi-K3.1-Pro"
                                    value={model.id}
                                />
                                <TextField
                                    aria-label="Display name"
                                    disabled={busy}
                                    fullWidth
                                    onValueChange={(name) => modelUpdate(model.key, { name })}
                                    placeholder={model.id.trim() || "Shown in Happy"}
                                    value={model.name}
                                />
                                <TextField
                                    aria-label="Context window in tokens"
                                    disabled={busy}
                                    fullWidth
                                    onValueChange={(contextWindow) =>
                                        modelUpdate(model.key, { contextWindow })
                                    }
                                    placeholder="Tokens"
                                    value={model.contextWindow}
                                />
                                <Checkbox
                                    checked={model.images}
                                    disabled={busy}
                                    label="Images"
                                    onChange={(images) => modelUpdate(model.key, { images })}
                                />
                                <Button
                                    aria-label={`Remove ${model.id || "this model"}`}
                                    disabled={busy}
                                    icon="trash"
                                    onClick={() =>
                                        update({
                                            models: draft.models.filter(
                                                (entry) => entry.key !== model.key,
                                            ),
                                        })
                                    }
                                    size="small"
                                    variant="ghost"
                                />
                            </Box>
                        ))}
                    </Box>
                    <Box className="happy-agent-custom-provider__models-add">
                        <Button
                            disabled={busy || draft.models.length >= LIMIT}
                            icon="plus"
                            onClick={() =>
                                update({
                                    models: [
                                        ...draft.models,
                                        {
                                            key: draft.nextKey,
                                            id: "",
                                            name: "",
                                            contextWindow: "",
                                            images: false,
                                        },
                                    ],
                                    nextKey: draft.nextKey + 1,
                                })
                            }
                            size="small"
                            variant="secondary"
                        >
                            Add model
                        </Button>
                    </Box>
                </Box>
            </Box>
        </Modal>
    );
}
