import { useState, type CSSProperties, type ReactNode } from "react";
import type {
    HappyAgentCustomPlugin,
    HappyAgentPlugin,
    HappyAgentPluginInstallation,
    HappyAgentPluginOwner,
    HappyAgentPluginsSnapshot,
} from "happy-desktop-state";
import { formatList, formatNumber, t } from "happy-desktop-i18n";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { EmptyState } from "../../EmptyState";
import { ScrollArea } from "../../Scrollbar";
import { SegmentedControl } from "../../SegmentedControl";
import { TextField } from "../../TextField";
import { ArtifactHeader } from "../artifacts/ArtifactHeader";
import type { HappyAgentPluginPageProps } from "./HappyAgentPluginPage";
import { PluginConfigureDialog } from "./PluginConfigureDialog";
import { usePluginInstall } from "./PluginInstallDialog";
import {
    PluginInstallationOwnerTag,
    PluginInstallationStatus,
    PluginMark,
    PluginSharingTag,
    PluginStorePill,
    pluginConfigurable,
    pluginInstallable,
    pluginInstallationImage,
    pluginInstallationManageable,
    pluginInstallationTitle,
    pluginStoreAction,
    type PluginStoreAction,
} from "./pluginPresentation";

export interface HappyAgentPluginsPageProps {
    /** The plugins as their store holds them. */
    plugins: HappyAgentPluginsSnapshot;
    onPluginOpen: (pluginId: string) => void;
    /**
     * Installs one plugin, the team's or the reader's own as they chose where
     * the plugin asks, and answers the new installation's ID; rejects with the
     * reason to show.
     */
    onPluginInstall: (pluginId: string, owner?: HappyAgentPluginOwner) => Promise<string>;
    /**
     * How the setup dialog that follows an install signs the installation in.
     * Absent, installing leaves the setup to the plugin's page.
     */
    setup?: Pick<
        HappyAgentPluginPageProps,
        | "onConfigure"
        | "onConnect"
        | "onConnectLink"
        | "onDisconnect"
        | "onDefaultToolGroupsChange"
        | "onLinkOpen"
        | "formSource"
    >;
    /**
     * Shows which policies apply to a custom plugin and its tools; absent
     * where the server cannot say.
     */
    onPoliciesOpen?: (installationId: string, name: string) => void;
    /**
     * Drawn inside a page that already has the header and the scrolling, such
     * as Settings: just the content, with no header or scrollport of its own.
     */
    embedded?: boolean;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

type StoreTab = "discover" | "installed" | "team";

/** A plugin with no store page stands on a shelf of its own, after every category. */
function otherShelf() {
    return {
        id: "",
        title: t().content.plugins.moreShelf,
        order: Number.MAX_SAFE_INTEGER,
    } as const;
}

/**
 * HappyAgentPluginsPage — the plugin store. Discover offers every plugin the
 * server has, installed or not, each holding its place: the featured plugins,
 * then a shelf per category; Installed lists the team's installations; Made by
 * your team lists the custom plugins agents made. Each row has one pill:
 * Install, Open, or Configure while it waits for setup. Installing goes
 * straight on to the setup dialog when there is anything to set up. A row
 * opens the plugin's page.
 */
export function HappyAgentPluginsPage(props: HappyAgentPluginsPageProps) {
    const snapshot = props.plugins;
    const [tab, setTab] = useState<StoreTab>("discover");
    const [query, setQuery] = useState("");
    // The installation an install from this page just made, set the moment the
    // install answers; its setup dialog shows once the list has read it back.
    const [configuring, setConfiguring] = useState<string>();
    const setup = props.setup;
    const install = async (pluginId: string, owner?: HappyAgentPluginOwner): Promise<string> => {
        const installationId = await props.onPluginInstall(pluginId, owner);
        setConfiguring(installationId);
        return installationId;
    };
    const configuringInstallation = snapshot.installations.find(
        (installation) => installation.id === configuring,
    );
    const configuringPlugin = snapshot.plugins.find(
        (plugin) => plugin.id === configuringInstallation?.pluginId,
    );
    const customCount = snapshot.customPlugins.length;
    const search = query.trim().toLowerCase();
    const matches = (plugin: HappyAgentPlugin) =>
        plugin.name.toLowerCase().includes(search) ||
        (plugin.store?.tagline ?? plugin.description).toLowerCase().includes(search) ||
        (plugin.store?.category.title ?? "").toLowerCase().includes(search);
    const row = (plugin: HappyAgentPlugin) => (
        <PluginShelfRow
            key={plugin.id}
            manage={snapshot.manage}
            onInstall={install}
            onOpen={props.onPluginOpen}
            plugin={plugin}
            installed={
                plugin.kind === "feature"
                    ? 0
                    : [...snapshot.installations, ...(snapshot.memberInstallations ?? [])].filter(
                          (entry) => entry.pluginId === plugin.id,
                      ).length
            }
        />
    );
    const shelves = new Map<
        string,
        { title: string; order: number; plugins: HappyAgentPlugin[] }
    >();
    // Discover keeps every plugin on its shelf: installing one changes its pill, never its place.
    const words = t().content.plugins;
    for (const plugin of snapshot.plugins) {
        const category = plugin.store?.category ?? otherShelf();
        const shelf = shelves.get(category.id) ?? {
            title: category.title,
            order: category.order,
            plugins: [],
        };
        shelf.plugins.push(plugin);
        shelves.set(category.id, shelf);
    }
    const featured = snapshot.plugins.filter((plugin) => plugin.store?.featured);
    const empty = snapshot.plugins.length + snapshot.installations.length + customCount === 0;
    const body =
        snapshot.loading || empty ? (
            <EmptyState
                description={snapshot.loading ? words.loadingDescription : words.noPlugins}
                icon={snapshot.loading ? "clock" : "plugin"}
                size="panel"
                title={snapshot.loading ? words.loadingPlugins : words.noPluginsTitle}
            />
        ) : search ? (
            ((found) =>
                found.length === 0 ? (
                    <p className="happy-plugin-store__note">
                        {words.noMatch({ query: query.trim() })}
                    </p>
                ) : (
                    <section className="happy-plugin-store__shelf">
                        <ShelfHeading title={words.results} />
                        <div className="happy-plugin-store__grid" role="list">
                            {found.map(row)}
                        </div>
                    </section>
                ))(snapshot.plugins.filter(matches))
        ) : tab === "installed" ? (
            snapshot.installations.length === 0 ? (
                <p className="happy-plugin-store__note">{words.nothingInstalled}</p>
            ) : (
                <div className="happy-plugin-store__grid" role="list">
                    {snapshot.installations.map((installation) => (
                        <InstallationShelfRow
                            installation={installation}
                            key={installation.id}
                            onOpen={props.onPluginOpen}
                            plugin={snapshot.plugins.find(
                                (entry) => entry.id === installation.pluginId,
                            )}
                        />
                    ))}
                </div>
            )
        ) : tab === "team" ? (
            customCount === 0 ? (
                <p className="happy-plugin-store__note">{words.nothingCustom}</p>
            ) : (
                <>
                    <p className="happy-plugin-store__note">{words.customNote}</p>
                    <div className="happy-plugin-store__grid" role="list">
                        {snapshot.customPlugins.map((plugin) => (
                            <CustomPluginRow
                                key={plugin.id}
                                {...(props.onPoliciesOpen
                                    ? { onPoliciesOpen: props.onPoliciesOpen }
                                    : {})}
                                plugin={plugin}
                            />
                        ))}
                    </div>
                </>
            )
        ) : (
            <>
                {featured.length === 0 ? null : (
                    <div className="happy-plugin-store__featured">
                        {featured.slice(0, 2).map((plugin) => (
                            <FeaturedCard
                                key={plugin.id}
                                manage={snapshot.manage}
                                onInstall={install}
                                onOpen={props.onPluginOpen}
                                plugin={plugin}
                            />
                        ))}
                    </div>
                )}
                {[...shelves.values()]
                    .sort((left, right) => left.order - right.order)
                    .map((shelf) => (
                        <section className="happy-plugin-store__shelf" key={shelf.title}>
                            <ShelfHeading title={shelf.title} />
                            <div className="happy-plugin-store__grid" role="list">
                                {shelf.plugins.map(row)}
                            </div>
                        </section>
                    ))}
            </>
        );
    const content = (
        <div className="happy-plugin-store__content">
            {snapshot.error ? (
                <Banner tone="danger" title={words.outOfDate}>
                    {snapshot.error.message}
                </Banner>
            ) : null}
            <div className="happy-plugin-store__bar">
                <SegmentedControl
                    aria-label={words.tabs}
                    onChange={(value) => setTab(value as StoreTab)}
                    segments={[
                        { value: "discover", label: words.discover },
                        {
                            value: "installed",
                            label: words.installed,
                            ...(snapshot.installations.length === 0
                                ? {}
                                : { badge: formatNumber(snapshot.installations.length) }),
                        },
                        {
                            value: "team",
                            label: words.madeByTeam,
                            ...(customCount === 0 ? {} : { badge: formatNumber(customCount) }),
                        },
                    ]}
                    size="small"
                    value={tab}
                />
                <TextField
                    aria-label={words.searchPlugins}
                    className="happy-plugin-store__search"
                    leadingIcon="search"
                    onValueChange={setQuery}
                    placeholder={words.searchPlugins}
                    size="small"
                    type="search"
                    value={query}
                />
            </div>
            {body}
            {setup &&
            configuringPlugin &&
            configuringInstallation &&
            pluginConfigurable(configuringPlugin, configuringInstallation, snapshot.manage) ? (
                <PluginConfigureDialog
                    installation={configuringInstallation}
                    key={configuringInstallation.id}
                    manage={pluginInstallationManageable(configuringInstallation, snapshot.manage)}
                    onClose={() => setConfiguring(undefined)}
                    onConfigure={setup.onConfigure}
                    onConnect={setup.onConnect}
                    {...(setup.onConnectLink ? { onConnectLink: setup.onConnectLink } : {})}
                    onDisconnect={setup.onDisconnect}
                    plugin={configuringPlugin}
                    {...(setup.onDefaultToolGroupsChange
                        ? { onDefaultToolGroupsChange: setup.onDefaultToolGroupsChange }
                        : {})}
                    {...(setup.onLinkOpen ? { onLinkOpen: setup.onLinkOpen } : {})}
                    {...(setup.formSource ? { formSource: setup.formSource } : {})}
                />
            ) : null}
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
        "data-happy-desktop-ui": "happy-agent-plugins",
        "data-testid": props["data-testid"],
        style: props.style,
    };
    if (props.embedded) return <div {...rootProps}>{content}</div>;
    return (
        <div {...rootProps}>
            <ArtifactHeader className="happy-agent-plugins__header" title={words.title} />
            <ScrollArea
                className="happy-agent-plugins__scroll"
                viewportClassName="happy-agent-plugins__scroll-viewport"
            >
                {content}
            </ScrollArea>
        </div>
    );
}

function ShelfHeading(props: { readonly title: string }) {
    return (
        <div className="happy-plugin-store__shelf-heading">
            <h2 className="happy-plugin-store__shelf-title">{props.title}</h2>
        </div>
    );
}

/**
 * What pressing a plugin's pill does: Install installs it, asking first whose
 * it is where the plugin lets the installer choose; Open and Configure open
 * its page, where the setup is.
 */
function usePluginPill(props: {
    readonly plugin: HappyAgentPlugin;
    readonly manage: boolean;
    readonly onOpen: (pluginId: string) => void;
    readonly onInstall: (pluginId: string, owner?: HappyAgentPluginOwner) => Promise<unknown>;
}): {
    readonly action: PluginStoreAction;
    readonly pending: boolean;
    readonly error: string | undefined;
    readonly refusal: string | null;
    readonly dialog: ReactNode;
    press(): void;
} {
    const plugin = props.plugin;
    const install = usePluginInstall({
        plugin,
        manage: props.manage,
        onInstall: (owner) => props.onInstall(plugin.id, owner),
    });
    const action = pluginStoreAction(plugin);
    // A feature plugin, and one that may be the reader's own, they install
    // whoever manages the team's.
    const refusal =
        action !== "install"
            ? null
            : (plugin.installRefusal ??
              (pluginInstallable(plugin, props.manage)
                  ? null
                  : t().content.plugins.managersInstallThem));
    return {
        action,
        pending: install.pending,
        error: install.error,
        refusal,
        dialog: install.dialog,
        press: () => (action === "install" ? install.press() : props.onOpen(plugin.id)),
    };
}

function PluginShelfRow(props: {
    readonly plugin: HappyAgentPlugin;
    /** How many installations of it the reader knows of, theirs, the team's and other members'. */
    readonly installed: number;
    readonly manage: boolean;
    readonly onOpen: (pluginId: string) => void;
    readonly onInstall: (pluginId: string, owner?: HappyAgentPluginOwner) => Promise<unknown>;
}) {
    const plugin = props.plugin;
    const pill = usePluginPill(props);
    return (
        <div
            className="happy-plugin-store-row"
            data-happy-desktop-ui="happy-plugin-store-row"
            role="listitem"
        >
            <button
                className="happy-plugin-store-row__open"
                onClick={() => props.onOpen(plugin.id)}
                type="button"
            >
                <PluginMark image={plugin.image} size="tile" />
                <span className="happy-plugin-store-row__text">
                    <span className="happy-plugin-store-row__title">
                        <span className="happy-plugin-store-row__name">{plugin.name}</span>
                        <PluginSharingTag plugin={plugin} />
                    </span>
                    <span
                        className="happy-plugin-store-row__tagline"
                        data-tone={pill.error ? "error" : undefined}
                    >
                        {pill.error ?? (plugin.store?.tagline || plugin.description)}
                    </span>
                    {props.installed === 0 ? null : (
                        <span className="happy-plugin-store-row__meta">
                            {t().content.plugins.installedCount({ count: props.installed })}
                        </span>
                    )}
                </span>
            </button>
            <PluginStorePill
                action={pill.action}
                disabled={pill.refusal !== null}
                loading={pill.pending}
                onPress={pill.press}
                {...(pill.refusal === null ? {} : { title: pill.refusal })}
            />
            {pill.dialog}
        </div>
    );
}

function InstallationShelfRow(props: {
    readonly installation: HappyAgentPluginInstallation;
    readonly plugin: HappyAgentPlugin | undefined;
    readonly onOpen: (pluginId: string) => void;
}) {
    const installation = props.installation;
    const ready = installation.status === "active";
    return (
        <div
            className="happy-plugin-store-row"
            data-happy-desktop-ui="happy-plugin-store-row"
            role="listitem"
        >
            <button
                className="happy-plugin-store-row__open"
                onClick={() => props.onOpen(installation.pluginId)}
                type="button"
            >
                <PluginMark image={pluginInstallationImage(installation)} size="tile" />
                <span className="happy-plugin-store-row__text">
                    <span className="happy-plugin-store-row__title">
                        <span className="happy-plugin-store-row__name">
                            {pluginInstallationTitle(installation)}
                        </span>
                        <PluginInstallationOwnerTag installation={installation} />
                    </span>
                    <span className="happy-plugin-store-row__tagline">
                        <PluginInstallationStatus installation={installation} />
                    </span>
                </span>
            </button>
            {installation.available &&
            (installation.status === "active" ||
                installation.status === "notConfigured" ||
                installation.status === "methodUnavailable") ? (
                <PluginStorePill
                    action={ready ? "open" : "configure"}
                    onPress={() => props.onOpen(installation.pluginId)}
                />
            ) : null}
        </div>
    );
}

/** A plugin the store puts first, on its own artwork. */
function FeaturedCard(props: {
    readonly plugin: HappyAgentPlugin;
    readonly manage: boolean;
    readonly onOpen: (pluginId: string) => void;
    readonly onInstall: (pluginId: string, owner?: HappyAgentPluginOwner) => Promise<unknown>;
}) {
    const plugin = props.plugin;
    const featured = plugin.store?.featured;
    const pill = usePluginPill(props);
    if (!featured) return null;
    return (
        <article
            className="happy-plugin-store-feature"
            data-happy-desktop-ui="happy-plugin-store-feature"
        >
            <button
                aria-label={plugin.name}
                className="happy-plugin-store-feature__art"
                onClick={() => props.onOpen(plugin.id)}
                type="button"
            >
                <img
                    alt=""
                    className="happy-plugin-store-feature__image"
                    draggable={false}
                    src={featured.image.url}
                />
                <span className="happy-plugin-store-feature__words">
                    {featured.eyebrow ? (
                        <span className="happy-plugin-store-feature__eyebrow">
                            {featured.eyebrow}
                        </span>
                    ) : null}
                    <span className="happy-plugin-store-feature__headline">
                        {featured.headline}
                    </span>
                </span>
            </button>
            <div className="happy-plugin-store-feature__foot">
                <PluginMark image={plugin.image} size="feature" />
                <span className="happy-plugin-store-row__text">
                    <span className="happy-plugin-store-row__title">
                        <span className="happy-plugin-store-feature__name">{plugin.name}</span>
                        <PluginSharingTag plugin={plugin} />
                    </span>
                    <span className="happy-plugin-store-feature__tagline">
                        {pill.error ?? plugin.store?.tagline}
                    </span>
                </span>
                <PluginStorePill
                    action={pill.action}
                    disabled={pill.refusal !== null}
                    loading={pill.pending}
                    onArtwork
                    onPress={pill.press}
                    {...(pill.refusal === null ? {} : { title: pill.refusal })}
                />
            </div>
            {pill.dialog}
        </article>
    );
}

/**
 * A plugin agents made: its skills say what it is; agents change it, so all
 * there is to open is which policies apply to it.
 */
function CustomPluginRow(props: {
    readonly plugin: HappyAgentCustomPlugin;
    readonly onPoliciesOpen?: HappyAgentPluginsPageProps["onPoliciesOpen"];
}) {
    const { plugin, onPoliciesOpen } = props;
    const { installationId } = plugin;
    const skillCount = plugin.skills.length;
    const words = t().content.plugins;
    return (
        <div
            className="happy-plugin-store-row"
            data-happy-desktop-ui="happy-agent-custom-plugin"
            data-owner={plugin.owner}
            role="listitem"
            title={formatList(
                plugin.skills.map((skill) => skill.name),
                { type: "unit", style: "short" },
            )}
        >
            <span className="happy-plugin-store-row__open" data-static="">
                <PluginMark image={plugin.image} size="tile" />
                <span className="happy-plugin-store-row__text">
                    <span className="happy-plugin-store-row__name">{plugin.name}</span>
                    <span className="happy-plugin-store-row__tagline">
                        {plugin.description ||
                            (skillCount === 0 ? words.docs : words.skills({ count: skillCount }))}
                    </span>
                    <span className="happy-plugin-store-row__meta">
                        {plugin.owner === "team" ? words.sharedWithTeam : words.onlyYou}
                        {skillCount === 0 ? "" : ` · ${words.skills({ count: skillCount })}`}
                    </span>
                </span>
            </span>
            {onPoliciesOpen && installationId !== null ? (
                <Button
                    aria-label={t().settingsAccess.policies.title}
                    icon="shield"
                    iconOnly
                    onClick={() => onPoliciesOpen(installationId, plugin.name)}
                    size="small"
                    title={t().settingsAccess.policies.title}
                    variant="ghost"
                />
            ) : null}
        </div>
    );
}
