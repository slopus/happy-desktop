import { t } from "happy-desktop-i18n";
import { happyAgentEndpointServerSame, happyAgentTunnelPathNormalize } from "happy-desktop-state";
import { useRef, useState } from "react";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { Checkbox } from "../../Checkbox";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { ScrollArea } from "../../Scrollbar";
import { SegmentedControl } from "../../SegmentedControl";
import { Select } from "../../Select";
import { Spinner } from "../../Spinner";
import { TextField } from "../../TextField";
import {
    HappyAgentProviderHeadersEditor,
    HappyAgentProviderSupportsImages,
    happyAgentProviderHeadersComplete,
    type HappyAgentProviderHeaderRow,
} from "./HappyAgentProviderConnectionFields";
import {
    HappyAgentTunnelEndpointPicker,
    happyAgentCustomProviderTestStep,
    happyAgentTunnelEndpointBar,
    happyAgentTunnelEndpointFind,
    happyAgentTunnelEndpointStep,
    type HappyAgentCustomProviderTestView,
    type HappyAgentTunnelEndpointChoice,
    type HappyAgentTunnelEndpoints,
} from "./HappyAgentTunnelEndpointPicker";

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
    /** Null for one that goes through a tunnel, whose address is its endpoint's. */
    readonly baseUrl: string | null;
    /** The tunnel endpoint it goes through; absent or null at a public address. */
    readonly tunnelRoute?:
        | (HappyAgentTunnelEndpointChoice & {
              /** The endpoint or its tunnel was removed, or the reader may not see it. */
              readonly unavailable?: boolean;
          })
        | null;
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

/** The saved keys of the provider being edited, by name. */
export type HappyAgentCustomProviderSavedKeys =
    | { readonly status: "loading" | "failed" }
    | { readonly status: "loaded"; readonly names: readonly string[] };

export interface HappyAgentCustomProviderDialogProps {
    readonly scope?: "private" | "team";
    /** The provider being edited; absent while a new one is added. */
    readonly providerId?: string;
    /** What the server stores for the provider being edited, once read. */
    readonly values?: HappyAgentCustomProviderValues;
    /** Whether the provider being edited has a key; another server asks for it again, and a tunnel endpoint has its own. */
    readonly keySaved?: boolean;
    /** The keys a move to a tunnel deletes, where the server keeps several: that move waits for them. */
    readonly savedKeys?: HappyAgentCustomProviderSavedKeys;
    /** Reads them again. */
    onSavedKeysLoad?: () => void;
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
    /**
     * The reader's tunnels. Absent where the server's providers can't go through
     * one, and where the form is opened without them: then nothing offers a
     * tunnel, and a provider that goes through one is only said to be.
     */
    readonly tunnelEndpoints?: HappyAgentTunnelEndpoints;
    /** Asks for the models behind a tunnel endpoint, with the endpoint's own key. */
    onTunnelModelsLoad?: (route: HappyAgentTunnelEndpointChoice) => void;
    /** The list shown is for an address the form no longer names. */
    onModelsClear?: () => void;
    /** The request run through the provider saved, shown in place of the form. */
    readonly test?: HappyAgentCustomProviderTestView;
    /** Runs one through the provider being edited, as it is saved. */
    onTest?: () => void;
    onTestClose?: () => void;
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
    const adding = props.tunnelEndpoints?.tunnelAdd?.stage;
    const busy =
        props.saving ||
        props.removing ||
        props.tunnelEndpoints?.endpointAdd?.creating === true ||
        (adding?.step === "naming" && adding.creating);
    const close = (): void => {
        if (!busy) props.onClose();
    };
    const words = t().settingsGeneral.customProvider;
    const elsewhere =
        props.providerId !== undefined &&
        props.values?.tunnelRoute &&
        props.tunnelEndpoints === undefined;
    return (
        <ModalOverlay onDismiss={close}>
            {elsewhere || (props.providerId !== undefined && props.values === undefined) ? (
                <Modal
                    footer={
                        <Button onClick={close} variant="ghost">
                            {t().common.action.close}
                        </Button>
                    }
                    icon="globe"
                    onClose={close}
                    size="large"
                    title={scopedTitle(
                        props.scope,
                        elsewhere
                            ? (props.values?.name ?? words.providerFallback)
                            : words.editProvider,
                    )}
                >
                    <Box
                        className="happy-agent-custom-provider__form"
                        data-happy-desktop-ui="happy-agent-custom-provider"
                    >
                        {elsewhere ? (
                            <span>
                                {t().settingsGeneral.tunnelEndpoint.changeInSettings({
                                    settings: t().app.palette.settings.providersTitle,
                                })}
                            </span>
                        ) : props.error ? (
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
    /** Where the model server is. */
    readonly where: "public" | "tunnel";
    /** The tunnel endpoint picked; empty before one is. */
    readonly secretId: string;
    /** Counts the person's choices of where it goes, so a late answer never makes one for them. */
    readonly choices: number;
    /** The API's base path behind it, as typed. */
    readonly path: string;
    /** Whether the person picked the protocol, rather than it being the usual one. */
    readonly protocolChosen: boolean;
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

/** What Ollama, vLLM and LM Studio all serve their API under. */
const TUNNEL_PATH = "/v1";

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
    const route = values?.tunnelRoute ?? undefined;
    return {
        where: route ? "tunnel" : "public",
        secretId: route?.secretId ?? "",
        choices: 0,
        path: route?.path ?? TUNNEL_PATH,
        protocolChosen: values !== undefined,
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
            ? {
                  asked: route
                      ? askedOf(route.secretId, route.path)
                      : askedOf(values.baseUrl ?? "", ""),
              }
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
    const tunnelled = draft.where === "tunnel";
    const baseUrl = draft.baseUrl.trim();
    const path = happyAgentTunnelPathNormalize(draft.path);
    if (tunnelled) {
        if (draft.secretId === "") return t().settingsGeneral.tunnelEndpoint.pick;
        if (path === undefined) return t().settingsGeneral.tunnelEndpoint.pathInvalid;
    } else {
        if (!/^https:\/\/\S+$/u.test(baseUrl)) return words.urlInvalid;
        if (keyAgain && draft.apiKey.trim() === "")
            return t().settingsGeneral.connectionFields.keyAgain;
    }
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
        // Left out, the server takes a size few servers at home run a model with.
        if (tunnelled && contextWindow === null)
            return t().settingsGeneral.tunnelEndpoint.contextMissing({ id });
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
        baseUrl: tunnelled ? null : baseUrl,
        ...(tunnelled ? { tunnelRoute: { secretId: draft.secretId, path: path ?? "" } } : {}),
        protocol: draft.protocol,
        promptCacheKey: draft.protocol === "anthropic_messages" ? false : draft.promptCacheKey,
        // Left out for Anthropic Messages, where the server turns it off itself.
        ...(!tunnelled && endpointImages && draft.protocol !== "anthropic_messages"
            ? { supportsImages: draft.supportsImages }
            : {}),
        models,
        ...(!tunnelled && draft.apiKey.trim() ? { apiKey: draft.apiKey.trim() } : {}),
    };
}

/**
 * Brings why a save was refused into view as it appears: Save is pressed from
 * anywhere in a long form, and the message stands at its top. One function for
 * every render, so that typing under a message never scrolls back to it.
 */
function messageShow(node: HTMLDivElement | null): void {
    node?.scrollIntoView({ block: "nearest" });
}

function HappyAgentCustomProviderForm(props: HappyAgentCustomProviderDialogProps) {
    const [draft, setDraft] = useState<Draft>(() => draftOf(props.values, props.prefill));
    const [wasSaving, setWasSaving] = useState(props.saving);
    if (wasSaving !== props.saving) {
        setWasSaving(props.saving);
        // Saved through a tunnel, the form goes on; what was typed for a public address goes.
        if (!props.saving && props.error === undefined && props.values?.tunnelRoute)
            setDraft({ ...draft, apiKey: "", headers: [] });
    }
    const editing = props.providerId !== undefined;
    const personal = props.scope === "private";
    const busy = props.saving || props.removing;
    const words = t().settingsGeneral.customProvider;
    const tunnelWords = t().settingsGeneral.tunnelEndpoint;
    const endpoints = props.tunnelEndpoints;
    const tunnelled = draft.where === "tunnel";
    const storedRoute = props.values?.tunnelRoute ?? undefined;
    /** Being moved from a tunnel to a public address, whose key is typed here if it needs one. */
    const leavingTunnel = editing && storedRoute !== undefined && !tunnelled;
    /** No longer on the server the stored key goes to: a tunnel endpoint is always another one. */
    const moved =
        props.values !== undefined &&
        (tunnelled ||
            storedRoute !== undefined ||
            !happyAgentEndpointServerSame(props.values.baseUrl ?? "", draft.baseUrl));
    /** A tunnel endpoint has its own key, so only another public address asks for it here. */
    const keyAgain = moved && !tunnelled && storedRoute === undefined && props.keySaved === true;
    const toTunnel = editing && tunnelled && storedRoute === undefined;
    /** The move can't be saved before the keys it deletes are shown. */
    const keysUnknown =
        toTunnel && props.savedKeys !== undefined && props.savedKeys.status !== "loaded";
    /** The keys a move to a tunnel deletes, as the form stands; one that has no name here is "". */
    const keysDeleted: readonly string[] = !toTunnel
        ? []
        : props.savedKeys === undefined
          ? props.keySaved === true
              ? [""]
              : []
          : props.savedKeys.status === "loaded"
            ? props.savedKeys.names
            : [];
    /** The key stored stays with the provider as the form stands. */
    const keyKept = editing && !moved;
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
        if (busy || keysUnknown) return;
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
        const refused = typeof values === "string" ? values : endpointRefused();
        if (refused !== undefined) setDraft({ ...draft, invalid: refused });
        else if (typeof values !== "string") {
            // What the form said before would hide why the server refuses this one,
            // and what is saved is settled.
            update({ choices: draft.choices + 1 });
            props.onSave({ ...values, providerId: props.providerId ?? values.providerId });
        }
    };
    /** Why the endpoint picked can't be saved, as far as the list read says. */
    const endpointRefused = (): string | undefined => {
        if (!tunnelled || !endpoints || endpoints.loading || endpoints.error) return undefined;
        const picked = happyAgentTunnelEndpointFind(endpoints.tunnels, draft.secretId);
        if (!picked) return tunnelWords.pick;
        switch (happyAgentTunnelEndpointBar(picked.route, !personal)) {
            case "models":
                return tunnelWords.modelsOffPicked;
            case "personal":
                return tunnelWords.personalOnly;
            case undefined:
                return undefined;
        }
    };
    const message = draft.invalid ?? props.error;
    /* The list can be asked for once the endpoint is named and, for a new
       provider or another server, its key is typed; otherwise the stored key stands in. */
    const path = happyAgentTunnelPathNormalize(draft.path);
    const listable = tunnelled
        ? props.onTunnelModelsLoad !== undefined && draft.secretId !== "" && path !== undefined
        : props.onModelsLoad !== undefined &&
          /^https:\/\/\S+$/u.test(draft.baseUrl.trim()) &&
          (keyKept || leavingTunnel || draft.apiKey.trim() !== "");
    const listing = props.endpointModels;
    const asked = tunnelled
        ? askedOf(draft.secretId, path ?? draft.path)
        : askedOf(draft.baseUrl, draft.apiKey);
    const modelsLoad = (): void => {
        if (!listable || busy || listing?.status === "loading") return;
        setDraft({ ...draft, asked });
        if (tunnelled) props.onTunnelModelsLoad?.({ secretId: draft.secretId, path: path ?? "" });
        else props.onModelsLoad?.(draft.baseUrl.trim(), draft.apiKey.trim());
    };
    /** Goes through this endpoint from now on, and asks it for its models at once. */
    const endpointPick = (secretId: string, typedPath: string): void => {
        const next = happyAgentTunnelPathNormalize(typedPath);
        setDraft(({ invalid: _cleared, ...current }) => ({
            ...current,
            secretId,
            choices: current.choices + 1,
            path: typedPath,
            ...(next === undefined ? {} : { asked: askedOf(secretId, next) }),
        }));
        if (next !== undefined) props.onTunnelModelsLoad?.({ secretId, path: next });
    };
    /** The form as it is on screen now, for an answer that comes later; absent once it is gone. */
    const shown = useRef<{ readonly choices: number; readonly pick: (secretId: string) => void }>(
        undefined,
    );
    /** Goes through an endpoint once models may use it, unless another choice came first. */
    const modelsAllow = (tunnelId: string, wanted: string): void => {
        // Asking for this one is a choice too: an earlier answer still out is not followed.
        const choices = draft.choices + 1;
        update({ choices });
        void endpoints?.onModelsAllow(tunnelId, wanted).then((allowed) => {
            if (allowed && shown.current?.choices === choices) shown.current.pick(wanted);
        });
    };
    const whereChange = (where: Draft["where"]): void => {
        if (where === draft.where) return;
        const { asked: _asked, invalid: _cleared, ...rest } = draft;
        // Servers at home speak Chat Completions, and none is offered as Anthropic's.
        const protocol =
            where === "tunnel" && (!draft.protocolChosen || draft.protocol === "anthropic_messages")
                ? "openai_chat"
                : draft.protocol;
        setDraft({
            ...rest,
            where,
            choices: draft.choices + 1,
            protocol,
            // The key field starts empty.
            ...(where === "public" && storedRoute ? { apiKey: "" } : {}),
        });
        props.onModelsClear?.();
    };
    /** Asks once both are complete and the person leaves either field with something new. */
    const modelsLoadOnBlur = (): void => {
        // Left empty, the key may still be on its way: only the button asks without one.
        if (leavingTunnel && draft.apiKey.trim() === "") return;
        if (!anthropic && draft.asked !== asked) modelsLoad();
    };
    const listed = listing?.status === "loaded" ? listing.models : [];
    const filter = draft.filter.trim().toLowerCase();
    const matching =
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
        (!tunnelled &&
            protocol === "anthropic_messages" &&
            !editing &&
            props.onAnthropicAdd !== undefined);
    const protocolOptions = (
        Object.keys(
            HAPPY_AGENT_CUSTOM_PROVIDER_PROTOCOL_LABELS,
        ) as HappyAgentCustomProviderProtocolId[]
    )
        .filter((protocol) => (!personal && !tunnelled) || protocolOffered(protocol))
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
                    keysUnknown ||
                    (anthropic && !happyAgentProviderHeadersComplete(draft.headers))
                }
                loading={props.saving}
                onClick={submit}
            >
                {editing ? t().common.action.save : words.addProvider}
            </Button>
        </>
    );
    const step = props.test
        ? happyAgentCustomProviderTestStep({
              test: props.test,
              name: props.values?.name ?? draft.name.trim(),
              model: props.values?.models[0]?.id ?? "",
              onTest: () => props.onTest?.(),
              onBack: () => props.onTestClose?.(),
              onClose: props.onClose,
          })
        : tunnelled && endpoints
          ? happyAgentTunnelEndpointStep(endpoints, (choice) =>
                // A path typed with the address is the API's; without one the usual stays.
                endpointPick(choice.secretId, choice.path || draft.path),
            )
          : undefined;
    if (step) return <Modal {...step} frame="anchored" onClose={props.onClose} size="large" />;
    // The ID is left out: a personal provider's comes from the server, never the form.
    const savedForm = (form: Draft): string => {
        const values = valuesOf(form, props.endpointImages === true, personal, false);
        return JSON.stringify(
            typeof values === "string" ? values : { ...values, providerId: undefined },
        );
    };
    /** The test runs what is saved, so what is typed since has to be saved first. */
    const unsaved = savedForm(draft) !== savedForm(draftOf(props.values, undefined));
    const contextUnstated =
        tunnelled &&
        (listing?.status === "failed" ||
            (listing?.status === "loaded" &&
                listed.some((model) => model.contextWindow === undefined)));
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
                ref={(node) => {
                    shown.current = node
                        ? {
                              choices: draft.choices,
                              pick: (secretId) => endpointPick(secretId, draft.path),
                          }
                        : undefined;
                }}
            >
                {message ? (
                    <div key={message} ref={messageShow}>
                        <Banner
                            tone="danger"
                            title={editing ? t().common.state.notSaved : words.notAdded}
                        >
                            {message}
                        </Banner>
                    </div>
                ) : props.testFailed ? (
                    <Banner tone="danger">{props.testFailed}</Banner>
                ) : null}
                {endpoints ? (
                    <Box className="happy-agent-custom-provider__where">
                        <SegmentedControl
                            aria-label={tunnelWords.where}
                            disabled={busy}
                            onChange={(value) =>
                                whereChange(value === "tunnel" ? "tunnel" : "public")
                            }
                            segments={[
                                { value: "public", label: tunnelWords.publicAddress },
                                { value: "tunnel", label: tunnelWords.throughTunnel },
                            ]}
                            size="small"
                            value={draft.where}
                        />
                        {tunnelled ? (
                            <span className="happy-agent-custom-provider__models-note">
                                {tunnelWords.throughHint}
                            </span>
                        ) : null}
                        {keysUnknown ? (
                            <Banner
                                tone="warning"
                                {...(props.savedKeys?.status === "failed" && props.onSavedKeysLoad
                                    ? {
                                          action: {
                                              label: t().common.action.tryAgain,
                                              onClick: props.onSavedKeysLoad,
                                          },
                                      }
                                    : {})}
                            >
                                {props.savedKeys?.status === "failed"
                                    ? tunnelWords.keysUnread
                                    : tunnelWords.keysReading}
                            </Banner>
                        ) : keysDeleted.length > 0 ? (
                            <Banner tone="warning">
                                {keysDeleted.length === 1
                                    ? tunnelWords.keyDeleted
                                    : tunnelWords.keysDeleted({
                                          keys: keysDeleted.join(", "),
                                      })}
                            </Banner>
                        ) : null}
                    </Box>
                ) : null}
                <Box className="happy-agent-custom-provider__pair">
                    <TextField
                        autoFocus={!editing && draft.name === ""}
                        disabled={busy}
                        fullWidth
                        label={t().common.word.name}
                        onValueChange={(name) =>
                            update(
                                !personal && !editing && draft.providerIdFollows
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
                {tunnelled ? (
                    <>
                        {endpoints ? (
                            <HappyAgentTunnelEndpointPicker
                                disabled={busy}
                                endpoints={endpoints}
                                onModelsAllow={modelsAllow}
                                onPick={(secretId) => endpointPick(secretId, draft.path)}
                                secretId={draft.secretId}
                                team={!personal}
                                unavailable={
                                    storedRoute?.unavailable === true &&
                                    storedRoute.secretId === draft.secretId
                                }
                            />
                        ) : null}
                        <TextField
                            disabled={busy}
                            fullWidth
                            hint={tunnelWords.pathHint}
                            label={tunnelWords.path}
                            onBlur={modelsLoadOnBlur}
                            onValueChange={(value) => update({ path: value })}
                            placeholder={TUNNEL_PATH}
                            value={draft.path}
                        />
                    </>
                ) : (
                    <>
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
                                leavingTunnel
                                    ? tunnelWords.keyNotCopied
                                    : keyAgain
                                      ? t().settingsGeneral.connectionFields.keyAgain
                                      : keyKept
                                        ? words.keyKeepHint
                                        : words.keyHint
                            }
                            label={words.apiKey}
                            onBlur={modelsLoadOnBlur}
                            onValueChange={(apiKey) => update({ apiKey })}
                            // eslint-disable-next-line happy-i18n/no-raw-text -- the shape of an API key, the same in every language.
                            placeholder={keyKept ? words.unchanged : "sk-…"}
                            type="password"
                            value={draft.apiKey}
                        />
                    </>
                )}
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
                        update({
                            protocol: protocol as HappyAgentCustomProviderProtocolId,
                            protocolChosen: true,
                        })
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
                {!tunnelled && props.endpointImages && draft.protocol !== "anthropic_messages" ? (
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
                            {(tunnelled ? props.onTunnelModelsLoad : props.onModelsLoad) ? (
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
                                            {matching.map((model) => (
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
                                            {matching.length === 0 ? (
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
                        {contextUnstated ? (
                            <span className="happy-agent-custom-provider__models-note">
                                {tunnelWords.contextNote}
                            </span>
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
                {storedRoute && props.onTest ? (
                    <Box className="happy-agent-custom-provider__test">
                        <Button
                            disabled={busy || unsaved}
                            icon="play"
                            onClick={props.onTest}
                            size="small"
                            variant="secondary"
                        >
                            {tunnelWords.testConnection}
                        </Button>
                        <span className="happy-agent-custom-provider__models-note">
                            {unsaved
                                ? tunnelWords.testUnsaved
                                : tunnelWords.testHint({
                                      model: props.values?.models[0]?.id ?? "",
                                  })}
                        </span>
                    </Box>
                ) : null}
            </Box>
        </Modal>
    );
}
