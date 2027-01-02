import { use, useState, type ReactNode } from "react";
import type {
    HappyAgentPlugin,
    HappyAgentPluginAuthMethod,
    HappyAgentPluginGuide,
    HappyAgentPluginInstallation,
    HappyAgentPluginToolGroup,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { Button } from "../../Button";
import { CopyButton } from "../../CopyButton";
import { MarkdownDocument } from "../../MarkdownDocument";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { SecretValueField } from "../../SecretValueField";
import { SetupActivityContext } from "../../SetupActivity";
import { Switch } from "../../Switch";
import { TextField } from "../../TextField";
import {
    pluginPickableMethods,
    type HappyAgentPluginSetupOutcome,
    type HappyAgentPluginSetupRefusal,
} from "./HappyAgentPluginPage";
import {
    PluginMark,
    pluginInstallationTitle,
    usePluginAct,
    usePluginSetupActivity,
} from "./pluginPresentation";
import {
    PluginEndpointField,
    usePluginForm,
    type HappyAgentPluginFormSource,
    type PluginForm,
} from "./pluginForm";
import { PluginToolGroupGlyph } from "./PluginToolGroupGlyph";

export interface PluginConfigureDialogProps {
    readonly plugin: HappyAgentPlugin;
    readonly installation: HappyAgentPluginInstallation;
    /** Whether the reader may set agents' tools; without, step 3 is not shown. */
    readonly manage: boolean;
    readonly onClose: () => void;
    readonly onConfigure: (
        installationId: string,
        methodId: string,
        values: ReadonlyMap<string, string>,
    ) => Promise<HappyAgentPluginSetupOutcome>;
    readonly onConnect: (installationId: string, methodId: string) => Promise<unknown>;
    /**
     * Starts an OAuth sign-in and answers its address instead of opening it,
     * to finish in a browser of the person's choosing. Absent, only
     * `onConnect` is offered.
     */
    readonly onConnectLink?: (installationId: string, methodId: string) => Promise<string>;
    readonly onDisconnect: (installationId: string) => Promise<unknown>;
    readonly onDefaultToolGroupsChange?: (
        installationId: string,
        groupIds: readonly string[],
    ) => Promise<unknown>;
    /** Opens a guide's link in the person's browser. */
    readonly onLinkOpen?: (url: string) => void;
    /** What the form offers and is filled in with now; absent, it starts blank and is typed. */
    readonly formSource?: HappyAgentPluginFormSource;
}

/** The tallest the dialog's flow gets, so its header holds while steps change. */
const ANCHOR_HEIGHT = 680;

/**
 * Sets one installation up: (1) how it signs in, (2) connecting or pasting
 * what that method asks for, (3) which tool groups agents get. A method that
 * comes with a setup guide widens the dialog and reads the guide beside the
 * form.
 */
export function PluginConfigureDialog(props: PluginConfigureDialogProps) {
    const { plugin, installation } = props;
    const activity = use(SetupActivityContext);
    const { accepted, mounted } = usePluginSetupActivity(installation);
    const close = () => {
        activity?.plugin("closed");
        props.onClose();
    };
    const store = plugin.store;
    const methods = plugin.authMethods;
    const pickable = pluginPickableMethods(methods);
    const methodStore = (id: string) => store?.methods.find((entry) => entry.id === id);
    const [methodId, setMethodId] = useState(
        () =>
            // A sign-in that continues a form is shown first only once it is signed in.
            ((installation.status === "active" ? methods : pickable).some(
                (method) => method.id === installation.authMethod,
            )
                ? installation.authMethod
                : undefined) ??
            pickable.find((method) => methodStore(method.id)?.recommended)?.id ??
            pickable[0]?.id ??
            "",
    );
    const method = methods.find((entry) => entry.id === methodId);
    /** The form this sign-in continues, once saving it asked for the sign-in. */
    const continues = method?.type === "oauth" ? method.after : undefined;
    const [values, setValues] = useState<ReadonlyMap<string, string>>(new Map());
    const [refusal, setRefusal] = useState<HappyAgentPluginSetupRefusal>();
    // What the form asks for next, by field key, once saving it went on.
    const [nextStep, setNextStep] = useState<ReadonlyMap<string, string>>(new Map());
    // The sign-in's address, once asked for, and the method it signs in with.
    const [link, setLink] = useState<{ readonly methodId: string; readonly url: string }>();
    const act = usePluginAct();
    const disconnect = usePluginAct();
    const groups = store?.toolGroups ?? [];
    const groupsShown =
        props.manage &&
        installation.defaultTools !== null &&
        groups.length > 0 &&
        props.onDefaultToolGroupsChange !== undefined;
    // A set-up form opened again, to change a part of it.
    const [editing, setEditing] = useState(false);
    const connected =
        installation.status === "active" &&
        installation.authMethod !== null &&
        installation.authMethod === method?.id;
    const signedIn = connected && !editing;
    const guide = method ? (methodStore(method.id)?.setupGuide ?? null) : null;
    const saves = method?.type === "fields" && !signedIn;
    const form = usePluginForm({
        source: props.formSource,
        installation,
        method,
        open: saves,
        typed: values,
    });
    const { missing, picksOnly } = form;
    const save = () =>
        void act.run(async () => {
            if (method?.type !== "fields") return;
            const outcome = await props
                .onConfigure(installation.id, method.id, form.submitted)
                .catch((error: unknown) => {
                    // A failure of the whole form is not about the field refused before.
                    setRefusal(undefined);
                    throw error;
                });
            if (outcome && "signInMethodId" in outcome) {
                setRefusal(undefined);
                setNextStep(new Map());
                setMethodId(outcome.signInMethodId);
                return;
            }
            // The form goes on: keep what is typed, and say under each field what comes next.
            if (outcome && "nextStep" in outcome) {
                setRefusal(undefined);
                setNextStep(outcome.nextStep);
                return;
            }
            setRefusal(outcome);
            setNextStep(new Map());
            if (!outcome) {
                accepted(method.id);
                setValues(new Map());
                setEditing(false);
            }
        });
    const connect = () =>
        void act.run(async () => {
            if (method?.type !== "oauth") return;
            activity?.plugin("oauth_browser");
            await props.onConnect(installation.id, method.id);
            accepted(method.id);
        });
    const words = t().content.plugins;
    const { onConnectLink } = props;
    const anotherBrowser =
        method?.type === "oauth" && onConnectLink ? (
            <Button
                disabled={act.pending}
                onClick={() =>
                    void act.run(async () => {
                        activity?.plugin("oauth_link");
                        setLink(undefined);
                        const url = await onConnectLink(installation.id, method.id);
                        accepted(method.id);
                        setLink({ methodId: method.id, url });
                    })
                }
                size="small"
                variant="secondary"
            >
                {words.useAnotherBrowser}
            </Button>
        ) : null;
    let step = 0;
    const heading = (title: string) => (
        <h3 className="happy-plugin-configure__step-title">
            {words.step({ number: ++step, title })}
        </h3>
    );
    const groupsOn = installation.defaultToolGroups.filter((group) => group.state !== "off");
    const steps = (
        <div className="happy-plugin-configure__form" ref={mounted}>
            {pickable.length > 1 && continues === undefined ? (
                <section className="happy-plugin-configure__step">
                    {heading(words.howItSignsIn)}
                    <div
                        aria-label={words.howItSignsIn}
                        className="happy-plugin-configure__methods"
                        data-stacked={guide ? "" : undefined}
                        role="radiogroup"
                    >
                        {pickable.map((entry) => {
                            const about = methodStore(entry.id);
                            return (
                                <button
                                    aria-checked={entry.id === methodId}
                                    className="happy-plugin-configure__method"
                                    key={entry.id}
                                    onClick={() => {
                                        if (entry.id !== methodId)
                                            activity?.plugin(
                                                entry.type === "fields"
                                                    ? "fields_selected"
                                                    : "oauth_selected",
                                            );
                                        setMethodId(entry.id);
                                        setRefusal(undefined);
                                        setNextStep(new Map());
                                        act.errorClear();
                                    }}
                                    role="radio"
                                    type="button"
                                >
                                    <span
                                        aria-hidden="true"
                                        className="happy-plugin-configure__radio"
                                    />
                                    <span className="happy-plugin-configure__method-text">
                                        <span className="happy-plugin-configure__method-name">
                                            {entry.label}
                                            {about?.recommended ? (
                                                <span className="happy-plugin-configure__tag">
                                                    {words.recommended}
                                                </span>
                                            ) : null}
                                        </span>
                                        {about?.summary ? (
                                            <span className="happy-plugin-configure__method-summary">
                                                {about.summary}
                                            </span>
                                        ) : null}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </section>
            ) : null}
            {method ? (
                <section className="happy-plugin-configure__step">
                    {heading(
                        signedIn
                            ? words.connected
                            : continues !== undefined
                              ? t().common.action.signIn
                              : method.type === "oauth"
                                ? t().common.action.connect
                                : picksOnly
                                  ? words.endpoint.choose
                                  : method.fields.length === 1
                                    ? words.pasteYour({
                                          field: method.fields[0]!.label.toLowerCase(),
                                      })
                                    : words.fillIn,
                    )}
                    {signedIn ? (
                        <ConnectBox
                            action={
                                <span className="happy-plugin-configure__connect-actions">
                                    {form.hasEndpoint ? (
                                        <Button
                                            disabled={disconnect.pending}
                                            onClick={() => {
                                                setValues(new Map());
                                                setRefusal(undefined);
                                                setNextStep(new Map());
                                                setEditing(true);
                                            }}
                                            size="small"
                                            variant="secondary"
                                        >
                                            {t().common.action.edit}
                                        </Button>
                                    ) : null}
                                    <Button
                                        loading={disconnect.pending}
                                        onClick={() =>
                                            void disconnect.run(() =>
                                                props.onDisconnect(installation.id),
                                            )
                                        }
                                        size="small"
                                        variant="secondary"
                                    >
                                        {t().common.action.signOut}
                                    </Button>
                                </span>
                            }
                            detail={
                                form.hasEndpoint
                                    ? words.endpoint.connectedDetail
                                    : words.connectedDetail
                            }
                            plugin={plugin}
                            title={words.signedInWith({ method: method.label })}
                        />
                    ) : continues !== undefined ? (
                        <ConnectBox
                            action={
                                <span className="happy-plugin-configure__connect-actions">
                                    <Button
                                        disabled={act.pending}
                                        onClick={() => {
                                            setMethodId(continues);
                                            act.errorClear();
                                        }}
                                        size="small"
                                        variant="ghost"
                                    >
                                        {t().common.action.back}
                                    </Button>
                                    {anotherBrowser}
                                    <Button
                                        loading={act.pending}
                                        onClick={connect}
                                        size="small"
                                        trailingIcon="open-external"
                                        variant="primary"
                                    >
                                        {t().common.action.signIn}
                                    </Button>
                                </span>
                            }
                            detail={words.savedSignIn}
                            plugin={plugin}
                            title={method.label}
                        />
                    ) : method.type === "oauth" ? (
                        <ConnectBox
                            action={
                                <span className="happy-plugin-configure__connect-actions">
                                    {anotherBrowser}
                                    <Button
                                        loading={act.pending}
                                        onClick={connect}
                                        size="small"
                                        trailingIcon="open-external"
                                        variant="primary"
                                    >
                                        {t().common.action.connect}
                                    </Button>
                                </span>
                            }
                            detail={words.opensInBrowserDone({ method: method.label })}
                            plugin={plugin}
                            title={words.connectWith({ method: method.label })}
                        />
                    ) : (
                        <MethodFields
                            form={form}
                            method={method}
                            source={props.formSource}
                            nextStep={nextStep}
                            onSubmit={() => {
                                if (!missing && !form.waiting) save();
                            }}
                            onValueChange={(key, value) =>
                                setValues((current) => new Map(current).set(key, value))
                            }
                            onEndpointPick={(key, value) => {
                                setValues((current) => new Map(current).set(key, value));
                                // What was said about the endpoint before is not about this one.
                                setRefusal((current) =>
                                    current?.fields.has(key)
                                        ? {
                                              ...current,
                                              fields: new Map(current.fields).set(key, ""),
                                          }
                                        : current,
                                );
                            }}
                            refusal={refusal}
                            missingHint={
                                !missing
                                    ? undefined
                                    : form.endpointMissing
                                      ? words.endpoint.saveOnce
                                      : method.fields.length === 1
                                        ? words.saveOnceOne({
                                              field: method.fields[0]!.label.toLowerCase(),
                                          })
                                        : words.saveOnceDetails
                            }
                            guideHint={guide ? words.followGuide : undefined}
                        />
                    )}
                    {link && !signedIn && link.methodId === method.id ? (
                        <SignInLink url={link.url} />
                    ) : null}
                    {act.error || disconnect.error || (refusal && refusal.fields.size === 0) ? (
                        <p className="happy-plugin-configure__error">
                            {act.error ?? disconnect.error ?? refusal?.message}
                        </p>
                    ) : null}
                </section>
            ) : null}
            {groupsShown ? (
                <section className="happy-plugin-configure__step">
                    {heading(words.whatAgentsMayDo)}
                    <ToolGroupSwitches
                        groups={groups}
                        installation={installation}
                        onChange={(ids) =>
                            props.onDefaultToolGroupsChange?.(installation.id, ids) ??
                            Promise.resolve()
                        }
                    />
                </section>
            ) : null}
        </div>
    );
    return (
        <ModalOverlay onDismiss={close}>
            <Modal
                anchorHeight={ANCHOR_HEIGHT}
                busy={act.pending}
                className={[
                    "happy-plugin-configure",
                    guide ? "happy-plugin-configure--guide" : undefined,
                ]
                    .filter(Boolean)
                    .join(" ")}
                footer={
                    <>
                        {groupsShown ? (
                            <span className="happy-plugin-configure__summary">
                                {words.groupsOn({ on: groupsOn.length, count: groups.length })}
                            </span>
                        ) : null}
                        {connected && editing ? (
                            <Button
                                disabled={act.pending}
                                onClick={() => {
                                    setEditing(false);
                                    setValues(new Map());
                                    setRefusal(undefined);
                                    act.errorClear();
                                }}
                                variant="ghost"
                            >
                                {t().common.action.cancel}
                            </Button>
                        ) : null}
                        {saves ? (
                            <Button
                                disabled={missing || form.waiting}
                                loading={act.pending}
                                onClick={save}
                                {...(form.endpointMissing
                                    ? { title: words.endpoint.chooseToSave }
                                    : missing && method.fields.length === 1
                                      ? {
                                            title: words.pasteToSave({
                                                field: method.fields[0]!.label.toLowerCase(),
                                            }),
                                        }
                                      : missing
                                        ? { title: words.fillRequired }
                                        : {})}
                                variant="primary"
                            >
                                {t().common.action.save}
                            </Button>
                        ) : (
                            <Button onClick={close} variant="primary">
                                {t().common.action.done}
                            </Button>
                        )}
                    </>
                }
                frame="anchored"
                leading={<PluginMark image={plugin.image} size="dialog" />}
                onClose={close}
                size="large"
                description={
                    installation.kind === "feature"
                        ? words.configureFeature
                        : installation.owner === "me"
                          ? words.configureMine
                          : words.configureTeam
                }
                title={words.setUpTitle({ name: pluginInstallationTitle(installation) })}
            >
                {guide ? (
                    <div className="happy-plugin-configure__split">
                        {steps}
                        <SetupGuide guide={guide} onLinkOpen={props.onLinkOpen} />
                    </div>
                ) : (
                    steps
                )}
            </Modal>
        </ModalOverlay>
    );
}

/**
 * The address of a sign-in just started, to open in any browser. The server
 * finishes it wherever it is opened, and the dialog then shows it connected.
 */
function SignInLink(props: { readonly url: string }) {
    const words = t().content.plugins;
    return (
        <div className="happy-plugin-configure__link" data-happy-desktop-ui="plugin-sign-in-link">
            <span className="happy-plugin-configure__link-row">
                <TextField
                    aria-label={words.signInLink}
                    className="happy-plugin-configure__link-field"
                    fullWidth
                    readOnly
                    size="small"
                    value={props.url}
                />
                <CopyButton
                    caption={t().common.action.copyLink}
                    copiedCaption={t().common.state.copied}
                    label={words.signInLink}
                    text={props.url}
                />
            </span>
            <p className="happy-plugin-configure__connect-detail happy-plugin-configure__link-hint">
                {words.signInLinkHint}
            </p>
        </div>
    );
}

/** One line of what connecting does, and the button that does it: an unfilled frame. */
function ConnectBox(props: {
    readonly plugin: HappyAgentPlugin;
    readonly title: string;
    readonly detail: string;
    readonly action: ReactNode;
}) {
    return (
        <div className="happy-plugin-configure__connect">
            <PluginMark image={props.plugin.image} size="dialog" />
            <span className="happy-plugin-configure__connect-text">
                <span className="happy-plugin-configure__connect-title">{props.title}</span>
                <span className="happy-plugin-configure__connect-detail">{props.detail}</span>
            </span>
            {props.action}
        </div>
    );
}

function MethodFields(props: {
    readonly method: Extract<HappyAgentPluginAuthMethod, { type: "fields" }>;
    readonly form: PluginForm;
    readonly source: HappyAgentPluginFormSource | undefined;
    readonly refusal: HappyAgentPluginSetupRefusal | undefined;
    /** What the form asks for next, said under each field it names in place of its help. */
    readonly nextStep: ReadonlyMap<string, string>;
    /** Why Save is off; said under the endpoint when that is what is missing, else last. */
    readonly missingHint: string | undefined;
    /** Where to get what the form asks for. */
    readonly guideHint: string | undefined;
    readonly onValueChange: (key: string, value: string) => void;
    readonly onEndpointPick: (key: string, value: string) => void;
    readonly onSubmit: () => void;
}) {
    const fields = props.method.fields;
    const { endpoints, shown } = props.form;
    const last = fields.length - 1;
    const endpointAt = fields.findIndex((field) => field.kind === "endpoint");
    const missingAt = props.form.endpointMissing ? endpointAt : last;
    // Under an optional field it would read as if everyone needed one.
    const guideAt = endpointAt >= 0 ? endpointAt : fields[last]?.required ? last : -1;
    return (
        <div className="happy-plugin-configure__fields">
            {fields.map((field, index) => {
                const hint =
                    [
                        props.nextStep.get(field.key) ?? field.help,
                        index === missingAt ? props.missingHint : "",
                        index === guideAt ? props.guideHint : "",
                    ]
                        .filter(Boolean)
                        .join(" ") || undefined;
                if (field.kind === "endpoint" && endpoints.status !== "unsupported")
                    return (
                        <PluginEndpointField
                            endpoints={endpoints}
                            error={props.refusal?.fields.get(field.key)}
                            field={field}
                            hint={hint}
                            key={field.key}
                            onRead={props.form.onEndpointsRead}
                            onSecretsOpen={props.source?.onSecretsOpen}
                            onTunnelsOpen={props.source?.onTunnelsOpen}
                            onValueChange={(value) => props.onEndpointPick(field.key, value)}
                            value={shown.get(field.key) ?? ""}
                        />
                    );
                const common = {
                    error: props.refusal?.fields.get(field.key),
                    fullWidth: true,
                    label: field.label,
                    onSubmit: props.onSubmit,
                    onValueChange: (value: string) => props.onValueChange(field.key, value),
                    required: field.required,
                    size: "medium" as const,
                    value: shown.get(field.key) ?? "",
                    ...(hint ? { hint } : {}),
                    ...(field.multiline ? { multiline: true, rows: 4 } : {}),
                };
                return field.secret ? (
                    <SecretValueField key={field.key} {...common} />
                ) : (
                    <TextField key={field.key} {...common} />
                );
            })}
        </div>
    );
}

/** A switch per tool group; each change is saved at once. */
function ToolGroupSwitches(props: {
    readonly groups: readonly HappyAgentPluginToolGroup[];
    readonly installation: HappyAgentPluginInstallation;
    readonly onChange: (groupIds: readonly string[]) => Promise<unknown>;
}) {
    const act = usePluginAct();
    const stateOf = (id: string) =>
        props.installation.defaultToolGroups.find((group) => group.id === id)?.state ?? "off";
    const on = props.groups.filter((group) => stateOf(group.id) !== "off").map((group) => group.id);
    return (
        <div className="happy-plugin-configure__groups">
            {props.groups.map((group, index) => {
                const state = stateOf(group.id);
                return (
                    <div className="happy-plugin-configure__group" key={group.id}>
                        <PluginToolGroupGlyph icon={group.icon} index={index} />
                        <span className="happy-plugin-configure__group-text">
                            <span className="happy-plugin-configure__group-title">
                                {group.title}
                            </span>
                            <span className="happy-plugin-configure__group-detail">
                                {state === "partial"
                                    ? t().content.plugins.someActions
                                    : group.description}
                            </span>
                        </span>
                        <Switch
                            aria-label={group.title}
                            checked={state !== "off"}
                            disabled={act.pending}
                            onChange={(checked) =>
                                void act.run(() =>
                                    props.onChange(
                                        checked
                                            ? [...on, group.id]
                                            : on.filter((id) => id !== group.id),
                                    ),
                                )
                            }
                            size="small"
                        />
                    </div>
                );
            })}
            {act.error ? <p className="happy-plugin-configure__error">{act.error}</p> : null}
        </div>
    );
}

/** The selected method's guide, written by the plugin, with its pictures and clips. */
function SetupGuide(props: {
    readonly guide: HappyAgentPluginGuide;
    readonly onLinkOpen: ((url: string) => void) | undefined;
}) {
    const activity = use(SetupActivityContext);
    const asset = (name: string) => props.guide.assets.find((entry) => entry.name === name);
    const link = props.guide.link;
    return (
        <aside className="happy-plugin-configure__guide" data-happy-desktop-ui="plugin-setup-guide">
            <div className="happy-plugin-configure__guide-head">
                <span className="happy-plugin-configure__step-title">
                    {t().content.plugins.guide}
                </span>
                {link && props.onLinkOpen ? (
                    <Button
                        onClick={() => {
                            activity?.plugin("guide_opened");
                            props.onLinkOpen?.(link.url);
                        }}
                        size="small"
                        trailingIcon="open-external"
                        variant="ghost"
                    >
                        {link.label}
                    </Button>
                ) : null}
            </div>
            <MarkdownDocument
                className="happy-plugin-configure__guide-text"
                flow="inline"
                references={{
                    image: (name) => {
                        const found = asset(name);
                        return found?.kind === "image" ? found.url : undefined;
                    },
                    video: (name) => {
                        const found = asset(name);
                        return found?.kind === "video"
                            ? {
                                  url: found.url,
                                  ...(found.poster ? { poster: found.poster.url } : {}),
                              }
                            : undefined;
                    },
                    link: () => undefined,
                }}
                text={props.guide.markdown}
            />
        </aside>
    );
}
