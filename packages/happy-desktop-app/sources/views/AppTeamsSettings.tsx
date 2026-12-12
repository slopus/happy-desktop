import {
    happyCloudTeamGives,
    happyCloudTeamMemberId,
    happyCloudTeamPolicyOnly,
    happyCloudTeamsHolds,
    happyCloudTeamWouldCycle,
    type HappyCloudTeam,
    type HappyCloudTeamMember,
    type HappyCloudTeamsSnapshot,
    type HappyCloudTeamsStore,
} from "happy-desktop-state";
import {
    HappyAgentTeamDeleteDialog,
    HappyAgentTeamDetailsDialog,
    HappyAgentTeamPage,
    HappyAgentTeamPickDialog,
    HappyAgentTeamsSettings,
    type HappyAgentTeamCandidateRow,
    type HappyAgentTeamNestedRow,
    type HappyAgentTeamPermissionRow,
    type HappyAgentTeamPersonRow,
    type HappyAgentTeamRow,
    happyAgentExternalSystemLabel,
} from "happy-desktop-ui";

/** Why someone may not change who is in a team: it gives what they don't hold. */
const PEOPLE_LOCKED =
    "It gives permissions you don't hold, so only someone who holds them changes who is in it.";

/**
 * Settings › Teams on Happy Cloud, composed from its teams store: the list,
 * or the page of the team opened from it, with the team's details modal, the
 * modals that put people and teams in it, and the delete confirmation. The
 * settings window's header leads back to the list while a page is open; see
 * `appTeamsHeading`.
 */
export function AppTeamsSettings(props: {
    readonly snapshot: HappyCloudTeamsSnapshot;
    readonly store: HappyCloudTeamsStore;
    /** Opens someone's profile by their user; absent where there are no profiles. */
    readonly onProfileOpen?: (userId: string) => void;
}) {
    const { snapshot, store } = props;
    const open = snapshot.open;
    const details = snapshot.details;
    const deletion = snapshot.deletion;
    const opened = open ? teamOf(snapshot, open.teamId) : undefined;
    const described = details?.teamId === undefined ? undefined : teamOf(snapshot, details.teamId);
    const pick = open?.pick;
    const roster =
        opened && open?.roster.kind === "ready"
            ? open.roster.members
            : opened && open?.roster.kind === "unavailable"
              ? rosterFallback(snapshot, opened)
              : undefined;
    const candidates: readonly HappyAgentTeamCandidateRow[] = !opened
        ? []
        : pick?.kind === "teams"
          ? snapshot.teams
                // Shared Bots and External Users go inside no team.
                .filter(
                    (team) =>
                        team.id !== opened.id &&
                        !opened.teams.includes(team.id) &&
                        !happyCloudTeamPolicyOnly(team.kind),
                )
                .map((team) => ({
                    id: team.id,
                    name: team.name,
                    color: team.color,
                    ...(team.image ? { imageUrl: team.image.url } : {}),
                    detail: teamDetail(team),
                    ...(happyCloudTeamWouldCycle(snapshot.teams, opened.id, team.id)
                        ? { locked: "It holds this team already." }
                        : {}),
                }))
          : snapshot.people
                .filter((person) => !(opened.people ?? []).includes(person.accountId))
                .map((person) => ({
                    id: person.accountId,
                    name: person.name ?? "Someone who hasn't signed in yet",
                    ...(person.owner ? { detail: "Owner" } : {}),
                }));
    const profileOpen = props.onProfileOpen;
    return (
        <>
            {opened ? (
                <HappyAgentTeamPage
                    {...(open?.error ? { error: open.error.message } : {})}
                    {...(open?.removing === undefined ? {} : { removing: open.removing })}
                    {...(peopleHeld(snapshot, opened) ? {} : { peopleLocked: PEOPLE_LOCKED })}
                    {...(roster
                        ? { people: roster.map((member) => personRow(snapshot, opened, member)) }
                        : {})}
                    // Nobody changes Shared Bots or External Users; policies govern them.
                    manage={snapshot.manage && !happyCloudTeamPolicyOnly(opened.kind)}
                    nested={opened.teams.flatMap((id): HappyAgentTeamNestedRow[] => {
                        const team = teamOf(snapshot, id);
                        return team
                            ? [
                                  {
                                      id: team.id,
                                      name: team.name,
                                      color: team.color,
                                      ...(team.image ? { imageUrl: team.image.url } : {}),
                                      detail: teamDetail(team),
                                  },
                              ]
                            : [];
                    })}
                    onDetailsOpen={() => store.teamDetailsOpen()}
                    onPeopleAdd={() => store.teamPeoplePickOpen()}
                    onPermissionChange={(id, held) => store.teamPermissionUpdate(id, held)}
                    onPersonRemove={(accountId) => store.teamPersonRemove(accountId)}
                    {...(profileOpen
                        ? {
                              onProfileOpen: (id: string) => {
                                  const userId = roster?.find(
                                      (member) => happyCloudTeamMemberId(member) === id,
                                  )?.userId;
                                  if (userId) profileOpen(userId);
                              },
                          }
                        : {})}
                    onTeamRemove={(teamId) => store.teamTeamRemove(teamId)}
                    onTeamsAdd={() => store.teamTeamsPickOpen()}
                    permissions={permissionRows(snapshot, opened)}
                    permissionsSaving={open?.permissionsSaving !== undefined}
                    team={teamRow(snapshot, opened)}
                />
            ) : (
                <HappyAgentTeamsSettings
                    {...(snapshot.error ? { error: snapshot.error.message } : {})}
                    loading={snapshot.loading}
                    manage={snapshot.manage}
                    onTeamCreate={() => store.teamCreateOpen()}
                    onTeamOpen={(teamId) => store.teamOpen(teamId)}
                    teams={snapshot.teams.map((team) => teamRow(snapshot, team))}
                />
            )}
            {details ? (
                <HappyAgentTeamDetailsDialog
                    {...(details.error ? { error: details.error.message } : {})}
                    {...(described
                        ? {
                              team: {
                                  kind: described.kind,
                                  ...(described.image ? { imageUrl: described.image.url } : {}),
                                  ...(peopleHeld(snapshot, described)
                                      ? {}
                                      : {
                                            deleteLocked:
                                                "It gives permissions you don't hold, so only someone who holds them deletes it.",
                                        }),
                              },
                          }
                        : {})}
                    draft={details.draft}
                    edited={details.edited}
                    imageSaving={details.imageSaving}
                    manage={
                        snapshot.manage &&
                        !(described !== undefined && happyCloudTeamPolicyOnly(described.kind))
                    }
                    onClose={() => store.teamDetailsClose()}
                    onColorChange={(color) => store.teamColorUpdate(color)}
                    onDelete={() => store.teamDeleteOpen()}
                    onDescriptionChange={(value) => store.teamDescriptionUpdate(value)}
                    onImagePick={(file) => store.teamImageUpload(file)}
                    onImageRemove={() => store.teamImageRemove()}
                    onNameChange={(value) => store.teamNameUpdate(value)}
                    onSave={() => store.teamDetailsSave()}
                    saving={details.saving}
                />
            ) : null}
            {pick ? (
                <HappyAgentTeamPickDialog
                    {...(pick.error ? { error: pick.error.message } : {})}
                    candidates={candidates}
                    kind={pick.kind}
                    onAdd={() => store.teamPickAdd()}
                    onClose={() => store.teamPickClose()}
                    onQueryChange={(value) => store.teamPickQueryUpdate(value)}
                    onToggle={(id) => store.teamPickToggle(id)}
                    query={pick.query}
                    saving={pick.saving}
                    selected={pick.selected}
                />
            ) : null}
            {deletion ? (
                <HappyAgentTeamDeleteDialog
                    {...(deletion.error ? { error: deletion.error.message } : {})}
                    deleting={deletion.deleting}
                    name={deletion.name}
                    onClose={() => store.teamDeleteClose()}
                    onDelete={() => store.teamDelete()}
                />
            ) : null}
        </>
    );
}

/**
 * The settings header while a team's page is open: the way back to the list,
 * under the section's own name, since the page's header names the team.
 * Nothing while the list is shown.
 */
export function appTeamsHeading(
    snapshot: HappyCloudTeamsSnapshot,
    store: HappyCloudTeamsStore,
):
    | { readonly title: string; readonly description: string; readonly onBack: () => void }
    | undefined {
    const open = snapshot.open;
    if (!open || !teamOf(snapshot, open.teamId)) return undefined;
    return {
        title: "Teams",
        description: "A team: what it holds, and who is in it",
        onBack: () => store.teamClose(),
    };
}

function teamOf(snapshot: HappyCloudTeamsSnapshot, teamId: string): HappyCloudTeam | undefined {
    return snapshot.teams.find((team) => team.id === teamId);
}

/** Whether the reader may change who is in `team`: they hold everything it gives. */
function peopleHeld(snapshot: HappyCloudTeamsSnapshot, team: HappyCloudTeam): boolean {
    return happyCloudTeamsHolds(
        snapshot,
        happyCloudTeamGives(snapshot.teams, snapshot.permissions, team.id),
    );
}

/** "Everyone on the server", "The server's owners · 2 people" or "Team · 5 people". */
function teamDetail(team: HappyCloudTeam): string {
    const people = `${String(team.memberCount)} ${team.memberCount === 1 ? "person" : "people"}`;
    if (team.kind === "members") return "Everyone on the server";
    if (team.kind === "shared_bots")
        return `Every shared bot · ${String(team.memberCount)} ${team.memberCount === 1 ? "bot" : "bots"}`;
    if (team.kind === "external_users") return `Everyone mirrored in · ${people}`;
    if (team.kind === "owners") return `The server's owners · ${people}`;
    return `Team · ${people}`;
}

function teamRow(snapshot: HappyCloudTeamsSnapshot, team: HappyCloudTeam): HappyAgentTeamRow {
    return {
        id: team.id,
        kind: team.kind,
        name: team.name,
        description: team.description,
        color: team.color,
        ...(team.image ? { imageUrl: team.image.url } : {}),
        memberCount: team.memberCount,
        permissionCount: team.kind === "owners" ? "all" : team.permissions.length,
        holds: team.teams.map((id) => teamOf(snapshot, id)?.name ?? id),
        insideOf: snapshot.teams
            .filter((parent) => parent.teams.includes(team.id))
            .map((parent) => parent.name),
    };
}

/**
 * Every permission there is, as `team` gives it: a change on its way shows
 * as asked, and one the reader may not give or take says why.
 */
function permissionRows(
    snapshot: HappyCloudTeamsSnapshot,
    team: HappyCloudTeam,
): HappyAgentTeamPermissionRow[] {
    const asked = snapshot.open?.teamId === team.id ? snapshot.open.permissionsSaving : undefined;
    const held = asked ?? team.permissions;
    return snapshot.permissions.map((permission) => {
        const locked = permission.ownerOnly
            ? "Only owners hold it."
            : happyCloudTeamsHolds(snapshot, [permission.id])
              ? undefined
              : "You don't hold it.";
        return {
            id: permission.id,
            description: permission.description,
            held: team.kind === "owners" || held.includes(permission.id),
            ...(team.kind === "owners" || locked === undefined ? {} : { locked }),
        };
    });
}

/**
 * Someone in the open team, with the direct memberships that put them there;
 * a shared bot or an external user, with what it is.
 */
function personRow(
    snapshot: HappyCloudTeamsSnapshot,
    team: HappyCloudTeam,
    member: HappyCloudTeamMember,
): HappyAgentTeamPersonRow {
    if (member.kind === "bot")
        return {
            id: member.botId,
            name: member.name ?? member.botId,
            detail: "Shared bot",
            direct: false,
            profileless: true,
        };
    if (member.kind === "externalUser")
        return {
            id: member.id,
            name: member.name ?? member.id,
            detail: happyAgentExternalSystemLabel(member.system),
            direct: false,
            profileless: true,
        };
    const direct = member.via.includes(team.id);
    const through = member.via
        .filter((id) => id !== team.id)
        .map((id) => teamOf(snapshot, id)?.name ?? id);
    const owner = snapshot.people.find((person) => person.accountId === member.accountId)?.owner;
    const detail =
        team.kind === "custom"
            ? [
                  ...(direct ? ["Directly"] : []),
                  ...(through.length > 0 ? [`Through ${through.join(", ")}`] : []),
              ].join(" · ")
            : owner
              ? "Owner"
              : "Member";
    return {
        id: member.accountId,
        name: member.name ?? "Someone who hasn't signed in yet",
        detail,
        direct: team.kind === "custom" && direct,
    };
}

/**
 * Who is in `team` when its page could not be read: the people directly in
 * it, as the list already knows them.
 */
function rosterFallback(
    snapshot: HappyCloudTeamsSnapshot,
    team: HappyCloudTeam,
): HappyCloudTeamMember[] {
    return (team.people ?? []).map((accountId) => {
        const person = snapshot.people.find((entry) => entry.accountId === accountId);
        return {
            kind: "person" as const,
            accountId,
            userId: person?.userId ?? null,
            name: person?.name ?? null,
            via: [team.id],
        };
    });
}
