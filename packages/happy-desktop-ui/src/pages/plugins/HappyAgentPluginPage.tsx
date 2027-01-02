import { use, useRef, useState, type CSSProperties, type Ref } from "react";
import type {
    HappyAgentPlugin,
    HappyAgentPluginAuthMethod,
    HappyAgentPluginDefaultTools,
    HappyAgentPluginInstallation,
    HappyAgentPluginOwner,
    HappyAgentPluginsSnapshot,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { EmptyState } from "../../EmptyState";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { ScrollArea } from "../../Scrollbar";
import { SecretValueField } from "../../SecretValueField";
import { SegmentedControl } from "../../SegmentedControl";
import { SetupActivityContext } from "../../SetupActivity";
import { Switch } from "../../Switch";
import { TextField } from "../../TextField";
import { ArtifactHeader } from "../artifacts/ArtifactHeader";
import {
    HappyAgentPolicyBadge,
    type HappyAgentPolicyNotice,
} from "../settings/HappyAgentPolicyNotices";
import { usePluginInstall } from "./PluginInstallDialog";
import {
    featurePluginNote,
    PluginInstallationOwnerTag,
    PluginInstallationStatus,
    PluginMark,
    pluginConfigurable,
    pluginInstallable,
    pluginInstallationImage,
    pluginInstallationManageable,
    pluginInstallationTitle,
    pluginSharingNote,
    usePluginAct,
    usePluginSetupActivity,
} from "./pluginPresentation";
import { PluginEndpointField, usePluginForm, type HappyAgentPluginFormSource } from "./pluginForm";
import type { PluginPerson } from "./PluginInstallationsTable";
import { PluginPolicies } from "./PluginPolicies";
import { PluginStoreDetail } from "./PluginStoreDetail";

/** Why a setup was refused: the overall reason and, by field key, what is wrong with each. */
export interface HappyAgentPluginSetupRefusal {
    readonly message: string;
    readonly fields: ReadonlyMap<string, string>;
}

/** A saved form whose provider signs people in: the sign-in method to go on with. */
export interface HappyAgentPluginSignInRequired {
    readonly signInMethodId: string;
}

/**
 * A saved form that goes on: what to fill in next, by field key, sent again
 * with the values already there. Instructions, not refusals.
 */
export interface HappyAgentPluginSetupNextStep {
    readonly nextStep: ReadonlyMap<string, string>;
}

/** How saving a form ended short of setting it up, if it did. */
export type HappyAgentPluginSetupOutcome =
    | HappyAgentPluginSetupRefusal
    | HappyAgentPluginSignInRequired
    | HappyAgentPluginSetupNextStep
    | undefined;

/**
 * The methods a person picks from: every one but a sign-in that continues a
 * form, offered only once saving that form asks for it.
 */
export function pluginPickableMethods(
    methods: readonly HappyAgentPluginAuthMethod[],
): readonly HappyAgentPluginAuthMethod[] {
    return methods.filter((method) => method.type !== "oauth" || method.after === undefined);
}

export interface HappyAgentPluginPageProps {
    pluginId: string;
    plugins: HappyAgentPluginsSnapshot;
    /** The server's members, to name and picture who installed one of their own. */
    people?: readonly PluginPerson[];
    /**
     * What the policies covering each installation decided, by installation
     * ID. An installation no policy covers is absent.
     */
    policies?: ReadonlyMap<string, HappyAgentPolicyNotice>;
    /**
     * Shows which policies apply to an installation and its tools; absent
     * where the server cannot say.
     */
    onPoliciesOpen?: (installationId: string, name: string) => void;
    /**
     * Installs the plugin, the team's or the reader's own as they chose where
     * the plugin asks, and answers the new installation's ID; rejects with the
     * reason to show.
     */
    onInstall: (pluginId: string, owner?: HappyAgentPluginOwner) => Promise<string>;
    onRemove: (installationId: string) => Promise<unknown>;
    /**
     * Signs an installation in with a fields method. Resolves to the refusal
     * when the server refused some fields, so each is shown under its field,
     * to what to fill in next when the form goes on, or to the sign-in to go
     * on with when the provider signs people in.
     */
    onConfigure: (
        installationId: string,
        methodId: string,
        values: ReadonlyMap<string, string>,
    ) => Promise<HappyAgentPluginSetupOutcome>;
    /** Starts an OAuth sign-in in the person's browser. */
    onConnect: (installationId: string, methodId: string) => Promise<unknown>;
    /** Starts an OAuth sign-in and answers its address, to open in any browser. */
    onConnectLink?: (installationId: string, methodId: string) => Promise<string>;
    onDisconnect: (installationId: string) => Promise<unknown>;
    /** Turns an installation on or off for the whole server; absent where there is no such switch. */
    onEnabledChange?: (installationId: string, enabled: boolean) => Promise<unknown>;
    /** Names an installation beside its plugin's name; null takes the label away. */
    onLabelChange?: (installationId: string, label: string | null) => Promise<unknown>;
    /** Sets the tools agents get of an installation. */
    onDefaultToolsChange?: (
        installationId: string,
        tools: HappyAgentPluginDefaultTools,
    ) => Promise<unknown>;
    /** Lets agents have exactly the tools of these store tool groups of an installation. */
    onDefaultToolGroupsChange?: (
        installationId: string,
        groupIds: readonly string[],
    ) => Promise<unknown>;
    /** Opens a setup guide's link in the person's browser. */
    onLinkOpen?: (url: string) => void;
    /** What a setup form offers and is filled in with now; absent, it starts blank and is typed. */
    formSource?: HappyAgentPluginFormSource;
    /**
     * Opens with its setup dialog shown, as Configure on a store row asks.
     * Read when the page mounts; the dialog then opens and closes by itself.
     */
    configureOpen?: boolean;
    /** Opens with this one installation's setup shown, as a card asking for it does. */
    configureInstallationId?: string;
    /**
     * Drawn inside a page that already has the header and the scrolling, such
     * as Settings: just the content, with no header or scrollport of its own.
     */
    embedded?: boolean;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    /** The page's root element, while it is shown. */
    ref?: Ref<HTMLDivElement>;
}

/**
 * HappyAgentPluginPage — one plugin. A plugin with a store page reads as an
 * app store's page (`PluginStoreDetail`); one without keeps the plain page:
 * what it is and the tools it gives agents,
 * then each of the team's installations of it, with the way to set each up. A
 * feature plugin is the reader's own: they install and uninstall it whatever
 * they may manage, and it has nothing to set up.
 */
export function HappyAgentPluginPage({ ref, ...props }: HappyAgentPluginPageProps) {
    const snapshot = props.plugins;
    const plugin = snapshot.plugins.find((entry) => entry.id === props.pluginId);
    const installations = snapshot.installations.filter(
        (installation) => installation.pluginId === props.pluginId,
    );
    const install = usePluginInstall({
        plugin,
        manage: snapshot.manage,
        onInstall: (owner) => props.onInstall(props.pluginId, owner),
    });
    const feature = plugin?.kind === "feature" || installations[0]?.kind === "feature";
    const installable = plugin !== undefined && pluginInstallable(plugin, snapshot.manage);
    // Report a blocked destination once on arrival, never for every disabled shelf row.
    const activity = use(SetupActivityContext);
    const blockedPage = useRef<string | undefined>(undefined);
    const target = props.configureInstallationId ?? plugin?.install.installationId;
    const blocked =
        !snapshot.loading &&
        !snapshot.error &&
        (!plugin ||
            (plugin.install.state === "notInstalled" &&
                (!installable || plugin.installRefusal !== null)) ||
            ((props.configureInstallationId !== undefined ||
                plugin.install.state === "needsSetup") &&
                !installations.some(
                    (entry) =>
                        (target == null || entry.id === target) &&
                        pluginConfigurable(plugin, entry, snapshot.manage),
                )));
    // An installation card listing the tools with switches already shows them.
    const toolsToggled =
        snapshot.manage &&
        !feature &&
        props.onDefaultToolsChange !== undefined &&
        installations.some((installation) => installation.available && installation.defaultTools);
    const name = plugin?.name ?? installations[0]?.name ?? props.pluginId;
    const words = t().content.plugins;
    const content = (
        <div
            className="happy-agent-plugins__content"
            ref={(node) => {
                if (!node) return;
                if (blocked && blockedPage.current !== props.pluginId) activity?.plugin("blocked");
                blockedPage.current = blocked ? props.pluginId : undefined;
            }}
        >
            {snapshot.error ? (
                <Banner tone="danger" title={words.outOfDate}>
                    {snapshot.error.message}
                </Banner>
            ) : null}
            {plugin === undefined && installations.length === 0 ? (
                <EmptyState
                    description={snapshot.loading ? words.loadingDescription : words.notOffered}
                    icon={snapshot.loading ? "clock" : "plugin"}
                    size="panel"
                    title={snapshot.loading ? words.loadingPlugin : words.notFound}
                />
            ) : plugin?.store ? (
                <PluginStoreDetail
                    installations={installations}
                    manage={snapshot.manage}
                    memberInstallations={(snapshot.memberInstallations ?? []).filter(
                        (entry) => entry.pluginId === props.pluginId,
                    )}
                    page={props}
                    plugin={{ ...plugin, store: plugin.store }}
                />
            ) : (
                <>
                    <section
                        className="happy-agent-plugin__summary"
                        data-happy-desktop-ui="happy-agent-plugin-summary"
                    >
                        <PluginMark
                            image={plugin?.image ?? installations[0]?.image ?? null}
                            size="hero"
                        />
                        <div className="happy-agent-plugin__summary-text">
                            <p className="happy-agent-plugin__description">
                                {plugin?.description || words.noLongerOffered}
                            </p>
                            {feature ? (
                                <p className="happy-agent-plugins__note">{featurePluginNote()}</p>
                            ) : plugin?.sharing && plugin.sharing !== "team" ? (
                                <p className="happy-agent-plugins__note">
                                    {pluginSharingNote(plugin.sharing)}
                                </p>
                            ) : null}
                            {install.error ? (
                                <p className="happy-agent-plugin__error">{install.error}</p>
                            ) : plugin?.installRefusal ? (
                                <p className="happy-agent-plugins__note">{plugin.installRefusal}</p>
                            ) : null}
                        </div>
                        {plugin &&
                        installable &&
                        (plugin.multiInstance || installations.length === 0) ? (
                            <Button
                                disabled={plugin.installRefusal !== null}
                                loading={install.pending}
                                onClick={install.press}
                                size="small"
                                variant={installations.length > 0 ? "secondary" : "primary"}
                            >
                                {installations.length > 0 ? words.installAgain : words.install}
                            </Button>
                        ) : null}
                    </section>
                    {installations.length > 0 ? (
                        <section className="happy-agent-plugins__section">
                            <h2 className="happy-agent-plugins__heading">{words.installed}</h2>
                            <div className="happy-agent-plugins__cards">
                                {installations.map((installation) => (
                                    <InstallationCard
                                        installation={installation}
                                        key={installation.id}
                                        {...((notice) => (notice ? { policy: notice } : {}))(
                                            props.policies?.get(installation.id),
                                        )}
                                        manage={snapshot.manage}
                                        {...(props.formSource
                                            ? { formSource: props.formSource }
                                            : {})}
                                        onConfigure={props.onConfigure}
                                        onConnect={props.onConnect}
                                        onDisconnect={props.onDisconnect}
                                        {...(props.onEnabledChange
                                            ? { onEnabledChange: props.onEnabledChange }
                                            : {})}
                                        {...(props.onLabelChange
                                            ? { onLabelChange: props.onLabelChange }
                                            : {})}
                                        {...(props.onDefaultToolsChange
                                            ? { onDefaultToolsChange: props.onDefaultToolsChange }
                                            : {})}
                                        onRemove={props.onRemove}
                                        plugin={plugin}
                                    />
                                ))}
                            </div>
                        </section>
                    ) : null}
                    {install.dialog}
                    {snapshot.manage || feature ? null : installable ? (
                        <p className="happy-agent-plugins__note">{words.installJustForYou}</p>
                    ) : (
                        <p className="happy-agent-plugins__note">{words.onlyManagers}</p>
                    )}
                    {plugin && plugin.tools.length > 0 && !toolsToggled ? (
                        <section className="happy-agent-plugins__section">
                            <h2 className="happy-agent-plugins__heading">{words.tools}</h2>
                            <ul className="happy-agent-plugin__tools">
                                {plugin.tools.map((tool) => (
                                    <li className="happy-agent-plugin__tool" key={tool.name}>
                                        <code className="happy-agent-plugin__tool-name">
                                            {tool.name}
                                        </code>
                                        <span className="happy-agent-plugin__tool-summary">
                                            {tool.summary}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    ) : null}
                    <PluginPolicies
                        className="happy-agent-plugins__section"
                        headingClassName="happy-agent-plugins__heading"
                        installations={installations}
                        onPoliciesOpen={props.onPoliciesOpen}
                        policies={props.policies}
                    />
                </>
            )}
        </div>
    );
    const rootProps = {
        className: [
            "happy-agent-plugins",
            props.embedded ? "happy-agent-plugins--embedded" : undefined,
            props.className,
        ]
            .filter(Boolean)
            .join(" "),
        "data-happy-desktop-ui": "happy-agent-plugin",
        "data-testid": props["data-testid"],
        style: props.style,
    };
    if (props.embedded)
        return (
            <div {...rootProps} ref={ref}>
                {content}
            </div>
        );
    return (
        <div {...rootProps} ref={ref}>
            <ArtifactHeader
                className="happy-agent-plugins__header"
                {...(plugin ? { subtitle: words.version({ version: plugin.version }) } : {})}
                title={name}
            />
            <ScrollArea
                className="happy-agent-plugins__scroll"
                viewportClassName="happy-agent-plugins__scroll-viewport"
            >
                {content}
            </ScrollArea>
        </div>
    );
}

function InstallationCard(props: {
    readonly installation: HappyAgentPluginInstallation;
    readonly plugin: HappyAgentPlugin | undefined;
    /** Whether the reader may sign it in and out and remove it; without, the card only reads. */
    readonly manage: boolean;
    readonly onRemove: HappyAgentPluginPageProps["onRemove"];
    readonly formSource?: HappyAgentPluginPageProps["formSource"];
    readonly onConfigure: HappyAgentPluginPageProps["onConfigure"];
    readonly onConnect: HappyAgentPluginPageProps["onConnect"];
    readonly onDisconnect: HappyAgentPluginPageProps["onDisconnect"];
    readonly onEnabledChange?: HappyAgentPluginPageProps["onEnabledChange"];
    readonly onLabelChange?: HappyAgentPluginPageProps["onLabelChange"];
    /** What the policies covering this installation decided. */
    readonly policy?: HappyAgentPolicyNotice;
    readonly onDefaultToolsChange?: HappyAgentPluginPageProps["onDefaultToolsChange"];
}) {
    const installation = props.installation;
    // A feature installation is the reader's own and has no sign-in to set up.
    const feature = installation.kind === "feature";
    const methods = feature ? [] : (props.plugin?.authMethods ?? []);
    // The team's for those who manage plugins; the reader's own and their features always.
    const manage = pluginInstallationManageable(installation, props.manage);
    const mine = installation.owner === "me" && !feature;
    const [confirming, setConfirming] = useState(false);
    const [renaming, setRenaming] = useState(false);
    const remove = usePluginAct();
    const disconnect = usePluginAct();
    const signedIn =
        !feature && installation.status === "active" && installation.authMethod !== null;
    const showSetup = manage && installation.available && !signedIn && methods.length > 0;
    // The inline form unmounts as soon as the card shows a connected installation.
    const { accepted, mounted } = usePluginSetupActivity(installation, showSetup);
    const words = t().content.plugins;
    const title = pluginInstallationTitle(installation);
    return (
        <article
            className="happy-agent-plugin-card"
            data-happy-desktop-ui="happy-agent-plugin-card"
            ref={mounted}
        >
            <header className="happy-agent-plugin-card__header">
                {installation.presentation?.avatar ? (
                    <PluginMark image={pluginInstallationImage(installation)} size="badge" />
                ) : null}
                <span className="happy-agent-plugin-card__title">
                    {pluginInstallationTitle(installation)}
                </span>
                <PluginInstallationOwnerTag installation={installation} />
                <PluginInstallationStatus installation={installation} />
                {props.policy ? <HappyAgentPolicyBadge actions={props.policy.actions} /> : null}
                {installation.enabled ? null : (
                    <span className="happy-agent-plugin-card__off">
                        {mine ? words.off : words.offOnServer}
                    </span>
                )}
                {manage ? (
                    <span className="happy-agent-plugin-card__actions">
                        {signedIn ? (
                            <Button
                                disabled={!installation.available}
                                loading={disconnect.pending}
                                onClick={() =>
                                    void disconnect.run(() => props.onDisconnect(installation.id))
                                }
                                size="small"
                                variant="secondary"
                            >
                                {t().common.action.signOut}
                            </Button>
                        ) : null}
                        {!feature && props.onLabelChange ? (
                            <Button
                                disabled={!installation.available}
                                onClick={() => setRenaming(true)}
                                size="small"
                                variant="secondary"
                            >
                                {t().common.action.rename}
                            </Button>
                        ) : null}
                        <Button
                            disabled={!installation.available}
                            loading={remove.pending}
                            onClick={() => setConfirming(true)}
                            size="small"
                            variant="secondary"
                        >
                            {feature ? words.uninstall : t().common.action.remove}
                        </Button>
                    </span>
                ) : null}
            </header>
            {installation.presentation?.description ? (
                <p className="happy-agent-plugin-card__about">
                    {installation.presentation.description}
                </p>
            ) : null}
            {installation.status === "failed" && installation.error ? (
                <p className="happy-agent-plugin__error">{installation.error}</p>
            ) : null}
            {remove.error || disconnect.error ? (
                <p className="happy-agent-plugin__error">{remove.error ?? disconnect.error}</p>
            ) : null}
            {renaming && props.onLabelChange ? (
                <InstallationRename
                    installation={installation}
                    onClose={() => setRenaming(false)}
                    onLabelChange={props.onLabelChange}
                />
            ) : null}
            {confirming ? (
                <ModalOverlay onDismiss={() => setConfirming(false)}>
                    <Modal
                        footer={
                            <>
                                <Button onClick={() => setConfirming(false)} variant="ghost">
                                    {t().common.action.cancel}
                                </Button>
                                <Button
                                    onClick={() => {
                                        setConfirming(false);
                                        void remove.run(() => props.onRemove(installation.id));
                                    }}
                                    variant={feature ? "primary" : "danger"}
                                >
                                    {feature ? words.uninstall : words.removePlugin}
                                </Button>
                            </>
                        }
                        onClose={() => setConfirming(false)}
                        size="small"
                        title={
                            feature
                                ? words.uninstallTitle({ name: title })
                                : words.removeTitle({ name: title })
                        }
                        {...(feature ? {} : { tone: "danger" as const })}
                    >
                        <p className="happy-agent-plugins__note">
                            {feature ? featurePluginNote() : words.removeNote}
                        </p>
                    </Modal>
                </ModalOverlay>
            ) : null}
            {showSetup ? (
                <HappyAgentPluginSetup
                    installation={installation}
                    methods={methods}
                    onAccepted={accepted}
                    {...(props.formSource ? { formSource: props.formSource } : {})}
                    onConfigure={props.onConfigure}
                    onConnect={props.onConnect}
                />
            ) : null}
            {manage && !feature && installation.available && props.onEnabledChange ? (
                <InstallationSwitch
                    installation={installation}
                    onEnabledChange={props.onEnabledChange}
                />
            ) : null}
            {manage &&
            !feature &&
            installation.available &&
            installation.defaultTools &&
            props.plugin &&
            props.plugin.tools.length > 0 &&
            props.onDefaultToolsChange ? (
                <InstallationDefaultTools
                    defaultTools={installation.defaultTools}
                    installation={installation}
                    onChange={props.onDefaultToolsChange}
                    tools={props.plugin.tools}
                />
            ) : null}
        </article>
    );
}

/** The server-wide kill switch of one installation. */
function InstallationSwitch(props: {
    readonly installation: HappyAgentPluginInstallation;
    readonly onEnabledChange: NonNullable<HappyAgentPluginPageProps["onEnabledChange"]>;
}) {
    const act = usePluginAct();
    const installation = props.installation;
    const mine = installation.owner === "me";
    const words = t().content.plugins;
    return (
        <div className="happy-agent-plugin-card__part">
            <Switch
                checked={installation.enabled}
                description={mine ? words.switchMine : words.switchServer}
                disabled={act.pending}
                label={mine ? words.onForYourAgents : words.onForServer}
                onChange={(enabled) =>
                    void act.run(() => props.onEnabledChange(installation.id, enabled))
                }
                size="small"
            />
            {act.error ? <p className="happy-agent-plugin__error">{act.error}</p> : null}
        </div>
    );
}

/**
 * Which tools of one installation agents get: every tool,
 * those added later too, or the ones switched on. Each change is saved at once.
 */
function InstallationDefaultTools(props: {
    readonly installation: HappyAgentPluginInstallation;
    readonly defaultTools: HappyAgentPluginDefaultTools;
    readonly tools: HappyAgentPlugin["tools"];
    readonly onChange: NonNullable<HappyAgentPluginPageProps["onDefaultToolsChange"]>;
}) {
    const act = usePluginAct();
    const all = props.defaultTools.kind === "all";
    const listed = props.defaultTools.kind === "listed" ? props.defaultTools.tools : [];
    const change = (tools: HappyAgentPluginDefaultTools): void =>
        void act.run(() => props.onChange(props.installation.id, tools));
    const words = t().content.plugins;
    return (
        <div className="happy-agent-plugin-card__part">
            <span className="happy-agent-plugin-card__part-title">{words.agents}</span>
            <p className="happy-agent-plugins__note">{words.toolsNote}</p>
            <Switch
                checked={all}
                disabled={act.pending}
                label={words.everyTool}
                onChange={(on) =>
                    change(
                        on
                            ? { kind: "all" }
                            : { kind: "listed", tools: props.tools.map((tool) => tool.name) },
                    )
                }
                size="small"
            />
            <ul className="happy-agent-plugin__tools">
                {props.tools.map((tool) => (
                    <li className="happy-agent-plugin-card__tool" key={tool.name}>
                        <span className="happy-agent-plugin__tool">
                            <code className="happy-agent-plugin__tool-name">{tool.name}</code>
                            <span className="happy-agent-plugin__tool-summary">{tool.summary}</span>
                        </span>
                        <Switch
                            aria-label={tool.name}
                            checked={all || listed.includes(tool.name)}
                            disabled={act.pending || all}
                            onChange={(on) =>
                                change({
                                    kind: "listed",
                                    tools: on
                                        ? [...listed, tool.name]
                                        : listed.filter((name) => name !== tool.name),
                                })
                            }
                            size="small"
                        />
                    </li>
                ))}
            </ul>
            {act.error ? <p className="happy-agent-plugin__error">{act.error}</p> : null}
        </div>
    );
}

/**
 * One installation's sign-in: a choice of methods when there are several,
 * then the method's fields with each field's refusal under it, or the way to
 * its OAuth sign-in. Onboarding's plugins step shows it too.
 */
export function HappyAgentPluginSetup(props: {
    readonly installation: HappyAgentPluginInstallation;
    readonly methods: readonly HappyAgentPluginAuthMethod[];
    readonly onAccepted?: (methodId: string) => void;
    readonly formSource?: HappyAgentPluginPageProps["formSource"];
    readonly onConfigure: HappyAgentPluginPageProps["onConfigure"];
    readonly onConnect: HappyAgentPluginPageProps["onConnect"];
}) {
    const activity = use(SetupActivityContext);
    const pickable = pluginPickableMethods(props.methods);
    const [methodId, setMethodId] = useState((pickable[0] ?? props.methods[0]!).id);
    const method = props.methods.find((entry) => entry.id === methodId) ?? props.methods[0]!;
    const continues = method.type === "oauth" ? method.after : undefined;
    const [values, setValues] = useState<ReadonlyMap<string, string>>(new Map());
    const [refusal, setRefusal] = useState<HappyAgentPluginSetupRefusal>();
    const [nextStep, setNextStep] = useState<ReadonlyMap<string, string>>(new Map());
    const act = usePluginAct();
    const form = usePluginForm({
        source: props.formSource,
        installation: props.installation,
        method,
        open: true,
        typed: values,
    });
    const words = t().content.plugins;
    return (
        <div className="happy-agent-plugin-setup" data-happy-desktop-ui="happy-agent-plugin-setup">
            {pickable.length > 1 && continues === undefined ? (
                <SegmentedControl
                    aria-label={words.howToSignIn}
                    onChange={(value) => {
                        const selected = pickable.find((entry) => entry.id === value);
                        if (selected && value !== method.id)
                            activity?.plugin(
                                selected.type === "fields" ? "fields_selected" : "oauth_selected",
                            );
                        setMethodId(value);
                        setRefusal(undefined);
                        setNextStep(new Map());
                        act.errorClear();
                    }}
                    segments={pickable.map((entry) => ({
                        value: entry.id,
                        label: entry.label,
                    }))}
                    size="small"
                    value={method.id}
                />
            ) : null}
            {method.type === "fields" ? (
                method.fields.map((field) => {
                    // What the form asks for next stands in for the field's help.
                    const hint = nextStep.get(field.key) ?? field.help;
                    if (field.kind === "endpoint" && form.endpoints.status !== "unsupported")
                        return (
                            <PluginEndpointField
                                endpoints={form.endpoints}
                                error={refusal?.fields.get(field.key)}
                                field={field}
                                hint={hint}
                                key={field.key}
                                onRead={form.onEndpointsRead}
                                onSecretsOpen={props.formSource?.onSecretsOpen}
                                onTunnelsOpen={props.formSource?.onTunnelsOpen}
                                onValueChange={(value) => {
                                    setValues((current) => new Map(current).set(field.key, value));
                                    // What was said about the endpoint before is not about this one.
                                    setRefusal((current) =>
                                        current?.fields.has(field.key)
                                            ? {
                                                  ...current,
                                                  fields: new Map(current.fields).set(
                                                      field.key,
                                                      "",
                                                  ),
                                              }
                                            : current,
                                    );
                                }}
                                size="small"
                                value={form.shown.get(field.key) ?? ""}
                            />
                        );
                    const common = {
                        error: refusal?.fields.get(field.key),
                        fullWidth: true,
                        label: field.label,
                        onValueChange: (value: string) =>
                            setValues((current) => new Map(current).set(field.key, value)),
                        required: field.required,
                        size: "small" as const,
                        value: form.shown.get(field.key) ?? "",
                        ...(hint ? { hint } : {}),
                        ...(field.multiline ? { multiline: true, rows: 4 } : {}),
                    };
                    return field.secret ? (
                        <SecretValueField key={field.key} {...common} />
                    ) : (
                        <TextField key={field.key} {...common} />
                    );
                })
            ) : continues !== undefined ? (
                <p className="happy-agent-plugins__note">{words.signInNote}</p>
            ) : (
                <p className="happy-agent-plugins__note">
                    {words.opensInBrowser({ method: method.label })}
                </p>
            )}
            {act.error || (refusal && refusal.fields.size === 0) ? (
                <p className="happy-agent-plugin__error">{act.error ?? refusal?.message}</p>
            ) : null}
            <div className="happy-agent-plugin-setup__actions">
                {continues !== undefined ? (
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
                ) : null}
                <Button
                    disabled={method.type === "fields" && (form.missing || form.waiting)}
                    loading={act.pending}
                    onClick={() =>
                        void act.run(async () => {
                            if (method.type === "oauth") {
                                activity?.plugin("oauth_browser");
                                await props.onConnect(props.installation.id, method.id);
                                props.onAccepted?.(method.id);
                                return;
                            }
                            const outcome = await props
                                .onConfigure(props.installation.id, method.id, form.submitted)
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
                            // The form goes on: keep what is typed, and say what comes next.
                            if (outcome && "nextStep" in outcome) {
                                setRefusal(undefined);
                                setNextStep(outcome.nextStep);
                                return;
                            }
                            setRefusal(outcome);
                            setNextStep(new Map());
                            if (!outcome) {
                                props.onAccepted?.(method.id);
                                setValues(new Map());
                            }
                        })
                    }
                    size="small"
                    variant="primary"
                >
                    {continues !== undefined
                        ? t().common.action.signIn
                        : method.type === "oauth"
                          ? words.continueWith({ method: method.label })
                          : t().common.action.save}
                </Button>
            </div>
        </div>
    );
}

/**
 * Names an installation: what the team calls it beside its plugin's name,
 * such as the account it connects. Empty takes the label away.
 */
export function InstallationRename(props: {
    readonly installation: HappyAgentPluginInstallation;
    readonly onClose: () => void;
    readonly onLabelChange: NonNullable<HappyAgentPluginPageProps["onLabelChange"]>;
}) {
    const [label, setLabel] = useState(props.installation.label ?? "");
    const act = usePluginAct();
    const save = () =>
        void act
            .run(() =>
                props.onLabelChange(props.installation.id, label.trim() ? label.trim() : null),
            )
            .then((saved) => {
                if (saved) props.onClose();
            });
    return (
        <ModalOverlay onDismiss={props.onClose}>
            <Modal
                busy={act.pending}
                footer={
                    <>
                        <Button onClick={props.onClose} variant="ghost">
                            {t().common.action.cancel}
                        </Button>
                        <Button loading={act.pending} onClick={save} variant="primary">
                            {t().common.action.save}
                        </Button>
                    </>
                }
                onClose={props.onClose}
                size="small"
                title={t().content.plugins.renameTitle({
                    name: props.installation.presentation?.name ?? props.installation.name,
                })}
            >
                <TextField
                    error={act.error}
                    fullWidth
                    hint={t().content.plugins.labelHint}
                    label={t().content.plugins.label}
                    onSubmit={save}
                    onValueChange={setLabel}
                    size="medium"
                    value={label}
                />
            </Modal>
        </ModalOverlay>
    );
}
