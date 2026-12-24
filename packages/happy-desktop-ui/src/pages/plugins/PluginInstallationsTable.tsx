import type { ReactNode } from "react";
import type {
    HappyAgentPluginInstallation,
    HappyAgentPluginMemberInstallation,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { Avatar } from "../../Avatar";
import { Icon } from "../../Icon";
import { Ionicon } from "../../vectorIcons/VectorIcon";
import {
    PluginInstallationStatus,
    PluginMark,
    pluginInstallationImage,
} from "./pluginPresentation";

/** A member of the server, as a plugin's page names who installed one of their own. */
export interface PluginPerson {
    readonly userId: string;
    readonly name: string;
    readonly imageUrl?: string;
    /** The reader. */
    readonly self: boolean;
}

/**
 * Every installation of a plugin the reader knows of, as one table drawn like
 * the inference accounts: the team's first, then people's own, the reader's
 * leading and marked as theirs. What each is connected to has a column of its
 * own, so a name that says something else shows.
 */
export function PluginInstallationsTable(props: {
    readonly installations: readonly HappyAgentPluginInstallation[];
    /** Other people's own, for a reader who manages plugins. */
    readonly others: readonly HappyAgentPluginMemberInstallation[];
    readonly people: readonly PluginPerson[];
    /** What acts on one installation, at its row's end. */
    actions(installation: HappyAgentPluginInstallation): ReactNode;
}) {
    const words = t().content.plugins;
    const team = props.installations.filter((entry) => entry.owner !== "me");
    const mine = props.installations.filter((entry) => entry.owner === "me");
    const self = props.people.find((person) => person.self);
    const others = props.others
        .map((entry) => {
            const person = props.people.find((candidate) => candidate.userId === entry.userId);
            return { entry, person, name: person?.name ?? entry.name ?? words.someMember };
        })
        .sort((left, right) => left.name.localeCompare(right.name));
    return (
        <div
            aria-label={words.installed}
            className="happy-plugin-installations"
            data-happy-desktop-ui="plugin-installations"
            role="table"
        >
            {team.length > 0 ? (
                <Group icon="people-outline" name={words.wholeTeam}>
                    {team.map((entry) => (
                        <Row
                            actions={props.actions(entry)}
                            connected={connectedTo(entry)}
                            key={entry.id}
                            mark={<PluginMark image={pluginInstallationImage(entry)} size="row" />}
                            name={entry.label ?? entry.presentation?.name ?? entry.name}
                            status={statusOf(entry)}
                        />
                    ))}
                </Group>
            ) : null}
            {mine.length + others.length > 0 ? (
                <Group icon="person-outline" name={words.installationsPeople}>
                    {mine.map((entry) => (
                        <Row
                            actions={props.actions(entry)}
                            connected={connectedTo(entry)}
                            key={entry.id}
                            mark={
                                <Avatar
                                    initials={(self?.name ?? words.you).slice(0, 1).toUpperCase()}
                                    size="sm"
                                    {...(self ? { placeholderSeed: self.userId } : {})}
                                    {...(self?.imageUrl ? { imageUrl: self.imageUrl } : {})}
                                />
                            }
                            name={
                                self
                                    ? t().settingsGeneral.members.you({ name: self.name })
                                    : words.you
                            }
                            status={statusOf(entry)}
                            {...(entry.label ? { sub: entry.label } : {})}
                        />
                    ))}
                    {others.map(({ entry, person, name }, index) => (
                        <Row
                            connected={
                                <span
                                    className="happy-plugin-installations__private"
                                    title={words.memberPrivateNote}
                                >
                                    <Icon name="lock" size={12} />
                                    {words.private}
                                </span>
                            }
                            key={`${entry.userId}-${String(index)}`}
                            mark={
                                <Avatar
                                    initials={name.slice(0, 1).toUpperCase()}
                                    placeholderSeed={entry.userId}
                                    size="sm"
                                    {...(person?.imageUrl ? { imageUrl: person.imageUrl } : {})}
                                />
                            }
                            name={name}
                            status={
                                <PluginInstallationStatus
                                    installation={{ status: entry.status, available: true }}
                                />
                            }
                        />
                    ))}
                </Group>
            ) : null}
        </div>
    );
}

/** Its setup's state, or that it is switched off, which wins: agents get nothing then. */
function statusOf(installation: HappyAgentPluginInstallation): ReactNode {
    return installation.enabled ? (
        <PluginInstallationStatus installation={installation} />
    ) : (
        <span className="happy-agent-plugin-status" data-tone="muted">
            <span aria-hidden="true" className="happy-agent-plugin-status__dot" />
            {t().content.plugins.off}
        </span>
    );
}

/** What the service calls itself, once signed in; the plugin's name where it does not say. */
function connectedTo(installation: HappyAgentPluginInstallation): ReactNode {
    if (installation.status !== "active")
        return (
            <span className="happy-plugin-installations__muted">
                {t().content.plugins.notConnectedYet}
            </span>
        );
    return installation.presentation?.name ?? installation.name;
}

/** Whose the rows under it are, then the column names. */
function Group(props: {
    readonly icon: "people-outline" | "person-outline";
    readonly name: string;
    readonly children: ReactNode;
}) {
    const words = t().content.plugins;
    return (
        <div
            aria-label={props.name}
            className="happy-plugin-installations__group"
            data-happy-desktop-ui="plugin-installations-group"
            role="rowgroup"
        >
            <span className="happy-plugin-installations__title">
                <Ionicon name={props.icon} size={16} />
                {props.name}
            </span>
            <div className="happy-plugin-installations__head" role="row">
                <span role="columnheader">{words.columnName}</span>
                <span role="columnheader">{words.columnConnectedTo}</span>
                <span role="columnheader">{words.columnStatus}</span>
                <span />
            </div>
            {props.children}
        </div>
    );
}

function Row(props: {
    readonly mark: ReactNode;
    readonly name: string;
    readonly sub?: string;
    readonly connected: ReactNode;
    readonly status: ReactNode;
    readonly actions?: ReactNode;
}) {
    return (
        <div
            className="happy-plugin-installations__row"
            data-happy-desktop-ui="plugin-installation"
            role="row"
        >
            <span className="happy-plugin-installations__name-cell" role="cell">
                <span className="happy-plugin-installations__mark">{props.mark}</span>
                <span className="happy-plugin-installations__name-stack">
                    <span className="happy-plugin-installations__name" title={props.name}>
                        {props.name}
                    </span>
                    {props.sub ? (
                        <span className="happy-plugin-installations__sub" title={props.sub}>
                            {props.sub}
                        </span>
                    ) : null}
                </span>
            </span>
            <span className="happy-plugin-installations__connected" role="cell">
                {props.connected}
            </span>
            <span className="happy-plugin-installations__status" role="cell">
                {props.status}
            </span>
            <span className="happy-plugin-installations__actions" role="cell">
                {props.actions}
            </span>
        </div>
    );
}
