import { t } from "happy-desktop-i18n";
import { happyAgentEndpointServerSame } from "happy-desktop-state";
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
import {
    HappyAgentProviderHeadersEditor,
    HappyAgentProviderSupportsImages,
    happyAgentProviderHeadersComplete,
    type HappyAgentProviderHeaderRow,
} from "./HappyAgentProviderConnectionFields";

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

/** The efforts a model may be marked as taking, lowest first. */
const EFFORTS = ["off", "minimal", "low", "medium", "high", "xhigh", "max"] as const;
export type HappyAgentCustomProviderEffortId = (typeof EFFORTS)[number];

export interface HappyAgentCustomProviderModelValues {
    readonly id: string;
    readonly name: string;
    /** Tokens; the server chooses one when absent. */
    readonly contextWindow: number | null;
    readonly images: boolean;
    /** What it can be asked for besides Auto; empty leaves only Auto. */
    readonly efforts: readonly HappyAgentCustomProviderEffortId[];
}

/** A team's own provider, as the dialog shows and sends it. */
export interface HappyAgentCustomProviderValues {
    readonly providerId: string;
    readonly name: string;
    readonly baseUrl: string;
    readonly protocol: HappyAgentCustomProviderProtocolId;
    readonly promptCacheKey: boolean;
    /** Whether GPT image requests may go to the endpoint; absent where it wasn't asked. */
    readonly supportsImages?: boolean;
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

function scopedTitle(scope: "private" | "team" | undefined, title: string): string {
    if (!scope) return title;
    const words = t().app.inference;
    return `${scope === "private" ? words.personal : words.team} · ${title}`;
}

export interface HappyAgentCustomProviderDialogProps {
    readonly scope?: "private" | "team";
    /** The provider being edited; absent while a new one is added. */
    readonly providerId?: string;
    /** What the server stores for the provider being edited, once read. */
    readonly values?: HappyAgentCustomProviderValues;
    /** Whether the provider being edited has a key; a base URL on another server asks for it again. */
    readonly keySaved?: boolean;
    /** Whether this server lets an OpenAI-compatible endpoint be said to make images. */
    readonly endpointImages?: boolean;
    readonly loading: boolean;
    readonly saving: boolean;
    readonly removing: boolean;
    /** Why reading, saving, or removing was refused. */
    readonly error?: string;
    /** Why the last test of the provider, as it is stored, failed. */
    readonly testFailed?: string;
    /** What a new provider starts with, such as the endpoint and key typed for a vendor's key. */
    readonly prefill?: { readonly baseUrl: string; readonly apiKey: string };
    /** The models the endpoint listed when last asked; absent until asked. */
    readonly endpointModels?: HappyAgentCustomProviderEndpointModels;
    /**
     * Asks the endpoint for its models with the base URL and key typed.
     * Editing, an empty key asks with the one the provider has; a base URL on
     * another server waits for a key.
     */
    onModelsLoad?: (baseUrl: string, apiKey: string) => void;
    onSave: (values: HappyAgentCustomProviderValues) => void;
    /**
     * Adds an endpoint that speaks Anthropic Messages as an Anthropic provider
     * of its own name, which serves every Claude model without a list. Absent
     * where the server takes none.
     */
    onAnthropicAdd?: (
        name: string,
        baseUrl: string,
        apiKey: string,
        headers: readonly HappyAgentProviderHeaderRow[],
    ) => void;
    onRemove?: () => void;
    onClose: () => void;
}

/**
 * Adds or edits a provider of the team's own: an endpoint that speaks a known
 * protocol, the models it serves, and the key it takes. A key is sent once and
 * never read back; editing without one keeps the key the endpoint has, until
 * the base URL names another server, which asks for it again.
 */
export function HappyAgentCustomProviderDialog(props: HappyAgentCustomProviderDialogProps) {
    const busy = props.saving || props.removing;
    const close = (): void => {
        if (!busy) props.onClose();
    };
    const words = t().settingsGeneral.customProvider;
    return (
        <ModalOverlay onDismiss={close}>
            {props.providerId !== undefined && props.values === undefined ? (
                <Modal
                    footer={
                        <Button onClick={close} variant="ghost">
                            {t().common.action.close}
                        </Button>
                    }
                    icon="globe"
                    onClose={close}
                    size="large"
                    title={scopedTitle(props.scope, words.editProvider)}
                >
                    <Box
                        className="happy-agent-custom-provider__form"
                        data-happy-desktop-ui="happy-agent-custom-provider"
                    >
                        {props.error ? (
                            <Banner tone="danger" title={words.unavailable}>
                                {props.error}
                            </Banner>
                        ) : (
                            <Box className="happy-agent-settings__pending">
                                <Spinner size={16} />
                                <span>{words.reading}</span>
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
    readonly efforts: readonly HappyAgentCustomProviderEffortId[];
}

interface Draft {
    readonly providerId: string;
    /** Whether the ID still follows the name, until the person types their own. */
    readonly providerIdFollows: boolean;
    readonly name: string;
    readonly baseUrl: string;
    readonly apiKey: string;
    readonly protocol: HappyAgentCustomProviderProtocolId;
    /** Headers added to every request, for a custom Anthropic provider alone. */
    readonly headers: readonly HappyAgentProviderHeaderRow[];
    readonly promptCacheKey: boolean;
    readonly supportsImages: boolean;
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
    const words = t().settingsGeneral.customProvider;
    return tokens >= 1_000_000 && tokens % 1_000_000 === 0
        ? words.contextMillions({ count: String(tokens / 1_000_000) })
        : words.contextThousands({ count: String(Math.round(tokens / 1000)) });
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
        values?.models ?? [{ id: "", name: "", contextWindow: null, images: false, efforts: [] }]
    ).map(
        (model, key): ModelDraft => ({
            key,
            id: model.id,
            name: model.name,
            contextWindow: model.contextWindow === null ? "" : String(model.contextWindow),
            images: model.images,
            efforts: model.efforts,
        }),
    );
    return {
        providerId: values?.providerId ?? "",
        providerIdFollows: values === undefined,
        name: values?.name ?? "",
        baseUrl: values?.baseUrl ?? prefill?.baseUrl ?? "",
        apiKey: values ? "" : (prefill?.apiKey ?? ""),
        protocol: values?.protocol ?? "openai_responses",
        headers: [],
        promptCacheKey: values?.promptCacheKey ?? false,
        supportsImages: values?.supportsImages ?? false,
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
function valuesOf(
    draft: Draft,
    endpointImages: boolean,
    personal: boolean,
    keyAgain: boolean,
): HappyAgentCustomProviderValues | string {
    const words = t().settingsGeneral.customProvider;
    const name = draft.name.trim();
    if (!name) return words.nameMissing;
    if (!personal && !PROVIDER_ID.test(draft.providerId)) return words.idInvalid;
    const baseUrl = draft.baseUrl.trim();
    if (!/^https:\/\/\S+$/u.test(baseUrl)) return words.urlInvalid;
    if (keyAgain && draft.apiKey.trim() === "")
        return t().settingsGeneral.connectionFields.keyAgain;
    if (draft.models.length === 0) return words.modelsMissing;
    if (draft.models.length > LIMIT)
        return words.tooMany({ limit: LIMIT, extra: draft.models.length - LIMIT });
    const seen = new Set<string>();
    const models: HappyAgentCustomProviderModelValues[] = [];
    for (const model of draft.models) {
        const id = model.id.trim();
        if (!id) return words.modelIdMissing;
        if (seen.has(id)) return words.listedTwice({ id });
        seen.add(id);
        const window = model.contextWindow.trim();
        const contextWindow = window === "" ? null : Number(window);
        if (contextWindow !== null && (!Number.isInteger(contextWindow) || contextWindow <= 0))
            return words.contextInvalid({ id });
        models.push({
            id,
            name: model.name.trim() || id,
            contextWindow,
            images: model.images,
            efforts: model.efforts,
        });
    }
    return {
        providerId: draft.providerId,
        name,
        baseUrl,
        protocol: draft.protocol,
        promptCacheKey: draft.protocol === "anthropic_messages" ? false : draft.promptCacheKey,
        // Left out for Anthropic Messages, where the server turns it off itself.
        ...(endpointImages && draft.protocol !== "anthropic_messages"
            ? { supportsImages: draft.supportsImages }
            : {}),
        models,
        ...(draft.apiKey.trim() ? { apiKey: draft.apiKey.trim() } : {}),
    };
}

function HappyAgentCustomProviderForm(props: HappyAgentCustomProviderDialogProps) {
    const [draft, setDraft] = useState<Draft>(() => draftOf(props.values, props.prefill));
    const editing = props.providerId !== undefined;
    const personal = props.scope === "private";
    const busy = props.saving || props.removing;
    const words = t().settingsGeneral.customProvider;
    const moved =
        props.values !== undefined &&
        !happyAgentEndpointServerSame(props.values.baseUrl, draft.baseUrl);
    const keyAgain = moved && props.keySaved === true;
    /* A custom Anthropic provider: a name, a URL and a key, and no models to list. */
    const anthropic =
        !editing && props.onAnthropicAdd !== undefined && draft.protocol === "anthropic_messages";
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
        if (anthropic) {
            const baseUrl = draft.baseUrl.trim();
            const name = draft.name.trim();
            if (!name) update({ invalid: words.nameMissing });
            else if (!/^https:\/\/\S+$/u.test(baseUrl)) update({ invalid: words.urlInvalid });
            else if (happyAgentProviderHeadersComplete(draft.headers))
                props.onAnthropicAdd?.(name, baseUrl, draft.apiKey.trim(), draft.headers);
            return;
        }
        const values = valuesOf(draft, props.endpointImages === true, personal, keyAgain);
        if (typeof values === "string") setDraft({ ...draft, invalid: values });
        else props.onSave(values);
    };
    const message = draft.invalid ?? props.error;
    /* The list can be asked for once the endpoint is named and, for a new
       provider or another server, its key is typed; otherwise the stored key stands in. */
    const listable =
        props.onModelsLoad !== undefined &&
        /^https:\/\/\S+$/u.test(draft.baseUrl.trim()) &&
        ((editing && !moved) || draft.apiKey.trim() !== "");
    const listing = props.endpointModels;
    const asked = askedOf(draft.baseUrl, draft.apiKey);
    const modelsLoad = (): void => {
        if (!listable || busy || listing?.status === "loading") return;
        setDraft({ ...draft, asked });
        props.onModelsLoad?.(draft.baseUrl.trim(), draft.apiKey.trim());
    };
    /** Asks once both are complete and the person leaves either field with something new. */
    const modelsLoadOnBlur = (): void => {
        if (!anthropic && draft.asked !== asked) modelsLoad();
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
                    efforts: [],
                }),
            );
        update({ models: [...kept, ...added], nextKey: draft.nextKey + added.length });
    };
    const modelUnpick = (id: string): void =>
        update({ models: draft.models.filter((model) => model.id.trim() !== id) });
    const unpicked = listed.filter((model) => !present.has(model.id)).length;
    const full = draft.models.filter((model) => !modelBlank(model)).length >= LIMIT;
    const protocolOffered = (protocol: HappyAgentCustomProviderProtocolId): boolean =>
        OFFERED.has(protocol) ||
        (protocol === "anthropic_messages" && !editing && props.onAnthropicAdd !== undefined);
    const protocolOptions = (
        Object.keys(
            HAPPY_AGENT_CUSTOM_PROVIDER_PROTOCOL_LABELS,
        ) as HappyAgentCustomProviderProtocolId[]
    )
        .filter((protocol) => !personal || protocolOffered(protocol))
        .map((protocol) => ({
            value: protocol,
            label: protocolOffered(protocol)
                ? HAPPY_AGENT_CUSTOM_PROVIDER_PROTOCOL_LABELS[protocol]
                : words.notServed({
                      protocol: HAPPY_AGENT_CUSTOM_PROVIDER_PROTOCOL_LABELS[protocol],
                  }),
            disabled: !protocolOffered(protocol) && protocol !== props.values?.protocol,
        }));
    const footer = draft.confirmingRemove ? (
        <>
            <span className="happy-agent-custom-provider__confirm">
                {words.removeConfirm({ name: props.values?.name ?? "" })}
            </span>
            <Button
                disabled={busy}
                onClick={() => update({ confirmingRemove: false })}
                variant="ghost"
            >
                {words.keep}
            </Button>
            <Button loading={props.removing} onClick={props.onRemove} variant="danger">
                {words.removeProvider}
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
                    {t().common.action.remove}
                </Button>
            ) : null}
            <Button disabled={busy} onClick={props.onClose} variant="ghost">
                {t().common.action.cancel}
            </Button>
            <Button
                disabled={
                    props.removing ||
                    (anthropic && !happyAgentProviderHeadersComplete(draft.headers))
                }
                loading={props.saving}
                onClick={submit}
            >
                {editing ? t().common.action.save : words.addProvider}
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
            title={scopedTitle(
                props.scope,
                editing
                    ? words.editNamed({ name: props.values?.name ?? words.providerFallback })
                    : words.addTitle,
            )}
        >
            <Box
                className="happy-agent-custom-provider__form"
                data-happy-desktop-ui="happy-agent-custom-provider"
            >
                {message ? (
                    <Banner
                        tone="danger"
                        title={editing ? t().common.state.notSaved : words.notAdded}
                    >
                        {message}
                    </Banner>
                ) : props.testFailed ? (
                    <Banner tone="danger">{props.testFailed}</Banner>
                ) : null}
                <Box className="happy-agent-custom-provider__pair">
                    <TextField
                        autoFocus={!editing}
                        disabled={busy}
                        fullWidth
                        label={t().common.word.name}
                        onValueChange={(name) =>
                            update(
                                !personal && draft.providerIdFollows
                                    ? { name, providerId: providerIdFrom(name) }
                                    : { name },
                            )
                        }
                        placeholder={words.namePlaceholder}
                        value={draft.name}
                    />
                    {anthropic || personal ? null : (
                        <TextField
                            disabled={busy || editing}
                            fullWidth
                            hint={editing ? words.cantChange : words.idHint}
                            label={words.providerId}
                            onValueChange={(providerId) =>
                                update({ providerId, providerIdFollows: false })
                            }
                            placeholder={words.idPlaceholder}
                            value={draft.providerId}
                        />
                    )}
                </Box>
                <TextField
                    disabled={busy}
                    fullWidth
                    hint={words.urlHint}
                    label={words.baseUrl}
                    onBlur={modelsLoadOnBlur}
                    onValueChange={(baseUrl) => update({ baseUrl })}
                    // eslint-disable-next-line happy-i18n/no-raw-text -- an example URL, the same in every language.
                    placeholder="https://llm.example.com/v1"
                    value={draft.baseUrl}
                />
                <TextField
                    autoComplete="off"
                    disabled={busy}
                    fullWidth
                    hint={
                        keyAgain
                            ? t().settingsGeneral.connectionFields.keyAgain
                            : editing
                              ? words.keyKeepHint
                              : words.keyHint
                    }
                    label={words.apiKey}
                    onBlur={modelsLoadOnBlur}
                    onValueChange={(apiKey) => update({ apiKey })}
                    // eslint-disable-next-line happy-i18n/no-raw-text -- the shape of an API key, the same in every language.
                    placeholder={editing && !keyAgain ? words.unchanged : "sk-…"}
                    type="password"
                    value={draft.apiKey}
                />
                <Select
                    disabled={busy}
                    fullWidth
                    hint={
                        anthropic
                            ? words.anthropicHint
                            : OFFERED.has(draft.protocol)
                              ? words.protocolHint
                              : words.protocolNotServedHint
                    }
                    label={words.protocol}
                    onValueChange={(protocol) =>
                        update({ protocol: protocol as HappyAgentCustomProviderProtocolId })
                    }
                    options={protocolOptions}
                    value={draft.protocol}
                />
                {anthropic ? (
                    <HappyAgentProviderHeadersEditor
                        disabled={busy}
                        onChange={(headers) => update({ headers })}
                        rows={draft.headers}
                    />
                ) : null}
                {draft.protocol === "anthropic_messages" ? null : (
                    <Checkbox
                        checked={draft.promptCacheKey}
                        disabled={busy}
                        label={words.promptCacheKey}
                        onChange={(promptCacheKey) => update({ promptCacheKey })}
                    />
                )}
                {props.endpointImages && draft.protocol !== "anthropic_messages" ? (
                    <HappyAgentProviderSupportsImages
                        checked={draft.supportsImages}
                        disabled={busy}
                        onChange={(supportsImages) => update({ supportsImages })}
                    />
                ) : null}
                {anthropic ? null : (
                    <Box className="happy-agent-custom-provider__models">
                        <Box className="happy-agent-custom-provider__models-head">
                            <Box className="happy-agent-custom-provider__models-heading">
                                <span className="happy-agent-custom-provider__models-title">
                                    {words.models}
                                </span>
                                <span className="happy-agent-custom-provider__models-note">
                                    {words.modelsNote}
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
                                    {words.loadModels}
                                </Button>
                            ) : null}
                        </Box>
                        {listing?.status === "loading" ? (
                            <Box
                                className="happy-agent-custom-provider__listing-pending"
                                data-happy-desktop-ui="happy-agent-custom-provider-listing"
                            >
                                <Spinner size={16} />
                                <span>{words.asking}</span>
                            </Box>
                        ) : listing?.status === "failed" ? (
                            <Banner tone="warning" title={words.noList}>
                                {words.listFailed({ message: listing.message })}
                            </Banner>
                        ) : listing?.status === "loaded" ? (
                            <Box
                                className="happy-agent-custom-provider__listing"
                                data-happy-desktop-ui="happy-agent-custom-provider-listing"
                            >
                                <Box className="happy-agent-custom-provider__listing-bar">
                                    {listed.length > FILTER_FROM ? (
                                        <TextField
                                            aria-label={words.filter}
                                            disabled={busy}
                                            leadingIcon="search"
                                            onValueChange={(value) => update({ filter: value })}
                                            placeholder={words.filter}
                                            size="small"
                                            value={draft.filter}
                                        />
                                    ) : null}
                                    <span className="happy-agent-custom-provider__listing-count">
                                        {words.serves({ count: listed.length })}
                                    </span>
                                    <Button
                                        disabled={busy || unpicked === 0 || full}
                                        icon="plus"
                                        onClick={() => modelsPick(listed)}
                                        size="small"
                                        variant="ghost"
                                    >
                                        {words.addAll}
                                    </Button>
                                </Box>
                                {listed.length === 0 ? (
                                    <span className="happy-agent-custom-provider__listing-empty">
                                        {words.listedNone}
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
                                                    {words.noMatch({ filter: draft.filter.trim() })}
                                                </span>
                                            ) : null}
                                        </Box>
                                    </ScrollArea>
                                )}
                                {listed.length > LIMIT ? (
                                    <span className="happy-agent-custom-provider__listing-note">
                                        {words.addAllLimit({ limit: LIMIT })}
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
                                    <span>{words.modelName}</span>
                                    <span>{words.displayName}</span>
                                    <span>{words.context}</span>
                                </Box>
                            ) : null}
                            {draft.models.map((model) => (
                                <Box
                                    className="happy-agent-custom-provider__model"
                                    data-happy-desktop-ui="happy-agent-custom-provider-model"
                                    key={model.key}
                                >
                                    <TextField
                                        aria-label={words.modelName}
                                        disabled={busy}
                                        fullWidth
                                        onValueChange={(id) => modelUpdate(model.key, { id })}
                                        placeholder={words.modelPlaceholder}
                                        value={model.id}
                                    />
                                    <TextField
                                        aria-label={words.displayName}
                                        disabled={busy}
                                        fullWidth
                                        onValueChange={(name) => modelUpdate(model.key, { name })}
                                        placeholder={model.id.trim() || words.shownInHappy}
                                        value={model.name}
                                    />
                                    <TextField
                                        aria-label={words.contextWindow}
                                        disabled={busy}
                                        fullWidth
                                        onValueChange={(contextWindow) =>
                                            modelUpdate(model.key, { contextWindow })
                                        }
                                        placeholder={words.tokens}
                                        value={model.contextWindow}
                                    />
                                    <Checkbox
                                        checked={model.images}
                                        disabled={busy}
                                        label={words.images}
                                        onChange={(images) => modelUpdate(model.key, { images })}
                                    />
                                    <Button
                                        aria-label={words.removeModel({
                                            name: model.id || words.thisModel,
                                        })}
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
                                    <Box
                                        aria-label={words.effortsOf({
                                            name: model.id.trim() || words.thisModel,
                                        })}
                                        className="happy-agent-custom-provider__efforts"
                                        data-happy-desktop-ui="happy-agent-custom-provider-efforts"
                                        role="group"
                                    >
                                        <span className="happy-agent-custom-provider__efforts-label">
                                            {words.efforts}
                                        </span>
                                        {EFFORTS.map((effort) => (
                                            <Checkbox
                                                checked={model.efforts.includes(effort)}
                                                disabled={busy}
                                                key={effort}
                                                label={t().desktop.thinking[effort]}
                                                onChange={(checked) =>
                                                    modelUpdate(model.key, {
                                                        efforts: EFFORTS.filter((entry) =>
                                                            entry === effort
                                                                ? checked
                                                                : model.efforts.includes(entry),
                                                        ),
                                                    })
                                                }
                                            />
                                        ))}
                                    </Box>
                                </Box>
                            ))}
                        </Box>
                        {draft.models.length > 0 ? (
                            <span className="happy-agent-custom-provider__models-note">
                                {words.effortsNote}
                            </span>
                        ) : null}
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
                                                efforts: [],
                                            },
                                        ],
                                        nextKey: draft.nextKey + 1,
                                    })
                                }
                                size="small"
                                variant="secondary"
                            >
                                {words.addModel}
                            </Button>
                        </Box>
                    </Box>
                )}
            </Box>
        </Modal>
    );
}
