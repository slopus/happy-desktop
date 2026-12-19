import { useState } from "react";
import type {
    HappyAgentPlugin,
    HappyAgentPluginInstallation,
    HappyAgentPluginStore,
} from "happy-desktop-state";
import { Button } from "../../Button";
import { Icon } from "../../Icon";
import { Ionicon } from "../../vectorIcons/VectorIcon";
import { Lightbox } from "../../Lightbox";
import { MarkdownDocument } from "../../MarkdownDocument";
import { MenuButton } from "../../MenuButton";
import type { MenuItem } from "../../Menu";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import type { HappyAgentPluginPageProps } from "./HappyAgentPluginPage";
import { PluginConfigureDialog } from "./PluginConfigureDialog";
import { usePluginInstall } from "./PluginInstallDialog";
import { PluginToolGroupGlyph } from "./PluginToolGroupGlyph";
import {
    FEATURE_PLUGIN_NOTE,
    PluginInstallationOwnerTag,
    PluginInstallationStatus,
    PluginMark,
    PluginStorePill,
    pluginConfigurable,
    pluginInstallable,
    pluginInstallationManageable,
    pluginInstallationTitle,
    pluginPricingLabel,
    pluginSharingLabel,
    pluginSharingNote,
    usePluginAct,
} from "./pluginPresentation";

/**
 * One plugin's page in the store: its icon, name and one button; the setup
 * still needed; a row of facts; previews; what agents can do; about and
 * information. Configure opens the setup dialog over it.
 */
export function PluginStoreDetail(props: {
    readonly plugin: HappyAgentPlugin & { readonly store: HappyAgentPluginStore };
    readonly installations: readonly HappyAgentPluginInstallation[];
    readonly manage: boolean;
    readonly page: Omit<HappyAgentPluginPageProps, "ref">;
}) {
    const { plugin, installations } = props;
    const store = plugin.store;
    const page = props.page;
    const feature = plugin.kind === "feature";
    const installation =
        installations.find((entry) => entry.id === plugin.install.installationId) ??
        installations[0];
    const configurable = (target: HappyAgentPluginInstallation | undefined) =>
        pluginConfigurable(plugin, target, props.manage);
    const state = plugin.install.state;
    const installable = pluginInstallable(plugin, props.manage);
    // The team's installation for those who manage plugins; the reader's own always.
    const manageable =
        installation !== undefined && pluginInstallationManageable(installation, props.manage);
    const mine = feature || installation?.owner === "me";
    const [configuring, setConfiguring] = useState(() =>
        page.configureOpen && configurable(installation) ? installation?.id : undefined,
    );
    const [confirmingRemove, setConfirmingRemove] = useState(false);
    const remove = usePluginAct();
    const toggle = usePluginAct();
    // Set the moment an install answers, before the list has read it back: the
    // dialog shows once the installation is there and has something to set up.
    const configuringInstallation = installations.find(
        (entry) => entry.id === configuring && configurable(entry),
    );
    // Installing goes straight on to setting it up, rather than waiting for
    // Configure; first it asks whose it is, where the plugin lets the reader choose.
    const install = usePluginInstall({
        plugin,
        manage: props.manage,
        onInstall: async (owner) => setConfiguring(await page.onInstall(plugin.id, owner)),
    });
    const installAndConfigure = install.press;
    const groupCount = store.toolGroups.length;
    const actionCount = store.toolGroups.reduce((sum, group) => sum + group.tools.length, 0);
    // Who it is for, and what is left to do when something is; how it is paid
    // is the facts row's.
    const note = [
        state !== "notInstalled"
            ? mine
                ? "Installed just for you. Only your agents use it."
                : "Installed for the whole team."
            : feature
              ? "Just for you."
              : plugin.sharing
                ? pluginSharingNote(plugin.sharing)
                : "For the whole team.",
        ...(state === "needsSetup" ? ["Connect an account to turn it on."] : []),
    ];
    const mainPill =
        state === "notInstalled" ? (
            <PluginStorePill
                action="install"
                disabled={!installable || plugin.installRefusal !== null}
                loading={install.pending}
                onPress={installAndConfigure}
                size="large"
                {...(!installable
                    ? { title: "Only people who manage plugins can install it." }
                    : plugin.installRefusal
                      ? { title: plugin.installRefusal }
                      : {})}
            />
        ) : configurable(installation) ? (
            // Warm while setup waits on it; neutral once ready, its settings a click away.
            <PluginStorePill
                action="configure"
                neutral={state === "ready"}
                onPress={() => setConfiguring(installation!.id)}
                size="large"
            />
        ) : null;
    const menuItems: MenuItem[] =
        installation === undefined
            ? []
            : [
                  ...(plugin.multiInstance && installable
                      ? [
                            {
                                kind: "item" as const,
                                id: "again",
                                label: "Install again",
                                icon: "plus" as const,
                            },
                        ]
                      : []),
                  ...(!feature && manageable && page.onEnabledChange && installation.available
                      ? [
                            {
                                kind: "item" as const,
                                id: "enabled",
                                label: mine ? "On for your agents" : "On for this server",
                                checked: installation.enabled,
                                toggle: true,
                            },
                        ]
                      : []),
                  ...(manageable && installation.available
                      ? [
                            {
                                kind: "item" as const,
                                id: "remove",
                                label: feature ? "Uninstall" : "Remove",
                                icon: "trash" as const,
                                danger: !feature,
                            },
                        ]
                      : []),
              ];
    const menuSelect = (id: string) => {
        if (id === "again") installAndConfigure();
        if (id === "remove") setConfirmingRemove(true);
        if (id === "enabled" && page.onEnabledChange)
            void toggle.run(() => page.onEnabledChange!(installation!.id, !installation!.enabled));
    };
    // Never a lone ⋯: with nothing to install or configure, the menu's first act
    // leads as the page's button, such as Uninstall on a feature plugin.
    const lifted =
        mainPill === null
            ? menuItems.find(
                  (item): item is Extract<MenuItem, { kind: "item" }> =>
                      item.kind === "item" && item.toggle !== true,
              )
            : undefined;
    const restItems = lifted ? menuItems.filter((item) => item !== lifted) : menuItems;
    const previews = store.previews.filter((preview) => preview.platform === "desktop");
    const error = install.error ?? remove.error ?? toggle.error;
    return (
        <div className="happy-plugin-store-page" data-happy-desktop-ui="happy-plugin-store-page">
            <section className="happy-plugin-store-page__hero">
                <PluginMark image={plugin.image} size="hero" />
                <div className="happy-plugin-store-page__hero-text">
                    <h1 className="happy-plugin-store-page__name">{plugin.name}</h1>
                    <p className="happy-plugin-store-page__tagline">{store.tagline}</p>
                    {store.publisher.name ? (
                        <p className="happy-plugin-store-page__publisher">{store.publisher.name}</p>
                    ) : null}
                    <div className="happy-plugin-store-page__actions">
                        {mainPill ??
                            (lifted ? (
                                <Button
                                    className="happy-plugin-store-pill"
                                    onClick={() => menuSelect(lifted.id)}
                                    size="medium"
                                    variant="secondary"
                                >
                                    {lifted.label}
                                </Button>
                            ) : null)}
                        {restItems.length > 0 ? (
                            <MenuButton
                                icon="more"
                                items={restItems}
                                label={`More for ${plugin.name}`}
                                onSelect={menuSelect}
                                size="medium"
                                variant="ghost"
                            />
                        ) : null}
                        <p className="happy-plugin-store-page__note">
                            {error ??
                                note.map((line, index) => (
                                    <span
                                        className="happy-plugin-store-page__note-line"
                                        key={index}
                                    >
                                        {line}
                                    </span>
                                ))}
                        </p>
                    </div>
                </div>
            </section>
            {state === "needsSetup" ? (
                <PluginStoreNotice title="One step left." tone="attention">
                    {manageable
                        ? `Connect an account so ${mine ? "your agents" : "agents"} can use ${plugin.name}.`
                        : `Someone who manages plugins needs to connect an account before agents can use ${plugin.name}.`}
                </PluginStoreNotice>
            ) : null}
            {installation?.enabled === false ? (
                <PluginStoreNotice title="Off on this server." tone="danger">
                    No agent gets its tools until it is on again; its settings are kept.
                </PluginStoreNotice>
            ) : null}
            {installation?.status === "failed" && installation.error ? (
                <PluginStoreNotice title="Install failed." tone="danger">
                    {installation.error}
                </PluginStoreNotice>
            ) : null}
            <PluginFacts
                actionCount={actionCount}
                groupCount={groupCount}
                mine={state === "notInstalled" ? null : mine}
                plugin={plugin}
                state={state}
            />
            {previews.length > 0 ? <PluginPreviewGallery previews={previews} /> : null}
            {groupCount > 0 ? (
                <section className="happy-plugin-store-page__section">
                    <h2 className="happy-plugin-store-page__heading">What agents can do</h2>
                    <PluginToolGroups groups={store.toolGroups} />
                </section>
            ) : null}
            <div className="happy-plugin-store-page__columns">
                <section className="happy-plugin-store-page__section happy-plugin-store-page__about">
                    <h2 className="happy-plugin-store-page__heading">About</h2>
                    <MarkdownDocument
                        className="happy-plugin-store-page__about-text"
                        flow="inline"
                        text={store.about || plugin.description}
                    />
                    {feature ? (
                        <p className="happy-plugin-store-page__note">{FEATURE_PLUGIN_NOTE}</p>
                    ) : null}
                </section>
                <section className="happy-plugin-store-page__section happy-plugin-store-page__info">
                    <h2 className="happy-plugin-store-page__heading">Information</h2>
                    <dl className="happy-plugin-store-page__facts-list">
                        {[
                            ["Made by", store.publisher.name || "—"],
                            ["Category", store.category.title],
                            ["Pricing", pluginPricingLabel(store.pricing.kind)],
                            ...(plugin.sharing
                                ? [["Sharing", pluginSharingLabel(plugin.sharing)]]
                                : []),
                            ...(state === "notInstalled"
                                ? []
                                : [["Installed for", mine ? "Just you" : "Whole team"]]),
                            ["Version", plugin.version],
                        ].map(([label, value]) => (
                            <div className="happy-plugin-store-page__info-row" key={label}>
                                <dt>{label}</dt>
                                <dd>{value}</dd>
                            </div>
                        ))}
                    </dl>
                </section>
            </div>
            {installations.length > 1 ? (
                <section className="happy-plugin-store-page__section">
                    <h2 className="happy-plugin-store-page__heading">Installations</h2>
                    <div className="happy-plugin-store-page__installations">
                        {installations.map((entry) => (
                            <div className="happy-plugin-store-page__installation" key={entry.id}>
                                <span className="happy-plugin-store-page__installation-name">
                                    {pluginInstallationTitle(entry)}
                                </span>
                                <PluginInstallationOwnerTag installation={entry} />
                                <PluginInstallationStatus installation={entry} />
                                {configurable(entry) ? (
                                    <Button
                                        onClick={() => setConfiguring(entry.id)}
                                        size="small"
                                        variant="secondary"
                                    >
                                        Configure
                                    </Button>
                                ) : null}
                            </div>
                        ))}
                    </div>
                </section>
            ) : null}
            {configuringInstallation ? (
                <PluginConfigureDialog
                    installation={configuringInstallation}
                    manage={pluginInstallationManageable(configuringInstallation, props.manage)}
                    onClose={() => setConfiguring(undefined)}
                    onConfigure={page.onConfigure}
                    onConnect={page.onConnect}
                    onDisconnect={page.onDisconnect}
                    plugin={plugin}
                    {...(page.onDefaultToolGroupsChange
                        ? { onDefaultToolGroupsChange: page.onDefaultToolGroupsChange }
                        : {})}
                    {...(page.onLinkOpen ? { onLinkOpen: page.onLinkOpen } : {})}
                />
            ) : null}
            {install.dialog}
            {confirmingRemove && installation ? (
                <ModalOverlay onDismiss={() => setConfirmingRemove(false)}>
                    <Modal
                        footer={
                            <>
                                <Button onClick={() => setConfirmingRemove(false)} variant="ghost">
                                    Cancel
                                </Button>
                                <Button
                                    onClick={() => {
                                        setConfirmingRemove(false);
                                        void remove.run(() => page.onRemove(installation.id));
                                    }}
                                    variant={feature ? "primary" : "danger"}
                                >
                                    {feature ? "Uninstall" : "Remove plugin"}
                                </Button>
                            </>
                        }
                        onClose={() => setConfirmingRemove(false)}
                        size="small"
                        title={`${feature ? "Uninstall" : "Remove"} ${pluginInstallationTitle(installation)}?`}
                        {...(feature ? {} : { tone: "danger" as const })}
                    >
                        <p className="happy-plugin-store-page__note">
                            {feature
                                ? FEATURE_PLUGIN_NOTE
                                : "Its sign-in and everything it stored are deleted, and agents lose the tools and skills it gave them."}
                        </p>
                    </Modal>
                </ModalOverlay>
            ) : null}
        </div>
    );
}

/** One line the page needs to say before anything else: a soft tint, a glyph, a bold lead. */
function PluginStoreNotice(props: {
    readonly tone: "attention" | "danger";
    readonly title: string;
    readonly children: string;
}) {
    return (
        <p
            className="happy-plugin-store-notice"
            data-happy-desktop-ui="happy-plugin-store-notice"
            data-tone={props.tone}
            role="status"
        >
            <Ionicon name="warning-outline" size={18} />
            <span className="happy-plugin-store-notice__text">
                <strong>{props.title}</strong> {props.children}
            </span>
        </p>
    );
}

/** Who a plugin not installed yet is for, as the facts row says it. */
const SHARING_FACT: Record<
    NonNullable<HappyAgentPlugin["sharing"]>,
    { readonly label: string; readonly value: string; readonly detail: string }
> = {
    teamOnly: { label: "For", value: "Whole team", detail: "Always the team's" },
    team: { label: "For", value: "Whole team", detail: "Or just you" },
    private: { label: "For", value: "Just you", detail: "Or the whole team" },
    privateOnly: { label: "For", value: "Just you", detail: "Always yours" },
};

/** The row of facts under the hero: built from typed data, then the plugin's own. */
function PluginFacts(props: {
    readonly plugin: HappyAgentPlugin & { readonly store: HappyAgentPluginStore };
    readonly state: HappyAgentPlugin["install"]["state"];
    /** Whether its installation is the reader's own; null before it is installed. */
    readonly mine: boolean | null;
    readonly actionCount: number;
    readonly groupCount: number;
}) {
    const store = props.plugin.store;
    const facts: {
        readonly label: string;
        readonly value: string;
        readonly detail: string | null;
        readonly tone?: "ready" | "attention";
    }[] = [
        ...(props.groupCount > 0
            ? [
                  {
                      label: "Actions",
                      value: String(props.actionCount),
                      detail: `in ${String(props.groupCount)} ${props.groupCount === 1 ? "group" : "groups"}`,
                  },
              ]
            : []),
        {
            label: "Pricing",
            value: pluginPricingLabel(store.pricing.kind),
            detail: store.pricing.note,
        },
        !props.plugin.authRequired
            ? { label: "Setup", value: "None", detail: "Works right away", tone: "ready" }
            : props.state === "ready"
              ? { label: "Setup", value: "Connected", detail: "Ready for agents", tone: "ready" }
              : {
                    label: "Setup",
                    value: "Sign-in",
                    detail: props.state === "needsSetup" ? "Not connected yet" : "After installing",
                    ...(props.state === "needsSetup" ? { tone: "attention" as const } : {}),
                },
        {
            label: "Made by",
            value: store.publisher.name || "—",
            detail: store.publisher.builtIn ? "Built in" : null,
        },
        ...(props.mine !== null
            ? [
                  {
                      label: "For",
                      value: props.mine ? "Just you" : "Whole team",
                      detail: "Installed",
                  },
              ]
            : props.plugin.kind === "feature"
              ? [{ label: "For", value: "Just you", detail: "In every team" }]
              : props.plugin.sharing
                ? [SHARING_FACT[props.plugin.sharing]]
                : []),
        ...store.facts,
    ];
    return (
        <dl className="happy-plugin-store-facts" data-happy-desktop-ui="happy-plugin-store-facts">
            {facts.map((fact) => (
                <div className="happy-plugin-store-facts__fact" key={fact.label}>
                    <dt className="happy-plugin-store-facts__label">{fact.label}</dt>
                    <dd className="happy-plugin-store-facts__value" data-tone={fact.tone}>
                        {fact.tone === "ready" ? (
                            <Icon name="check-circle" size={16} />
                        ) : fact.tone === "attention" ? (
                            <span aria-hidden="true" className="happy-plugin-store-facts__dot" />
                        ) : null}
                        {fact.value}
                    </dd>
                    <dd className="happy-plugin-store-facts__detail">{fact.detail ?? ""}</dd>
                </div>
            ))}
        </dl>
    );
}

/** The plugin's desktop previews in one row that scrolls sideways, with arrows. */
function PluginPreviewGallery(props: { readonly previews: HappyAgentPluginStore["previews"] }) {
    const [viewport, setViewport] = useState<HTMLDivElement | null>(null);
    const [ends, setEnds] = useState({ start: true, end: props.previews.length < 2 });
    const [open, setOpen] = useState<number>();
    const measure = (element: HTMLDivElement) =>
        setEnds({
            start: element.scrollLeft <= 1,
            end: element.scrollLeft + element.clientWidth >= element.scrollWidth - 1,
        });
    const step = (direction: 1 | -1) =>
        viewport?.scrollBy({ left: direction * viewport.clientWidth * 0.8, behavior: "smooth" });
    const shown = open === undefined ? undefined : props.previews[open];
    return (
        <section className="happy-plugin-store-page__section">
            <div className="happy-plugin-store-page__heading-row">
                <h2 className="happy-plugin-store-page__heading">Preview</h2>
                <span className="happy-plugin-store-gallery__arrows">
                    <Button
                        aria-label="Previous preview"
                        disabled={ends.start}
                        icon="chevron-left"
                        iconOnly
                        onClick={() => step(-1)}
                        size="small"
                        variant="secondary"
                    />
                    <Button
                        aria-label="Next preview"
                        disabled={ends.end}
                        icon="chevron-right"
                        iconOnly
                        onClick={() => step(1)}
                        size="small"
                        variant="secondary"
                    />
                </span>
            </div>
            <div
                className="happy-plugin-store-gallery"
                data-happy-desktop-ui="happy-plugin-store-gallery"
                onScroll={(event) => measure(event.currentTarget)}
                ref={(element) => {
                    setViewport(element);
                    if (element) measure(element);
                }}
            >
                <div className="happy-plugin-store-gallery__track">
                    {props.previews.map((preview, index) => (
                        <button
                            aria-label={preview.caption ?? `Preview ${String(index + 1)}`}
                            className="happy-plugin-store-gallery__shot"
                            key={preview.image.url}
                            onClick={() => setOpen(index)}
                            style={{
                                aspectRatio: `${String(preview.image.width || 16)} / ${String(preview.image.height || 10)}`,
                            }}
                            type="button"
                        >
                            <img
                                alt={preview.caption ?? ""}
                                className="happy-plugin-store-gallery__image"
                                draggable={false}
                                loading="lazy"
                                src={preview.image.url}
                            />
                        </button>
                    ))}
                </div>
            </div>
            {shown && open !== undefined ? (
                <ModalOverlay onDismiss={() => setOpen(undefined)} placement="fill">
                    <Lightbox
                        alt={shown.caption ?? "Preview"}
                        {...(shown.caption ? { caption: shown.caption } : {})}
                        imageUrl={shown.image.url}
                        navigationLabel="preview"
                        onClose={() => setOpen(undefined)}
                        {...(props.previews.length > 1
                            ? {
                                  onNext: () => setOpen((open + 1) % props.previews.length),
                                  onPrevious: () =>
                                      setOpen(
                                          (open - 1 + props.previews.length) %
                                              props.previews.length,
                                      ),
                                  position: { index: open, total: props.previews.length },
                              }
                            : {})}
                    />
                </ModalOverlay>
            ) : null}
        </section>
    );
}

/** What agents can do: one row per tool group, opening to the words for its tools. */
function PluginToolGroups(props: { readonly groups: HappyAgentPluginStore["toolGroups"] }) {
    const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
    return (
        <div className="happy-plugin-groups" data-happy-desktop-ui="happy-plugin-groups">
            {props.groups.map((group, index) => {
                const open = expanded.has(group.id);
                const count = group.tools.length;
                return (
                    <div className="happy-plugin-groups__group" key={group.id}>
                        <button
                            aria-expanded={open}
                            className="happy-plugin-groups__head"
                            onClick={() =>
                                setExpanded((current) => {
                                    const next = new Set(current);
                                    if (open) next.delete(group.id);
                                    else next.add(group.id);
                                    return next;
                                })
                            }
                            type="button"
                        >
                            <PluginToolGroupGlyph icon={group.icon} index={index} />
                            <span className="happy-plugin-groups__text">
                                <span className="happy-plugin-groups__title">{group.title}</span>
                                <span className="happy-plugin-groups__description">
                                    {group.description}
                                </span>
                            </span>
                            <span className="happy-plugin-groups__count">
                                {`${String(count)} ${count === 1 ? "action" : "actions"}`}
                                <Icon name={open ? "chevron-down" : "chevron-right"} size={14} />
                            </span>
                        </button>
                        {open ? (
                            <ul className="happy-plugin-groups__tools">
                                {group.tools.map((tool) => (
                                    <li
                                        className="happy-plugin-groups__tool"
                                        key={tool.name}
                                        {...(tool.description ? { title: tool.description } : {})}
                                    >
                                        {tool.title}
                                    </li>
                                ))}
                            </ul>
                        ) : null}
                    </div>
                );
            })}
        </div>
    );
}
