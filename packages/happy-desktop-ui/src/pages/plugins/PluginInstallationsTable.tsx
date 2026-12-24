import type { ReactNode } from "react";
import type {
    HappyAgentPlugin,
    HappyAgentPluginInstallation,
    HappyAgentPluginMemberInstallation,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { Avatar } from "../../Avatar";
import { Ionicon } from "../../vectorIcons/VectorIcon";
import { PluginInstallationStatus, PluginMark } from "./pluginPresentation";

/** A member of the server, as a plugin's page names who installed one of their own. */
export interface PluginPerson {
    readonly userId: string;
    readonly name: string;
    readonly imageUrl?: string;
    /** The reader. */
    readonly self: boolean;
}

/** One installation as a row shows it, whoever it belongs to. */
type Shown = Pick<
    HappyAgentPluginInstallation,
    "status" | "enabled" | "label" | "presentation" | "connectedTo"
> & { readonly available?: boolean };

/**
 * Every installation of a plugin the reader knows of, as one table: the
 * team's first, then a group for each person with their own, the reader's
 * leading and marked as theirs. A row leads with what the integration is; who
 * connected it stands under it, or heads the group when it is a person's own.
 */
export function PluginInstallationsTable(props: {
    readonly plugin: Pick<HappyAgentPlugin, "name" | "image">;
    readonly installations: readonly HappyAgentPluginInstallation[];
    /** Other people's own, for a reader who manages plugins. */
    readonly others: readonly HappyAgentPluginMemberInstallation[];
    readonly people: readonly PluginPerson[];
    /** What acts on one installation, at its row's end. */
    actions(installation: HappyAgentPluginInstallation): ReactNode;
}) {
    const words = t().content.plugins;
    const you = (name: string) => t().settingsGeneral.members.you({ name });
    const team = props.installations.filter((entry) => entry.owner !== "me");
    const mine = props.installations.filter((entry) => entry.owner === "me");
    const self = props.people.find((person) => person.self);
    const others = othersByPerson(props.others, props.people);
    const row = (entry: Shown, key: string, sub: readonly string[], actions?: ReactNode) => {
        const name = integrationName(entry, props.plugin.name);
        const under = [
            ...(entry.label !== null && entry.label !== name ? [entry.label] : []),
            ...sub,
        ].join(" · ");
        return (
            <Row
                actions={actions}
                connected={connectedTo(entry)}
                key={key}
                mark={
                    <PluginMark
                        image={entry.presentation?.avatar ?? props.plugin.image}
                        size="row"
                    />
                }
                name={name}
                status={statusOf(entry)}
                {...(under === "" ? {} : { sub: under })}
            />
        );
    };
    const connectedBy = (entry: HappyAgentPluginInstallation): readonly string[] => {
        const by = entry.connectedBy;
        if (!by) return [];
        const person = props.people.find((candidate) => candidate.userId === by.userId);
        const known = person?.name ?? by.name;
        const name = person?.self ? you(known) : known;
        return [
            entry.status === "active" && (entry.connectedTo ?? []).length > 0
                ? words.connectedByPerson({ name })
                : words.addedByPerson({ name }),
        ];
    };
    return (
        <div
            aria-label={words.installed}
            className="happy-plugin-installations"
            data-happy-desktop-ui="plugin-installations"
            role="table"
        >
            <div className="happy-plugin-installations__head" role="row">
                <span role="columnheader">{words.columnIntegration}</span>
                <span role="columnheader">{words.columnConnectedTo}</span>
                <span role="columnheader">{words.columnStatus}</span>
                <span />
            </div>
            {team.length > 0 ? (
                <Group mark={<Ionicon name="people-outline" size={16} />} name={words.wholeTeam}>
                    {team.map((entry) =>
                        row(entry, entry.id, connectedBy(entry), props.actions(entry)),
                    )}
                </Group>
            ) : null}
            {mine.length > 0 ? (
                <Group
                    mark={
                        <Face
                            name={self?.name ?? words.you}
                            userId={self?.userId}
                            imageUrl={self?.imageUrl}
                        />
                    }
                    name={self ? you(self.name) : words.you}
                >
                    {mine.map((entry) => row(entry, entry.id, [], props.actions(entry)))}
                </Group>
            ) : null}
            {others.map((person) => (
                <Group
                    key={person.userId}
                    mark={
                        <Face
                            name={person.name}
                            userId={person.userId}
                            imageUrl={person.imageUrl}
                        />
                    }
                    name={person.name}
                >
                    {person.installations.map((entry, index) => row(entry, String(index), []))}
                </Group>
            ))}
        </div>
    );
}

/** Others' own, gathered by whose they are, by name. */
function othersByPerson(
    others: readonly HappyAgentPluginMemberInstallation[],
    people: readonly PluginPerson[],
) {
    return [...new Set(others.map((entry) => entry.userId))]
        .map((userId) => {
            const person = people.find((candidate) => candidate.userId === userId);
            const installations = others.filter((entry) => entry.userId === userId);
            return {
                userId,
                name: person?.name ?? installations[0]?.name ?? t().content.plugins.someMember,
                imageUrl: person?.imageUrl,
                installations,
            };
        })
        .sort((left, right) => left.name.localeCompare(right.name));
}

/**
 * What the integration is: the name its service gives itself, else the
 * plugin's. Until it is connected, what it was labelled says the most.
 */
function integrationName(entry: Shown, plugin: string): string {
    return entry.presentation?.name ?? (entry.status === "active" ? null : entry.label) ?? plugin;
}

/** Its setup's state, or that it is switched off, which wins: agents get nothing then. */
function statusOf(entry: Shown): ReactNode {
    return entry.enabled ? (
        <PluginInstallationStatus
            installation={{ status: entry.status, available: entry.available ?? true }}
        />
    ) : (
        <span className="happy-agent-plugin-status" data-tone="muted">
            <span aria-hidden="true" className="happy-agent-plugin-status__dot" />
            {t().content.plugins.off}
        </span>
    );
}

/** The account or address it is signed in to. */
function connectedTo(entry: Shown): ReactNode {
    const to = (entry.connectedTo ?? []).join(", ");
    if (to !== "") return <span title={to}>{to}</span>;
    return (
        <span className="happy-plugin-installations__muted">
            {entry.status === "active" ? "—" : t().content.plugins.notConnectedYet}
        </span>
    );
}

/** A person's picture, heading their group. */
function Face(props: {
    readonly name: string;
    readonly userId: string | undefined;
    readonly imageUrl: string | undefined;
}) {
    return (
        <Avatar
            initials={props.name.slice(0, 1).toUpperCase()}
            size="xs"
            {...(props.userId ? { placeholderSeed: props.userId } : {})}
            {...(props.imageUrl ? { imageUrl: props.imageUrl } : {})}
        />
    );
}

/** Whose the rows under it are. */
function Group(props: {
    readonly mark: ReactNode;
    readonly name: string;
    readonly children: ReactNode;
}) {
    return (
        <div
            aria-label={props.name}
            className="happy-plugin-installations__group"
            data-happy-desktop-ui="plugin-installations-group"
            role="rowgroup"
        >
            <span className="happy-plugin-installations__title">
                <span className="happy-plugin-installations__title-mark">{props.mark}</span>
                <span className="happy-plugin-installations__title-name">{props.name}</span>
            </span>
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
