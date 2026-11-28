import {
    happyAgentZonePolicyTargetKey,
    happyAgentZonePolicyTargetRead,
    type HappyAgentBot,
    type HappyAgentZone,
    type HappyAgentZoneInstallation,
    type HappyAgentZonePerson,
    type HappyAgentZonePlugin,
    type HappyAgentZonePrincipal,
    type HappyAgentZonePolicyTarget,
    type HappyAgentZonesSnapshot,
    type HappyAgentZonesStore,
    type HappyAgentZoneTeam,
} from "happy-desktop-state";
import {
    HappyAgentPermissionsSettings,
    HappyAgentZoneDeleteDialog,
    HappyAgentZoneDetailsDialog,
    HappyAgentZonePage,
    HappyAgentZonePickDialog,
    HappyAgentZonePluginsSection,
    HappyAgentZonePoliciesSection,
    HappyAgentZonePolicyPage,
    type HappyAgentZoneBotRow,
    type HappyAgentZoneCandidateRow,
    type HappyAgentZoneMemberRow,
    type HappyAgentZonePersonRow,
    type HappyAgentZoneRow,
    type HappyAgentZoneTeamRow,
} from "happy-desktop-ui";

/**
 * Settings › Zones on Happy Cloud, composed from its zones store: the
 * list, or the page of the zone opened from it, with the zone's details
 * modal, the modals that add people, teams, bots and plugins, and the delete
 * confirmation over either. The settings window's header leads back to the list while a
 * page is open; see `appPermissionsHeading`.
 */
export function AppPermissionsSettings(props: {
    readonly snapshot: HappyAgentZonesSnapshot;
    readonly store: HappyAgentZonesStore;
    /** The server's bots, as the app lists them, which a restricted zone may let in. */
    readonly bots: readonly HappyAgentBot[];
}) {
    const { snapshot, store } = props;
    const serverBots = props.bots.map(botRow);
    const open = snapshot.open;
    const details = snapshot.details;
    const deletion = snapshot.deletion;
    const opened = open ? zoneOf(snapshot, open.zoneId) : undefined;
    const described = details?.zoneId === undefined ? undefined : zoneOf(snapshot, details.zoneId);
    const deleting = deletion ? zoneOf(snapshot, deletion.zoneId) : undefined;
    const people = [...snapshot.people.values()]
        .map((person) => personRow(snapshot, person))
        .sort((left, right) => left.name.localeCompare(right.name));
    const blocked = deleting ? deleteBlockedText(deleting) : undefined;
    const deleteBlocked = described ? deleteBlockedText(described) : undefined;
    const pick = open?.pick;
    const reach = open?.reach.kind === "ready" ? open.reach : undefined;
    const candidates: readonly HappyAgentZoneCandidateRow[] = !opened
        ? []
        : pick?.kind === "bots"
          ? serverBots
                .filter((bot) => !opened.bots.includes(bot.id))
                .map((bot) => ({ kind: "bot", ...bot }))
          : pick?.kind === "plugins"
            ? (reach?.installations ?? [])
                  .filter(
                      (installation) =>
                          !reach?.plugins.some((plugin) => plugin.id === installation.id),
                  )
                  .map(installationRow)
            : [
                  ...snapshot.teams
                      .filter((team) => !listedIn(opened, "team", team.id))
                      .map(
                          (team): HappyAgentZoneCandidateRow => ({
                              kind: "team",
                              ...teamRow(team),
                          }),
                      ),
                  ...people
                      .filter((person) => !listedIn(opened, "user", person.id))
                      .map((person): HappyAgentZoneCandidateRow => ({ kind: "user", ...person })),
              ];
    const policy = open?.policy;
    const plugins = reach?.plugins ?? [];
    return (
        <>
            {opened && policy && reach?.policies ? (
                <HappyAgentZonePolicyPage
                    {...(policy.error ? { error: policy.error.message } : {})}
                    {...(policy.testError ? { testError: policy.testError.message } : {})}
                    {...(policy.test
                        ? {
                              test: {
                                  verdict: policy.test.verdict,
                                  ...(policy.test.message === null
                                      ? {}
                                      : { message: policy.test.message }),
                                  diagnostics: policy.test.diagnostics,
                                  output: policy.test.output,
                                  ...(policy.test.traceback === null
                                      ? {}
                                      : { traceback: policy.test.traceback }),
                                  durationMs: policy.test.durationMs,
                              },
                          }
                        : {})}
                    clock={policy.clock}
                    clockPinned={policy.clockPinned}
                    code={policy.code}
                    deleting={policy.deleting}
                    description={policy.description}
                    diagnostics={policy.diagnostics}
                    edited={policy.edited}
                    enabled={policy.enabled}
                    manage={snapshot.manage}
                    onClockChange={(value) => store.zonePolicyClockUpdate(value)}
                    onClockPinnedChange={(pinned) => store.zonePolicyClockPinnedUpdate(pinned)}
                    onCodeChange={(value) => store.zonePolicyCodeUpdate(value)}
                    onDelete={() => store.zonePolicyDelete()}
                    onDescriptionChange={(value) => store.zonePolicyDescriptionUpdate(value)}
                    onDiscard={() => store.zonePolicyClose()}
                    onEnabledChange={(enabled) => store.zonePolicyEnabledUpdate(enabled)}
                    onSampleChange={(value) => store.zonePolicySampleUpdate(value)}
                    onSave={() => store.zonePolicySave()}
                    onTargetChange={(key) => {
                        const target = happyAgentZonePolicyTargetRead(key);
                        if (target) store.zonePolicyTargetUpdate(target);
                    }}
                    onTest={() => store.zonePolicyTest()}
                    sample={policy.sample}
                    saved={policy.policyId !== undefined}
                    saving={policy.saving}
                    target={happyAgentZonePolicyTargetKey(policy.target)}
                    targetKind={policy.target.kind}
                    targets={plugins
                        .flatMap((plugin) => [
                            { kind: "plugin" as const, installationId: plugin.id },
                            ...plugin.tools.map((tool) => ({
                                kind: "tool" as const,
                                installationId: plugin.id,
                                tool: tool.name,
                            })),
                        ])
                        .map((target) => ({
                            value: happyAgentZonePolicyTargetKey(target),
                            label: targetLabel(plugins, target),
                        }))}
                    testing={policy.testing}
                />
            ) : opened ? (
                <HappyAgentZonePage
                    {...(open?.error ? { error: open.error.message } : {})}
                    {...(open?.removing === undefined ? {} : { removing: open.removing })}
                    manage={snapshot.manage}
                    onBotRemove={(botId) => store.zoneBotRemove(botId)}
                    onBotsAdd={() => store.zoneBotsPickOpen()}
                    onDetailsOpen={() => store.zoneDetailsOpen()}
                    onMemberRemove={(member) => store.zoneMemberRemove(member)}
                    onMembersAdd={() => store.zoneMembersPickOpen()}
                    zone={zoneRow(snapshot, serverBots, opened)}
                >
                    {/* A server from before phase 2 lists no installations, and gets neither. */}
                    {reach ? (
                        <>
                            <HappyAgentZonePluginsSection
                                {...(open?.removing?.kind === "installation"
                                    ? { removing: open.removing.id }
                                    : {})}
                                expanded={open?.expanded ?? []}
                                manage={snapshot.manage}
                                policies={reach.policies !== null}
                                onAdd={() => store.zonePluginsPickOpen()}
                                onRemove={(installationId) =>
                                    store.zonePluginRemove(installationId)
                                }
                                onToggle={(installationId) =>
                                    store.zonePluginToggle(installationId)
                                }
                                onToolChange={(installationId, tool, enabled) =>
                                    store.zoneToolEnabledUpdate(installationId, tool, enabled)
                                }
                                plugins={reach.plugins.map((plugin) => ({
                                    id: plugin.id,
                                    name: plugin.name,
                                    ...(plugin.label === null ? {} : { label: plugin.label }),
                                    ...(plugin.image ? { imageUrl: plugin.image.url } : {}),
                                    needsSetup: !plugin.active,
                                    serverOff: !plugin.enabled,
                                    allTools: plugin.allTools,
                                    ...(plugin.toolsError === null
                                        ? {}
                                        : { toolsError: plugin.toolsError }),
                                    policyCount: plugin.policyCount,
                                    tools: plugin.tools.map((tool) => {
                                        const change = open?.toolChanges.find(
                                            (entry) =>
                                                entry.installationId === plugin.id &&
                                                entry.tool === tool.name,
                                        );
                                        return {
                                            name: tool.name,
                                            description: tool.description,
                                            enabled: change ? change.enabled : tool.enabled,
                                            changing: change !== undefined,
                                            policyCount: tool.policyCount,
                                        };
                                    }),
                                }))}
                            />
                            {/* A server without policies yet gets nothing about them. */}
                            {reach.policies === null ? null : (
                                <HappyAgentZonePoliciesSection
                                    canAdd={reach.plugins.length > 0}
                                    manage={snapshot.manage}
                                    onAdd={() => store.zonePolicyCreateOpen()}
                                    onOpen={(policyId) => store.zonePolicyOpen(policyId)}
                                    policies={reach.policies.map((entry) => ({
                                        id: entry.id,
                                        description: entry.description,
                                        targetLabel: targetLabel(reach.plugins, entry.target),
                                        enabled: entry.enabled,
                                    }))}
                                />
                            )}
                        </>
                    ) : null}
                </HappyAgentZonePage>
            ) : (
                <HappyAgentPermissionsSettings
                    {...(snapshot.error ? { error: snapshot.error.message } : {})}
                    loading={snapshot.loading}
                    manage={snapshot.manage}
                    onZoneCreate={() => store.zoneCreateOpen()}
                    onZoneOpen={(zoneId) => store.zoneOpen(zoneId)}
                    zones={snapshot.zones.map((zone) => zoneRow(snapshot, serverBots, zone))}
                />
            )}
            {details ? (
                <HappyAgentZoneDetailsDialog
                    {...(details.error ? { error: details.error.message } : {})}
                    {...(described
                        ? {
                              zone: {
                                  ...(described.image ? { imageUrl: described.image.url } : {}),
                                  listsAnyone:
                                      (described.members ?? []).length > 0 ||
                                      described.bots.length > 0,
                                  ...(deleteBlocked === undefined ? {} : { deleteBlocked }),
                              },
                          }
                        : {})}
                    draft={details.draft}
                    edited={details.edited}
                    imageSaving={details.imageSaving}
                    manage={snapshot.manage}
                    onClose={() => store.zoneDetailsClose()}
                    onColorChange={(color) => store.zoneColorUpdate(color)}
                    onComputeChange={(compute) => store.zoneComputeUpdate(compute)}
                    onDelete={() => store.zoneDeleteOpen()}
                    onDescriptionChange={(value) => store.zoneDescriptionUpdate(value)}
                    onImagePick={(file) => store.zoneImageUpload(file)}
                    onImageRemove={() => store.zoneImageRemove()}
                    onNameChange={(value) => store.zoneNameUpdate(value)}
                    onInternetChange={(internet) => store.zoneInternetUpdate(internet)}
                    onOwnerChange={(userId) => store.zoneOwnerUpdate(userId)}
                    onRestrictedChange={(restricted) => store.zoneRestrictedUpdate(restricted)}
                    onSave={() => store.zoneDetailsSave()}
                    people={people}
                    saving={details.saving}
                />
            ) : null}
            {pick ? (
                <HappyAgentZonePickDialog
                    {...(pick.error ? { error: pick.error.message } : {})}
                    candidates={candidates}
                    kind={pick.kind}
                    onAdd={() => store.zonePickAdd()}
                    onClose={() => store.zonePickClose()}
                    onQueryChange={(value) => store.zonePickQueryUpdate(value)}
                    onToggle={(entry) => {
                        // The modal names only what it was offered, each by its kind.
                        if (entry.kind === "user" || entry.kind === "team")
                            store.zonePickToggle({ kind: entry.kind, id: entry.id });
                        else if (entry.kind === "bot")
                            store.zonePickToggle({ kind: "bot", id: entry.id });
                        else store.zonePickToggle({ kind: "installation", id: entry.id });
                    }}
                    query={pick.query}
                    saving={pick.saving}
                    selected={pick.selected}
                />
            ) : null}
            {deletion ? (
                <HappyAgentZoneDeleteDialog
                    {...(deletion.error ? { error: deletion.error.message } : {})}
                    {...(blocked === undefined ? {} : { blocked })}
                    deleting={deletion.deleting}
                    name={deletion.name}
                    onClose={() => store.zoneDeleteClose()}
                    onDelete={() => store.zoneDelete()}
                />
            ) : null}
        </>
    );
}

/**
 * The settings header while a zone's page is open: the way back to the list,
 * under the section's own name, since the page's header names the zone.
 * Nothing while the list is shown.
 */
export function appPermissionsHeading(
    snapshot: HappyAgentZonesSnapshot,
    store: HappyAgentZonesStore,
):
    | { readonly title: string; readonly description: string; readonly onBack: () => void }
    | undefined {
    const open = snapshot.open;
    if (!open || !zoneOf(snapshot, open.zoneId)) return undefined;
    const policy = open.policy;
    if (policy)
        return {
            title: policy.policyId === undefined ? "New policy" : "Policy",
            description: targetLabel(
                open.reach.kind === "ready" ? open.reach.plugins : [],
                policy.target,
            ),
            onBack: () => store.zonePolicyClose(),
        };
    return {
        title: "Security Zones",
        description: "A security zone: who may join, and what its agents reach",
        onBack: () => store.zoneClose(),
    };
}

function zoneOf(snapshot: HappyAgentZonesSnapshot, zoneId: string): HappyAgentZone | undefined {
    return snapshot.zones.find((zone) => zone.id === zoneId);
}

/** Why the cluster will refuse the deletion, as far as the list can tell. */
function deleteBlockedText(zone: HappyAgentZone): string | undefined {
    if (zone.agentCount > 0)
        return `${String(zone.agentCount)} ${zone.agentCount === 1 ? "agent is" : "agents are"} in it, archived ones included, and agents never leave a security zone. Only an empty security zone can be deleted.`;
    return undefined;
}

/** Whether a restricted zone lists a person or a team. */
function listedIn(zone: HappyAgentZone, kind: "user" | "team", id: string): boolean {
    return (zone.members ?? []).some((member) => member.kind === kind && member.id === id);
}

/** "Owner · Design": what someone is on the server, besides a member. */
function personDetail(snapshot: HappyAgentZonesSnapshot, person: HappyAgentZonePerson): string {
    return [
        ...(person.owner ? ["Owner"] : []),
        ...person.teams.map((id) => snapshot.teams.find((team) => team.id === id)?.name ?? id),
    ].join(" · ");
}

function personRow(
    snapshot: HappyAgentZonesSnapshot,
    person: HappyAgentZonePerson,
): HappyAgentZonePersonRow {
    const detail = personDetail(snapshot, person);
    return {
        id: person.userId,
        name: person.name ?? "A member without a name",
        ...(person.photo ? { imageUrl: person.photo.url } : {}),
        ...(detail === "" ? {} : { detail }),
    };
}

function teamRow(team: HappyAgentZoneTeam): HappyAgentZoneTeamRow {
    return {
        id: team.id,
        name: team.name,
        color: team.color,
        ...(team.image ? { imageUrl: team.image.url } : {}),
        detail:
            team.id === "members"
                ? "Everyone on the server"
                : team.id === "owners"
                  ? `The server's owners · ${peopleText(team.memberCount)}`
                  : `Team · ${peopleText(team.memberCount)}`,
    };
}

function peopleText(count: number): string {
    return `${String(count)} ${count === 1 ? "person" : "people"}`;
}

/** "Stripe · create_refund", or "Stripe · every tool" for a policy on the whole installation. */
function targetLabel(
    plugins: readonly HappyAgentZonePlugin[],
    target: HappyAgentZonePolicyTarget,
): string {
    const plugin = plugins.find((entry) => entry.id === target.installationId);
    const name = plugin ? pluginName(plugin) : "A removed plugin";
    return `${name} · ${target.kind === "plugin" ? "every tool" : target.tool}`;
}

function pluginName(installation: HappyAgentZoneInstallation): string {
    return installation.label ? `${installation.name} · ${installation.label}` : installation.name;
}

function installationRow(installation: HappyAgentZoneInstallation): HappyAgentZoneCandidateRow {
    return {
        kind: "installation",
        id: installation.id,
        name: pluginName(installation),
        ...(installation.image ? { imageUrl: installation.image.url } : {}),
    };
}

function botRow(bot: HappyAgentBot): HappyAgentZoneBotRow {
    return { id: bot.id, name: bot.name, ...(bot.avatar ? { imageUrl: bot.avatar.url } : {}) };
}

/** Someone the zone names who is no longer on the server. */
function formerRow(userId: string): HappyAgentZonePersonRow {
    return { id: userId, name: "A former member" };
}

function zoneRow(
    snapshot: HappyAgentZonesSnapshot,
    serverBots: readonly HappyAgentZoneBotRow[],
    zone: HappyAgentZone,
): HappyAgentZoneRow {
    const named = (userId: string): HappyAgentZonePersonRow => {
        const person = snapshot.people.get(userId);
        return person ? personRow(snapshot, person) : formerRow(userId);
    };
    const member = (principal: HappyAgentZonePrincipal): HappyAgentZoneMemberRow => {
        if (principal.kind === "user") return { kind: "user", ...named(principal.id) };
        const team = snapshot.teams.find((entry) => entry.id === principal.id);
        return team
            ? { kind: "team", ...teamRow(team) }
            : { kind: "team", id: principal.id, name: "A deleted team", color: "gray" };
    };
    return {
        id: zone.id,
        name: zone.name,
        description: zone.description,
        restricted: zone.restricted,
        color: zone.color,
        ...(zone.image ? { imageUrl: zone.image.url } : {}),
        members: zone.restricted ? (zone.members ?? []).map(member) : "everyone",
        ...(zone.restricted
            ? {
                  bots: zone.bots.map(
                      (botId) =>
                          serverBots.find((bot) => bot.id === botId) ?? {
                              id: botId,
                              name: "A deleted bot",
                          },
                  ),
              }
            : {}),
        internet: zone.settings.internet,
        compute: zone.settings.compute,
        ...(zone.owner === null ? {} : { owner: named(zone.owner) }),
        agentCount: zone.agentCount,
    };
}
