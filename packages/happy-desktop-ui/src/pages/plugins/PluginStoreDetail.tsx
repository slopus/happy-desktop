import { useState } from "react";
import type {
    HappyAgentPlugin,
    HappyAgentPluginInstallation,
    HappyAgentPluginMemberInstallation,
    HappyAgentPluginStore,
} from "happy-desktop-state";
import { formatNumber, t } from "happy-desktop-i18n";
import { Button } from "../../Button";
import { Icon } from "../../Icon";
import { Ionicon } from "../../vectorIcons/VectorIcon";
import { Lightbox } from "../../Lightbox";
import { MarkdownDocument } from "../../MarkdownDocument";
import { MenuButton } from "../../MenuButton";
import type { MenuItem } from "../../Menu";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { InstallationRename, type HappyAgentPluginPageProps } from "./HappyAgentPluginPage";
import { PluginConfigureDialog } from "./PluginConfigureDialog";
import { usePluginInstall } from "./PluginInstallDialog";
import { PluginToolGroupGlyph } from "./PluginToolGroupGlyph";
import {
    featurePluginNote,
    PluginInstallationOwnerTag,
    PluginInstallationStatus,
    PluginMark,
    PluginPrivateTag,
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
    /** Who else installed one of their own, for a reader who manages plugins. */
    readonly memberInstallations: readonly HappyAgentPluginMemberInstallation[];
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
    // One line can speak for a single installation only; several each say
    // whose they are and what they wait for in their own row.
    const single = installations.length === 1;
    const [configuring, setConfiguring] = useState(() =>
        page.configureInstallationId !== undefined
            ? page.configureInstallationId
            : page.configureOpen && configurable(installation)
              ? installation?.id
              : undefined,
    );
    const [removing, setRemoving] = useState<string>();
    const [renaming, setRenaming] = useState<string>();
    const remove = usePluginAct();
    const toggle = usePluginAct();
    const removingInstallation = installations.find((entry) => entry.id === removing);
    const renamingInstallation = installations.find((entry) => entry.id === renaming);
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
    const words = t().content.plugins;
    // Who it is for, and what is left to do when something is; how it is paid
    // is the facts row's.
    const note = [
        state !== "notInstalled" && single
            ? mine
                ? words.installedForYou
                : words.installedForTeam
            : feature
              ? words.justForYou
              : plugin.sharing
                ? pluginSharingNote(plugin.sharing)
                : words.forTeam,
        ...(state === "needsSetup" && single ? [words.connectToTurnOn] : []),
    ];
    // Each installation has its own row right below, with everything that acts on it.
    const rows = !feature && installations.length > 0;
    const others = props.memberInstallations;
    // Several installations each have their own Configure there; one here
    // could only guess which of them is meant.
    const several = installations.length > 1 && plugin.multiInstance;
    const mainPill =
        state === "notInstalled" ? (
            <PluginStorePill
                action="install"
                disabled={!installable || plugin.installRefusal !== null}
                loading={install.pending}
                onPress={installAndConfigure}
                size="large"
                {...(!installable
                    ? { title: words.managersInstall }
                    : plugin.installRefusal
                      ? { title: plugin.installRefusal }
                      : {})}
            />
        ) : several ? null : configurable(installation) ? (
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
                                label: words.installAgain,
                                icon: "plus" as const,
                            },
                        ]
                      : []),
                  ...(feature && manageable && installation.available
                      ? [
                            {
                                kind: "item" as const,
                                id: "remove",
                                label: words.uninstall,
                                icon: "trash" as const,
                            },
                        ]
                      : []),
              ];
    /** What one installation's own row offers beside Configure. */
    const rowItems = (entry: HappyAgentPluginInstallation): MenuItem[] =>
        !pluginInstallationManageable(entry, props.manage) || !entry.available
            ? []
            : [
                  ...(page.onLabelChange
                      ? [
                            {
                                kind: "item" as const,
                                id: "rename",
                                label: t().common.action.rename,
                                icon: "edit" as const,
                            },
                        ]
                      : []),
                  ...(page.onEnabledChange
                      ? [
                            {
                                kind: "item" as const,
                                id: "enabled",
                                label:
                                    entry.owner === "me"
                                        ? words.onForYourAgents
                                        : words.onForServer,
                                checked: entry.enabled,
                                toggle: true,
                            },
                        ]
                      : []),
                  {
                      kind: "item" as const,
                      id: "remove",
                      label: t().common.action.remove,
                      icon: "trash" as const,
                      danger: true,
                  },
              ];
    const rowSelect = (entry: HappyAgentPluginInstallation, id: string) => {
        if (id === "rename") setRenaming(entry.id);
        if (id === "remove") setRemoving(entry.id);
        if (id === "enabled" && page.onEnabledChange)
            void toggle.run(() => page.onEnabledChange!(entry.id, !entry.enabled));
    };
    const menuSelect = (id: string) => {
        if (id === "again") installAndConfigure();
        if (id === "remove") setRemoving(installation!.id);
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
                                label={words.moreFor({ name: plugin.name })}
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
            {state === "needsSetup" && single ? (
                <PluginStoreNotice title={words.oneStepLeft} tone="attention">
                    {manageable
                        ? mine
                            ? words.connectSoYourAgents({ name: plugin.name })
                            : words.connectSoAgents({ name: plugin.name })
                        : words.managerMustConnect({ name: plugin.name })}
                </PluginStoreNotice>
            ) : null}
            {single && installation?.enabled === false ? (
                <PluginStoreNotice title={words.offTitle} tone="danger">
                    {words.offText}
                </PluginStoreNotice>
            ) : null}
            {installation?.status === "failed" && installation.error ? (
                <PluginStoreNotice title={words.installFailed} tone="danger">
                    {installation.error}
                </PluginStoreNotice>
            ) : null}
            {rows || others.length > 0 ? (
                <section className="happy-plugin-store-page__section">
                    <h2 className="happy-plugin-store-page__heading">
                        {words.installedCount({
                            count: (rows ? installations.length : 0) + others.length,
                        })}
                    </h2>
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
                                        {words.configure}
                                    </Button>
                                ) : null}
                                {rowItems(entry).length > 0 ? (
                                    <MenuButton
                                        icon="more"
                                        items={rowItems(entry)}
                                        label={words.moreFor({
                                            name: pluginInstallationTitle(entry),
                                        })}
                                        onSelect={(id) => rowSelect(entry, id)}
                                        size="small"
                                        variant="ghost"
                                    />
                                ) : null}
                            </div>
                        ))}
                        {others.map((entry, index) => (
                            <div
                                className="happy-plugin-store-page__installation"
                                data-happy-desktop-ui="plugin-member-installation"
                                key={`${entry.userId}-${index}`}
                            >
                                <span className="happy-plugin-store-page__installation-name">
                                    {entry.name ?? words.someMember}
                                </span>
                                <PluginPrivateTag label={words.private} />
                                <PluginInstallationStatus
                                    installation={{ status: entry.status, available: true }}
                                />
                            </div>
                        ))}
                    </div>
                    {others.length > 0 ? (
                        <p className="happy-plugin-store-page__note">{words.memberPrivateNote}</p>
                    ) : null}
                </section>
            ) : null}
            <PluginFacts
                actionCount={actionCount}
                groupCount={groupCount}
                mine={state === "notInstalled" || !single ? null : mine}
                plugin={plugin}
                state={state}
            />
            {previews.length > 0 ? <PluginPreviewGallery previews={previews} /> : null}
            {groupCount > 0 ? (
                <section className="happy-plugin-store-page__section">
                    <h2 className="happy-plugin-store-page__heading">{words.whatAgentsCanDo}</h2>
                    <PluginToolGroups groups={store.toolGroups} />
                </section>
            ) : null}
            <div className="happy-plugin-store-page__columns">
                <section className="happy-plugin-store-page__section happy-plugin-store-page__about">
                    <h2 className="happy-plugin-store-page__heading">{words.about}</h2>
                    <MarkdownDocument
                        className="happy-plugin-store-page__about-text"
                        flow="inline"
                        text={store.about || plugin.description}
                    />
                    {feature ? (
                        <p className="happy-plugin-store-page__note">{featurePluginNote()}</p>
                    ) : null}
                </section>
                <section className="happy-plugin-store-page__section happy-plugin-store-page__info">
                    <h2 className="happy-plugin-store-page__heading">{words.information}</h2>
                    <dl className="happy-plugin-store-page__facts-list">
                        {[
                            [words.madeBy, store.publisher.name || "—"],
                            [words.category, store.category.title],
                            [words.pricingLabel, pluginPricingLabel(store.pricing.kind)],
                            ...(plugin.sharing
                                ? [[words.sharing, pluginSharingLabel(plugin.sharing)]]
                                : []),
                            ...(state === "notInstalled" || !single
                                ? []
                                : [[words.installedFor, mine ? words.justYou : words.wholeTeam]]),
                            [words.versionLabel, plugin.version],
                        ].map(([label, value]) => (
                            <div className="happy-plugin-store-page__info-row" key={label}>
                                <dt>{label}</dt>
                                <dd>{value}</dd>
                            </div>
                        ))}
                    </dl>
                </section>
            </div>
            {configuringInstallation ? (
                <PluginConfigureDialog
                    installation={configuringInstallation}
                    manage={pluginInstallationManageable(configuringInstallation, props.manage)}
                    onClose={() => setConfiguring(undefined)}
                    onConfigure={page.onConfigure}
                    onConnect={page.onConnect}
                    {...(page.onConnectLink ? { onConnectLink: page.onConnectLink } : {})}
                    onDisconnect={page.onDisconnect}
                    plugin={plugin}
                    {...(page.onDefaultToolGroupsChange
                        ? { onDefaultToolGroupsChange: page.onDefaultToolGroupsChange }
                        : {})}
                    {...(page.onLinkOpen ? { onLinkOpen: page.onLinkOpen } : {})}
                />
            ) : null}
            {install.dialog}
            {renamingInstallation && page.onLabelChange ? (
                <InstallationRename
                    installation={renamingInstallation}
                    onClose={() => setRenaming(undefined)}
                    onLabelChange={page.onLabelChange}
                />
            ) : null}
            {removingInstallation ? (
                <ModalOverlay onDismiss={() => setRemoving(undefined)}>
                    <Modal
                        footer={
                            <>
                                <Button onClick={() => setRemoving(undefined)} variant="ghost">
                                    {t().common.action.cancel}
                                </Button>
                                <Button
                                    onClick={() => {
                                        setRemoving(undefined);
                                        void remove.run(() =>
                                            page.onRemove(removingInstallation.id),
                                        );
                                    }}
                                    variant={feature ? "primary" : "danger"}
                                >
                                    {feature ? words.uninstall : words.removePlugin}
                                </Button>
                            </>
                        }
                        onClose={() => setRemoving(undefined)}
                        size="small"
                        title={
                            feature
                                ? words.uninstallTitle({
                                      name: pluginInstallationTitle(removingInstallation),
                                  })
                                : words.removeTitle({
                                      name: pluginInstallationTitle(removingInstallation),
                                  })
                        }
                        {...(feature ? {} : { tone: "danger" as const })}
                    >
                        <p className="happy-plugin-store-page__note">
                            {feature ? featurePluginNote() : words.removeNote}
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
function sharingFact(sharing: NonNullable<HappyAgentPlugin["sharing"]>): {
    readonly label: string;
    readonly value: string;
    readonly detail: string;
} {
    const words = t().content.plugins;
    switch (sharing) {
        case "teamOnly":
            return { label: words.for, value: words.wholeTeam, detail: words.alwaysTeams };
        case "team":
            return { label: words.for, value: words.wholeTeam, detail: words.orJustYou };
        case "private":
            return { label: words.for, value: words.justYou, detail: words.orWholeTeam };
        case "privateOnly":
            return { label: words.for, value: words.justYou, detail: words.alwaysYours };
    }
}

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
    const words = t().content.plugins;
    const facts: {
        readonly label: string;
        readonly value: string;
        readonly detail: string | null;
        readonly tone?: "ready" | "attention";
    }[] = [
        ...(props.groupCount > 0
            ? [
                  {
                      label: words.actions,
                      value: formatNumber(props.actionCount),
                      detail: words.inGroups({ count: props.groupCount }),
                  },
              ]
            : []),
        {
            label: words.pricingLabel,
            value: pluginPricingLabel(store.pricing.kind),
            detail: store.pricing.note,
        },
        !props.plugin.authRequired
            ? {
                  label: words.setup,
                  value: t().common.state.none,
                  detail: words.worksRightAway,
                  tone: "ready",
              }
            : props.state === "ready"
              ? {
                    label: words.setup,
                    value: words.connected,
                    detail: words.readyForAgents,
                    tone: "ready",
                }
              : {
                    label: words.setup,
                    value: words.signIn,
                    detail:
                        props.state === "needsSetup"
                            ? words.notConnectedYet
                            : words.afterInstalling,
                    ...(props.state === "needsSetup" ? { tone: "attention" as const } : {}),
                },
        {
            label: words.madeBy,
            value: store.publisher.name || "—",
            detail: store.publisher.builtIn ? words.builtIn : null,
        },
        ...(props.mine !== null
            ? [
                  {
                      label: words.for,
                      value: props.mine ? words.justYou : words.wholeTeam,
                      detail: words.installed,
                  },
              ]
            : props.plugin.kind === "feature"
              ? [{ label: words.for, value: words.justYou, detail: words.inEveryTeam }]
              : props.plugin.sharing
                ? [sharingFact(props.plugin.sharing)]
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
    const words = t().content.plugins;
    return (
        <section className="happy-plugin-store-page__section">
            <div className="happy-plugin-store-page__heading-row">
                <h2 className="happy-plugin-store-page__heading">{words.preview}</h2>
                <span className="happy-plugin-store-gallery__arrows">
                    <Button
                        aria-label={words.previousPreview}
                        disabled={ends.start}
                        icon="chevron-left"
                        iconOnly
                        onClick={() => step(-1)}
                        size="small"
                        variant="secondary"
                    />
                    <Button
                        aria-label={words.nextPreview}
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
                            aria-label={
                                preview.caption ?? words.previewNumber({ number: index + 1 })
                            }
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
                        alt={shown.caption ?? words.preview}
                        {...(shown.caption ? { caption: shown.caption } : {})}
                        imageUrl={shown.image.url}
                        navigationLabel={words.previewNoun}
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
                                {t().content.plugins.actionCount({ count })}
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
