import type { ReactNode } from "react";
import {
    HappyAgentMembersSettings,
    HappyAgentSettingsShell,
    HappyAgentTeamDeleteDialog,
    HappyAgentTeamDetailsDialog,
    HappyAgentTeamPage,
    HappyAgentTeamPickDialog,
    HappyAgentTeamsChoiceDialog,
    HappyAgentTeamsSettings,
    type HappyAgentMemberRow,
    type HappyAgentSettingsCategory,
    type HappyAgentTeamCandidateRow,
    type HappyAgentTeamChoiceRow,
    type HappyAgentTeamDetailsDialogProps,
    type HappyAgentTeamPageProps,
    type HappyAgentTeamPermissionRow,
    type HappyAgentTeamPersonRow,
    type HappyAgentTeamRow,
} from "../../src";
import { ComponentPage, FullScreenSpecimen } from "../kit";

/** The component plan this page documents. */
export const componentNumber = "P-063";

/** The settings categories a Happy Cloud server lists. */
const categories: readonly HappyAgentSettingsCategory[] = [
    { icon: "settings", id: "general", label: "General", tone: "gray" },
    { icon: "users", id: "account", label: "Account", tone: "blue" },
    { icon: "bell", id: "sharing", label: "Notifications", tone: "red" },
    { group: "Agents", icon: "globe", id: "providers", label: "Inference", tone: "indigo" },
    { group: "Agents", icon: "lock", id: "secrets", label: "Secrets", tone: "green" },
    { group: "Agents", icon: "plugin", id: "plugins", label: "Plugins", tone: "orange" },
    { group: "Agents", icon: "shield", id: "permissions", label: "Permissions", tone: "red" },
    { group: "Server", icon: "users", id: "members", label: "Members", tone: "orange" },
    { group: "Server", icon: "users", id: "teams", label: "Teams", tone: "purple" },
    {
        group: "Server",
        icon: "repository",
        id: "repositories",
        label: "Repositories",
        tone: "gray",
    },
];

const noop = () => undefined;

/** The Design team's own picture, bundled so nothing loads over the network. */
const DESIGN_IMAGE = new URL("../assets/team-design.webp", import.meta.url).href;
const STEVE_PHOTO = new URL("../assets/user-profile-photo.webp", import.meta.url).href;

/**
 * The server's teams as the list shows them: `owners` and `members` first,
 * then Admins, Design holding Contractors, and Finance holding the owners.
 */
const teams: readonly HappyAgentTeamRow[] = [
    {
        id: "owners",
        kind: "owners",
        name: "Owners",
        description: "",
        color: "amber",
        memberCount: 2,
        permissionCount: "all",
        holds: [],
        insideOf: ["Finance"],
    },
    {
        id: "members",
        kind: "members",
        name: "Members",
        description: "",
        color: "gray",
        memberCount: 7,
        permissionCount: 4,
        holds: [],
        insideOf: [],
    },
    {
        id: "admins",
        kind: "custom",
        name: "Admins",
        description: "Run the server day to day: people, teams and zones.",
        color: "blue",
        memberCount: 1,
        permissionCount: 4,
        holds: [],
        insideOf: [],
    },
    {
        id: "contractors",
        kind: "custom",
        name: "Contractors",
        description: "Outside help on a project at a time.",
        color: "teal",
        memberCount: 2,
        permissionCount: 0,
        holds: [],
        insideOf: ["Design"],
    },
    {
        id: "design",
        kind: "custom",
        name: "Design",
        description: "Product and brand design, and the people helping with it.",
        color: "pink",
        imageUrl: DESIGN_IMAGE,
        memberCount: 4,
        permissionCount: 2,
        holds: ["Contractors"],
        insideOf: [],
    },
    {
        id: "finance",
        kind: "custom",
        name: "Finance",
        description: "Payments, invoices and what agents spend.",
        color: "green",
        memberCount: 4,
        permissionCount: 2,
        holds: ["Owners"],
        insideOf: [],
    },
];

const teamOf = (id: string): HappyAgentTeamRow => teams.find((team) => team.id === id)!;

/** Every permission there is, with what each team holds. */
const permissionList: readonly { readonly id: string; readonly description: string }[] = [
    { id: "content.write", description: "Write the Handbook and shared documents." },
    { id: "compute.use", description: "Run agents on the server's computers." },
    { id: "secrets.own", description: "Keep secrets of their own." },
    { id: "usage.view_server", description: "See what the whole server has spent." },
    { id: "members.manage", description: "Invite people and remove them." },
    { id: "teams.manage", description: "Make teams and change who is in them." },
    { id: "zones.manage", description: "Make zones and change who may join them." },
    { id: "payments.manage", description: "Change the card and buy credit." },
    { id: "policy.edit", description: "Change the server's security policy." },
];

const HELD: Readonly<Record<string, readonly string[]>> = {
    members: ["content.write", "compute.use", "secrets.own", "usage.view_server"],
    admins: ["members.manage", "teams.manage", "zones.manage", "usage.view_server"],
    design: ["content.write", "zones.manage"],
    contractors: [],
    finance: ["payments.manage", "usage.view_server"],
};

/**
 * A team's permissions as an owner sees them: only `policy.edit` is locked,
 * because no team may be given it. With `admin`, as Admins' one person sees
 * them, those Admins doesn't hold are locked too.
 */
function permissionsOf(teamId: string, admin?: boolean): HappyAgentTeamPermissionRow[] {
    const held = HELD[teamId] ?? [];
    return permissionList.map((permission) => {
        const locked =
            permission.id === "policy.edit"
                ? "Only owners hold it."
                : admin && !(HELD.admins ?? []).includes(permission.id)
                  ? "You don't hold it."
                  : undefined;
        return {
            ...permission,
            held: teamId === "owners" || held.includes(permission.id),
            ...(teamId === "owners" || locked === undefined ? {} : { locked }),
        };
    });
}

const PEOPLE: Readonly<Record<string, readonly HappyAgentTeamPersonRow[]>> = {
    owners: [
        { id: "a-kirill", name: "Kirill", detail: "Owner", direct: false },
        {
            id: "a-steve",
            name: "Steve Korshakov",
            imageUrl: STEVE_PHOTO,
            detail: "Owner",
            direct: false,
        },
    ],
    members: [
        { id: "a-ana", name: "Ana Lima", detail: "Member", direct: false },
        { id: "a-kirill", name: "Kirill", detail: "Owner", direct: false },
        { id: "a-lena", name: "Lena Ortiz", detail: "Member", direct: false },
        { id: "a-mia", name: "Mia Chen", detail: "Member", direct: false },
        { id: "a-priya", name: "Priya Shah", detail: "Member", direct: false },
        {
            id: "a-steve",
            name: "Steve Korshakov",
            imageUrl: STEVE_PHOTO,
            detail: "Owner",
            direct: false,
        },
        { id: "a-tom", name: "Tom Becker", detail: "Member", direct: false },
    ],
    design: [
        { id: "a-ana", name: "Ana Lima", detail: "Directly", direct: true },
        { id: "a-lena", name: "Lena Ortiz", detail: "Through Contractors", direct: false },
        { id: "a-mia", name: "Mia Chen", detail: "Directly · Through Contractors", direct: true },
        { id: "a-tom", name: "Tom Becker", detail: "Directly", direct: true },
    ],
};

/** A team page heading, in place of the Teams one, with a way back. */
interface Heading {
    readonly title: string;
    readonly description: string;
}

const TEAM_HEADING: Heading = {
    title: "Teams",
    description: "A team: what it holds, and who is in it",
};

/** The window Happy opens at, and its minimum. */
const WINDOWS = [
    { width: 1100, height: 760 },
    { width: 720, height: 640 },
] as const;

/** One screen of the settings window on Teams or Members, at both review window sizes. */
function Screen(props: {
    number: string;
    screen: string;
    detail: string;
    heading?: Heading;
    /** Members instead of Teams. */
    members?: boolean;
    children: ReactNode;
}) {
    return WINDOWS.map((window) => (
        <FullScreenSpecimen
            detail={props.detail}
            key={window.width}
            label={`Settings — ${props.members ? "Members" : "Teams"}, ${String(window.width)} × ${String(window.height)}`}
            number={props.number}
            screen={`${props.screen}-${String(window.width)}x${String(window.height)}`}
            window={window}
        >
            {/* The overlay is fixed; the transform keeps a dialog inside its screen. */}
            <div style={{ display: "flex", transform: "translateZ(0)" }}>
                <HappyAgentSettingsShell
                    activeCategoryId={props.members ? "members" : "teams"}
                    categories={categories}
                    description={
                        props.heading?.description ??
                        (props.members
                            ? "Who is on this server, and their teams"
                            : "Who holds which permissions on this server")
                    }
                    onCategorySelect={noop}
                    onClose={noop}
                    title={props.heading?.title ?? (props.members ? "Members" : "Teams")}
                    {...(props.heading ? { onBack: noop } : {})}
                >
                    {props.children}
                </HappyAgentSettingsShell>
            </div>
        </FullScreenSpecimen>
    ));
}

function List(props: { manage: boolean }) {
    return (
        <HappyAgentTeamsSettings
            loading={false}
            manage={props.manage}
            onTeamCreate={noop}
            onTeamOpen={noop}
            teams={teams}
        />
    );
}

/** A team's page, as an owner sees it. */
function Page(
    props: Partial<HappyAgentTeamPageProps> & { readonly teamId: string; readonly admin?: boolean },
) {
    const { teamId, admin, ...rest } = props;
    const team = teamOf(teamId);
    return (
        <HappyAgentTeamPage
            manage
            nested={
                teamId === "design"
                    ? [
                          {
                              id: "contractors",
                              name: "Contractors",
                              color: "teal",
                              detail: "Team · 2 people",
                          },
                      ]
                    : teamId === "finance"
                      ? [
                            {
                                id: "owners",
                                name: "Owners",
                                color: "amber",
                                detail: "The server's owners · 2 people",
                            },
                        ]
                      : []
            }
            onDetailsOpen={noop}
            onPeopleAdd={noop}
            onPermissionChange={noop}
            onPersonRemove={noop}
            onProfileOpen={noop}
            onTeamRemove={noop}
            onTeamsAdd={noop}
            people={PEOPLE[teamId] ?? []}
            permissions={permissionsOf(teamId, admin)}
            permissionsSaving={false}
            team={team}
            {...rest}
        />
    );
}

/** A team's details modal, or with `create` a new team's. */
function Details(
    props: Partial<HappyAgentTeamDetailsDialogProps> & {
        readonly teamId?: string;
        readonly create?: boolean;
    },
) {
    const { teamId, create, ...rest } = props;
    const team = create ? undefined : teamOf(teamId ?? "design");
    return (
        <HappyAgentTeamDetailsDialog
            draft={
                team
                    ? { name: team.name, description: team.description, color: team.color }
                    : { name: "", description: "", color: "blue" }
            }
            edited={false}
            imageSaving={false}
            manage
            onClose={noop}
            onColorChange={noop}
            onDelete={noop}
            onDescriptionChange={noop}
            onImagePick={noop}
            onImageRemove={noop}
            onNameChange={noop}
            onSave={noop}
            saving={false}
            {...(team
                ? {
                      team: {
                          kind: team.kind,
                          ...(team.imageUrl ? { imageUrl: team.imageUrl } : {}),
                      },
                  }
                : {})}
            {...rest}
        />
    );
}

/** The people and teams Design may take in. */
const peopleCandidates: readonly HappyAgentTeamCandidateRow[] = [
    { id: "a-kirill", name: "Kirill", detail: "Owner" },
    { id: "a-priya", name: "Priya Shah" },
    { id: "a-steve", name: "Steve Korshakov", imageUrl: STEVE_PHOTO, detail: "Owner" },
    {
        id: "a-new",
        name: "Someone who hasn't signed in yet",
        locked: "They haven't signed in yet.",
    },
];

const teamCandidates: readonly HappyAgentTeamCandidateRow[] = [
    { id: "owners", name: "Owners", color: "amber", detail: "The server's owners · 2 people" },
    { id: "members", name: "Members", color: "gray", detail: "Everyone on the server" },
    { id: "admins", name: "Admins", color: "blue", detail: "Team · 1 person" },
    { id: "finance", name: "Finance", color: "green", detail: "Team · 4 people" },
];

/** Contractors' candidates: Design already holds Contractors, so it can't go inside. */
const cycleCandidates: readonly HappyAgentTeamCandidateRow[] = [
    { id: "admins", name: "Admins", color: "blue", detail: "Team · 1 person" },
    {
        id: "design",
        name: "Design",
        color: "pink",
        imageUrl: DESIGN_IMAGE,
        detail: "Team · 4 people",
        locked: "It holds this team already.",
    },
    { id: "members", name: "Members", color: "gray", detail: "Everyone on the server" },
];

/** The server's own teams, as Members puts people in them. */
const memberTeams: readonly HappyAgentTeamChoiceRow[] = [
    { id: "admins", name: "Admins", color: "blue", detail: teamOf("admins").description },
    { id: "contractors", name: "Contractors", color: "teal" },
    { id: "design", name: "Design", color: "pink", imageUrl: DESIGN_IMAGE },
    { id: "finance", name: "Finance", color: "green", detail: teamOf("finance").description },
];

const members: readonly HappyAgentMemberRow[] = [
    {
        id: "a-steve",
        userId: "u-steve",
        name: "Steve Korshakov",
        teams: [],
        owner: true,
        joined: "Joined Oct 2",
        self: true,
        saving: false,
    },
    {
        id: "a-kirill",
        userId: "u-kirill",
        name: "Kirill",
        teams: ["finance"],
        owner: true,
        joined: "Joined Oct 2",
        self: false,
        saving: false,
    },
    {
        id: "a-ana",
        userId: "u-ana",
        name: "Ana Lima",
        teams: ["design"],
        owner: false,
        joined: "Joined Oct 9",
        self: false,
        saving: false,
    },
    {
        id: "a-mia",
        userId: "u-mia",
        name: "Mia Chen",
        teams: ["contractors", "design"],
        owner: false,
        joined: "Joined Nov 3",
        self: false,
        saving: false,
    },
    {
        id: "a-priya",
        userId: "u-priya",
        name: "Priya Shah",
        teams: ["admins", "finance"],
        owner: false,
        joined: "Joined Nov 4",
        self: false,
        saving: false,
    },
];

function Members(props: { children?: ReactNode }) {
    return (
        <>
            <HappyAgentMembersSettings
                inviteEmail=""
                invites={[
                    {
                        id: "i-lena",
                        email: "lena@example.com",
                        status: "pending",
                        delivery: "sent",
                        detail: "Contractors · Sent yesterday · Expires in 6 days",
                        resendWaiting: false,
                        saving: false,
                    },
                ]}
                loading={false}
                manage
                manageTeams
                members={members}
                onInviteEmailChange={noop}
                onInviteEmailCreate={noop}
                onInviteLinkCreate={noop}
                onInviteNoticeDismiss={noop}
                onInviteResend={noop}
                onInviteRevoke={noop}
                onLeave={() => Promise.resolve()}
                onProfileOpen={noop}
                onRemove={noop}
                onTeamsChange={noop}
                owner
                serverName="acme"
                teams={memberTeams}
            />
            {props.children}
        </>
    );
}

export function HappyCloudTeamsFlowPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Settings › Teams on a Happy Cloud server: who holds which permissions. Owners and Members come first; the server keeps them in step with its people, so nobody adds or removes anyone there. Owners hold every permission. Members' permissions are everyone's and may be changed. A custom team holds permissions, people, and other teams, Owners and Members included, and its page changes each, saved at once, bounded by what the reader holds. Its picture, name, colour and description live in its details modal with Delete. Settings › Members shows each person's teams and owner flag and sets them in one modal, and invites pick teams and the owner flag the same way."
            title="Happy Cloud teams flow"
        >
            <Screen detail="teams, for someone who may manage them" number="01" screen="01-list">
                <List manage />
            </Screen>
            <Screen detail="teams, read-only for a member" number="02" screen="02-list-read-only">
                <List manage={false} />
            </Screen>
            <Screen
                detail="a custom team: its permissions, its people and how each is in it, and the team inside it"
                heading={TEAM_HEADING}
                number="03"
                screen="03-custom"
            >
                <Page teamId="design" />
            </Screen>
            <Screen
                detail="Owners: every permission, held always; its people follow the owner flag"
                heading={TEAM_HEADING}
                number="04"
                screen="04-owners"
            >
                <Page teamId="owners" />
            </Screen>
            <Screen
                detail="Members: everyone on the server; its permissions are everyone's and may be changed"
                heading={TEAM_HEADING}
                number="05"
                screen="05-members"
            >
                <Page teamId="members" />
            </Screen>
            <Screen
                detail="Finance holds Owners, as a custom team may"
                heading={TEAM_HEADING}
                number="06"
                screen="06-holds-owners"
            >
                <Page teamId="finance" />
            </Screen>
            <Screen
                detail="as an admin: permissions they don't hold are locked, and so is who is in Finance, which gives some"
                heading={TEAM_HEADING}
                number="07"
                screen="07-not-held"
            >
                <Page
                    admin
                    error="You may only give or take what you hold yourself, so payments.manage stays as it is."
                    peopleLocked="It gives permissions you don't hold, so only someone who holds them changes who is in it."
                    teamId="finance"
                />
            </Screen>
            <Screen
                detail="a team page, read-only for a member"
                heading={TEAM_HEADING}
                number="08"
                screen="08-read-only"
            >
                <Page manage={false} teamId="design" />
            </Screen>
            <Screen
                detail="reading who is in it"
                heading={TEAM_HEADING}
                number="09"
                screen="09-reading"
            >
                <Page people={undefined} teamId="design" />
            </Screen>
            <Screen
                detail="taking someone out, on its way"
                heading={TEAM_HEADING}
                number="10"
                screen="10-removing"
            >
                <Page removing={{ kind: "person", id: "a-tom" }} teamId="design" />
            </Screen>
            <Screen
                detail="adding people; someone not yet signed in can't be picked"
                heading={TEAM_HEADING}
                number="11"
                screen="11-add-people"
            >
                <Page teamId="design" />
                <HappyAgentTeamPickDialog
                    candidates={peopleCandidates}
                    kind="people"
                    onAdd={noop}
                    onClose={noop}
                    onQueryChange={noop}
                    onToggle={noop}
                    query=""
                    saving={false}
                    selected={["a-priya"]}
                />
            </Screen>
            <Screen
                detail="adding teams, Owners and Members among them"
                heading={TEAM_HEADING}
                number="12"
                screen="12-add-teams"
            >
                <Page teamId="design" />
                <HappyAgentTeamPickDialog
                    candidates={teamCandidates}
                    kind="teams"
                    onAdd={noop}
                    onClose={noop}
                    onQueryChange={noop}
                    onToggle={noop}
                    query=""
                    saving={false}
                    selected={["admins"]}
                />
            </Screen>
            <Screen
                detail="a team that already holds this one can't go inside it"
                heading={TEAM_HEADING}
                number="13"
                screen="13-add-teams-cycle"
            >
                <Page people={[]} teamId="contractors" />
                <HappyAgentTeamPickDialog
                    candidates={cycleCandidates}
                    error="That would put the team inside itself, so it wasn't added."
                    kind="teams"
                    onAdd={noop}
                    onClose={noop}
                    onQueryChange={noop}
                    onToggle={noop}
                    query=""
                    saving={false}
                    selected={[]}
                />
            </Screen>
            <Screen
                detail="a custom team's details, with its picture and Delete"
                heading={TEAM_HEADING}
                number="14"
                screen="14-details"
            >
                <Page teamId="design" />
                <Details teamId="design" />
            </Screen>
            <Screen
                detail="Members' details: its name is fixed and it can't be deleted"
                heading={TEAM_HEADING}
                number="15"
                screen="15-details-members"
            >
                <Page teamId="members" />
                <Details teamId="members" />
            </Screen>
            <Screen detail="making a team" number="16" screen="16-create">
                <List manage />
                <Details create />
            </Screen>
            <Screen detail="deleting a team" heading={TEAM_HEADING} number="17" screen="17-delete">
                <Page teamId="design" />
                <HappyAgentTeamDeleteDialog
                    deleting={false}
                    name="Design"
                    onClose={noop}
                    onDelete={noop}
                />
            </Screen>
            <Screen
                detail="Members: each person's teams and owner flag"
                members
                number="18"
                screen="18-members"
            >
                <Members />
            </Screen>
            <Screen
                detail="someone's teams and owner flag, set in one modal"
                members
                number="19"
                screen="19-member-teams"
            >
                <Members>
                    <HappyAgentTeamsChoiceDialog
                        confirm="Save"
                        initialOwner={false}
                        initialTeams={["contractors", "design"]}
                        onClose={noop}
                        onSave={noop}
                        teams={memberTeams}
                        title="Mia Chen's teams"
                    />
                </Members>
            </Screen>
            <Screen
                detail="the last owner's flag can't be taken"
                members
                number="20"
                screen="20-last-owner"
            >
                <Members>
                    <HappyAgentTeamsChoiceDialog
                        confirm="Save"
                        initialOwner
                        initialTeams={[]}
                        onClose={noop}
                        onSave={noop}
                        ownerLocked="The server needs another owner first."
                        teams={memberTeams}
                        title="Steve Korshakov's teams"
                    />
                </Members>
            </Screen>
            <Screen
                detail="an invite's teams, picked by an admin: Finance gives what they don't hold, and only an owner invites an owner"
                members
                number="21"
                screen="21-invite-teams"
            >
                <Members>
                    <HappyAgentTeamsChoiceDialog
                        confirm="Use these"
                        initialOwner={false}
                        initialTeams={["contractors"]}
                        onClose={noop}
                        onSave={noop}
                        ownerLocked="Only an owner invites an owner."
                        teams={memberTeams.map((team) =>
                            team.id === "finance"
                                ? { ...team, locked: "It gives what you don't hold." }
                                : team,
                        )}
                        title="Invite into"
                    />
                </Members>
            </Screen>
        </ComponentPage>
    );
}
