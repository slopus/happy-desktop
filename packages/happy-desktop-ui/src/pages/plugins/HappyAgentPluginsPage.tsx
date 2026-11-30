import type { CSSProperties } from "react";
import type {
    HappyAgentCustomPlugin,
    HappyAgentPlugin,
    HappyAgentPluginInstallation,
    HappyAgentPluginsSnapshot,
} from "happy-desktop-state";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { EmptyState } from "../../EmptyState";
import { ScrollArea } from "../../Scrollbar";
import { ArtifactHeader } from "../artifacts/ArtifactHeader";
import {
    PluginInstallationStatus,
    PluginMark,
    pluginInstallationTitle,
    usePluginAct,
} from "./pluginPresentation";

export interface HappyAgentPluginsPageProps {
    /** The plugins as their store holds them. */
    plugins: HappyAgentPluginsSnapshot;
    onPluginOpen: (pluginId: string) => void;
    /** Installs one plugin; rejects with the reason to show. */
    onPluginInstall: (pluginId: string) => Promise<unknown>;
    /**
     * Drawn inside a page that already has the header and the scrolling, such
     * as Settings: just the content, with no header or scrollport of its own.
     */
    embedded?: boolean;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
}

/**
 * HappyAgentPluginsPage — what the team has installed, the custom plugins
 * agents made, then every plugin the server offers. A row opens the plugin; a
 * manager installs one from its row, and anyone installs a feature plugin for
 * themselves. Custom plugins are only shown: agents make, change and delete them.
 */
export function HappyAgentPluginsPage(props: HappyAgentPluginsPageProps) {
    const snapshot = props.plugins;
    const installedCount = snapshot.installations.length;
    const customCount = snapshot.customPlugins.length;
    const installedIds = new Set(
        snapshot.installations.map((installation) => installation.pluginId),
    );
    const rowInstalled = (plugin: HappyAgentPlugin) =>
        plugin.installed ?? installedIds.has(plugin.id);
    const experimental = (plugin: HappyAgentPlugin) =>
        plugin.experimental === true || (plugin.kind === "feature" && !rowInstalled(plugin));
    const groups = [
        { title: "Available", plugins: snapshot.plugins.filter((plugin) => !experimental(plugin)) },
        { title: "Experimental", plugins: snapshot.plugins.filter(experimental) },
    ];
    const content = (
        <div className="happy-agent-plugins__content">
            {snapshot.error ? (
                <Banner tone="danger" title="Plugins may be out of date">
                    {snapshot.error.message}
                </Banner>
            ) : null}
            {snapshot.loading || snapshot.plugins.length + installedCount + customCount === 0 ? (
                <EmptyState
                    description={
                        snapshot.loading
                            ? "Reading the plugins this server offers."
                            : "This server offers no plugins yet."
                    }
                    icon={snapshot.loading ? "clock" : "plugin"}
                    size="panel"
                    title={snapshot.loading ? "Loading plugins…" : "No plugins"}
                />
            ) : (
                <>
                    <section className="happy-agent-plugins__section">
                        <h2 className="happy-agent-plugins__heading">Installed</h2>
                        {installedCount === 0 ? (
                            <p className="happy-agent-plugins__note">
                                {snapshot.manage
                                    ? "Nothing installed yet. Install a plugin below to give agents its tools."
                                    : "Nothing installed yet."}
                            </p>
                        ) : (
                            <div className="happy-agent-plugins__list" role="list">
                                {snapshot.installations.map((installation) => (
                                    <InstallationRow
                                        installation={installation}
                                        key={installation.id}
                                        onOpen={props.onPluginOpen}
                                    />
                                ))}
                            </div>
                        )}
                    </section>
                    {customCount === 0 ? null : (
                        <section className="happy-agent-plugins__section">
                            <h2 className="happy-agent-plugins__heading">Custom</h2>
                            <p className="happy-agent-plugins__note">
                                Made by agents. Ask one to add, change or remove a custom plugin.
                            </p>
                            <div className="happy-agent-plugins__list" role="list">
                                {snapshot.customPlugins.map((plugin) => (
                                    <CustomPluginRow key={plugin.id} plugin={plugin} />
                                ))}
                            </div>
                        </section>
                    )}
                    {groups
                        .filter((group) => group.plugins.length > 0)
                        .map((group) => (
                            <section className="happy-agent-plugins__section" key={group.title}>
                                <h2 className="happy-agent-plugins__heading">{group.title}</h2>
                                {snapshot.manage ||
                                group.plugins.every(
                                    (plugin) => plugin.kind === "feature",
                                ) ? null : (
                                    <p className="happy-agent-plugins__note">
                                        Only people who manage plugins can install them, except
                                        features, which everyone installs for themselves.
                                    </p>
                                )}
                                <div className="happy-agent-plugins__list" role="list">
                                    {group.plugins.map((plugin) => (
                                        <PluginRow
                                            installed={rowInstalled(plugin)}
                                            key={plugin.id}
                                            manage={snapshot.manage}
                                            onInstall={props.onPluginInstall}
                                            onOpen={props.onPluginOpen}
                                            plugin={plugin}
                                        />
                                    ))}
                                </div>
                            </section>
                        ))}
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
        "data-happy-desktop-ui": "happy-agent-plugins",
        "data-testid": props["data-testid"],
        style: props.style,
    };
    if (props.embedded) return <div {...rootProps}>{content}</div>;
    return (
        <div {...rootProps}>
            <ArtifactHeader
                className="happy-agent-plugins__header"
                subtitle={
                    snapshot.loading
                        ? "Loading…"
                        : [
                              `${String(snapshot.plugins.length)} available`,
                              `${String(installedCount)} installed`,
                              ...(customCount === 0 ? [] : [`${String(customCount)} custom`]),
                          ].join(" · ")
                }
                title="Plugins"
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

function InstallationRow(props: {
    readonly installation: HappyAgentPluginInstallation;
    readonly onOpen: (pluginId: string) => void;
}) {
    const installation = props.installation;
    return (
        <div className="happy-agent-plugins__item" role="listitem">
            <button
                className="happy-agent-plugin-row"
                data-happy-desktop-ui="happy-agent-plugin-row"
                onClick={() => props.onOpen(installation.pluginId)}
                type="button"
            >
                <PluginMark image={installation.image} size="row" />
                <span className="happy-agent-plugin-row__text">
                    <span className="happy-agent-plugin-row__name">
                        {pluginInstallationTitle(installation)}
                    </span>
                    <span className="happy-agent-plugin-row__meta">
                        {installation.kind === "feature" ? "Feature · " : null}
                        <PluginInstallationStatus installation={installation} />
                    </span>
                </span>
            </button>
        </div>
    );
}

/** A custom plugin with its skills; nothing to open or install, agents manage it. */
function CustomPluginRow(props: { readonly plugin: HappyAgentCustomPlugin }) {
    const plugin = props.plugin;
    const skillCount = plugin.skills.length;
    return (
        <div
            className="happy-agent-custom-plugin"
            data-happy-desktop-ui="happy-agent-custom-plugin"
            data-owner={plugin.owner}
            role="listitem"
        >
            <PluginMark image={plugin.image} size="row" />
            <div className="happy-agent-custom-plugin__text">
                <div className="happy-agent-custom-plugin__summary">
                    <span className="happy-agent-plugin-row__name">{plugin.name}</span>
                    <span className="happy-agent-plugin-row__meta">
                        {plugin.owner === "team" ? "Shared with the team" : "Only you"}
                        {" · "}
                        {skillCount === 0
                            ? "No skills"
                            : `${String(skillCount)} ${skillCount === 1 ? "skill" : "skills"}`}
                    </span>
                    {plugin.description ? (
                        <p className="happy-agent-custom-plugin__description">
                            {plugin.description}
                        </p>
                    ) : null}
                </div>
                {skillCount === 0 ? null : (
                    <ul aria-label="Skills" className="happy-agent-custom-plugin__skills">
                        {plugin.skills.map((skill) => (
                            <li className="happy-agent-custom-plugin__skill" key={skill.name}>
                                <span className="happy-agent-custom-plugin__skill-name">
                                    {skill.name}
                                </span>
                                {skill.description ? (
                                    <span className="happy-agent-custom-plugin__skill-description">
                                        {skill.description}
                                    </span>
                                ) : null}
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </div>
    );
}

function PluginRow(props: {
    readonly plugin: HappyAgentPlugin;
    readonly installed: boolean;
    readonly manage: boolean;
    readonly onOpen: (pluginId: string) => void;
    readonly onInstall: (pluginId: string) => Promise<unknown>;
}) {
    const plugin = props.plugin;
    const install = usePluginAct();
    // A feature plugin is the reader's own, whoever manages the team's.
    const installable = props.manage || plugin.kind === "feature";
    return (
        <div className="happy-agent-plugins__item" role="listitem">
            <button
                className="happy-agent-plugin-row"
                data-happy-desktop-ui="happy-agent-plugin-row"
                onClick={() => props.onOpen(plugin.id)}
                type="button"
            >
                <PluginMark image={plugin.image} size="row" />
                <span className="happy-agent-plugin-row__text">
                    <span className="happy-agent-plugin-row__name">{plugin.name}</span>
                    <span className="happy-agent-plugin-row__meta">
                        {plugin.catalog === "cluster" ? "Your cluster · " : null}
                        {plugin.kind === "feature" ? "Feature · " : null}
                        {install.error ??
                            plugin.installRefusal ??
                            (plugin.description || `Version ${plugin.version}`)}
                    </span>
                </span>
            </button>
            {installable && (plugin.multiInstance || !props.installed) ? (
                <div className="happy-agent-plugins__row-action">
                    <Button
                        disabled={plugin.installRefusal !== null}
                        loading={install.pending}
                        onClick={() => void install.run(() => props.onInstall(plugin.id))}
                        size="small"
                        {...(plugin.installRefusal === null
                            ? {}
                            : { title: plugin.installRefusal })}
                        variant={props.installed ? "ghost" : "secondary"}
                    >
                        {props.installed ? "Install again" : "Install"}
                    </Button>
                </div>
            ) : null}
        </div>
    );
}
