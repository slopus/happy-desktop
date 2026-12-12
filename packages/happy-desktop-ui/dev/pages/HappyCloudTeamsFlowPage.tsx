import type { ReactNode } from "react";
import {
    HappyAgentTeamDeleteDialog,
    HappyAgentTeamDetailsDialog,
    HappyAgentTeamPage,
    HappyAgentTeamPickDialog,
    HappyAgentTeamsSettings,
    type HappyAgentTeamCandidateRow,
    type HappyAgentTeamDetailsDialogProps,
    type HappyAgentTeamPageProps,
    type HappyAgentTeamPermissionRow,
    type HappyAgentTeamPersonRow,
    type HappyAgentTeamRow,
} from "../../src";
import { ComponentPage } from "../kit";
import {
    HappyCloudSettingsScreen,
    type HappyCloudSettingsHeading,
} from "./happyCloudSettingsScreen";

/** The component plan this page documents. */
export const componentNumber = "P-063";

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
        id: "shared_bots",
        kind: "shared_bots",
        name: "Shared Bots",
        description: "",
        color: "indigo",
        memberCount: 2,
        permissionCount: 0,
        holds: [],
        insideOf: [],
    },
    {
        id: "external_users",
        kind: "external_users",
        name: "External Users",
        description: "",
        color: "purple",
        memberCount: 3,
        permissionCount: 0,
        holds: [],
        insideOf: [],
    },
    {
        id: "admins",
        kind: "custom",
        name: "Admins",
        description: "Run the server day to day: people, teams and policy.",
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
    { id: "payments.manage", description: "Change the card and buy credit." },
    { id: "policy.edit", description: "Change the server's security policy." },
];

const HELD: Readonly<Record<string, readonly string[]>> = {
    members: ["content.write", "compute.use", "secrets.own", "usage.view_server"],
    admins: ["members.manage", "teams.manage", "policy.edit", "usage.view_server"],
    design: ["content.write", "compute.use"],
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
    shared_bots: [
        { id: "b-ledger", name: "Ledger", detail: "Shared bot", direct: false, profileless: true },
        { id: "b-scout", name: "Scout", detail: "Shared bot", direct: false, profileless: true },
    ],
    external_users: [
        { id: "ext-ann", name: "Ann Lee", detail: "Slack", direct: false, profileless: true },
        { id: "ext-cleo", name: "Cleo Park", detail: "Happy", direct: false, profileless: true },
        { id: "ext-dan", name: "Dan Okafor", detail: "matrix", direct: false, profileless: true },
    ],
    design: [
        { id: "a-ana", name: "Ana Lima", detail: "Directly", direct: true },
        { id: "a-lena", name: "Lena Ortiz", detail: "Through Contractors", direct: false },
        { id: "a-mia", name: "Mia Chen", detail: "Directly · Through Contractors", direct: true },
        { id: "a-tom", name: "Tom Becker", detail: "Directly", direct: true },
    ],
};

const TEAM_HEADING: HappyCloudSettingsHeading = {
    title: "Teams",
    description: "A team: what it holds, and who is in it",
};

/** One screen of Settings › Teams, at the desktop window and at a phone's width. */
function Screen(props: {
    number: string;
    screen: string;
    detail: string;
    heading?: HappyCloudSettingsHeading;
    children: ReactNode;
}) {
    return (
        <HappyCloudSettingsScreen
            category="teams"
            description="Who holds which permissions on this server"
            detail={props.detail}
            number={props.number}
            screen={props.screen}
            title="Teams"
            {...(props.heading ? { heading: props.heading } : {})}
        >
            {props.children}
        </HappyCloudSettingsScreen>
    );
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
    { id: "a-new", name: "Someone who hasn't signed in yet" },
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

export function HappyCloudTeamsFlowPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Settings › Teams on a Happy Cloud server: who holds which permissions. Owners and Members come first; the server keeps them in step with its people, so nobody adds or removes anyone there. Owners hold every permission. Members' permissions are everyone's and may be changed. A custom team holds permissions, people, and other teams, Owners and Members included, and its page changes each, saved at once, bounded by what the reader holds. Its picture, name, colour and description live in its details modal with Delete. Each screen is shown at the desktop window and at a phone's width, where every dialog is a sheet. Settings › Members has its own flow page."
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
                detail="adding people, someone not yet signed in among them"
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
            <Screen
                detail="Shared Bots: every shared bot; it holds no permissions, since policies say what bots may do"
                heading={TEAM_HEADING}
                number="18"
                screen="18-shared-bots"
            >
                <Page manage={false} permissions={[]} teamId="shared_bots" />
            </Screen>
            <Screen
                detail="External Users: everyone mirrored in from elsewhere, held to policies too"
                heading={TEAM_HEADING}
                number="19"
                screen="19-external-users"
            >
                <Page manage={false} permissions={[]} teamId="external_users" />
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
        </ComponentPage>
    );
}
