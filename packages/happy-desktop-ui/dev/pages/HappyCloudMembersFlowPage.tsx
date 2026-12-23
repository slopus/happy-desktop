import type { ReactNode } from "react";
import {
    HappyAgentInvitesDialog,
    HappyAgentMemberDialog,
    HappyAgentMembersSettings,
    type HappyAgentExternalUserRow,
    type HappyAgentInviteNoticeView,
    type HappyAgentInviteRow,
    type HappyAgentInvitesStep,
    type HappyAgentMemberBotRow,
    type HappyAgentMemberRow,
    type HappyAgentMembersSettingsProps,
    type HappyAgentTeamChoiceRow,
} from "../../src";
import { ComponentPage } from "../kit";
import { HappyCloudSettingsScreen } from "./happyCloudSettingsScreen";

/** The component plan this page documents. */
export const componentNumber = "P-064";

const noop = () => undefined;

/** Bundled so nothing loads over the network. */
const DESIGN_IMAGE = new URL("../assets/team-design.webp", import.meta.url).href;
const STEVE_PHOTO = new URL("../assets/user-profile-photo.webp", import.meta.url).href;

/** The server's own teams, as a person or an invite is put in them. */
export const teams: readonly HappyAgentTeamChoiceRow[] = [
    { id: "admins", name: "Admins", color: "blue", detail: "1 person" },
    { id: "contractors", name: "Contractors", color: "teal", detail: "2 people" },
    { id: "design", name: "Design", color: "pink", imageUrl: DESIGN_IMAGE, detail: "4 people" },
    { id: "finance", name: "Finance", color: "green", detail: "4 people" },
];

/** The server's people, in the order the server lists them; the page sorts them by name. */
export const members: readonly HappyAgentMemberRow[] = [
    {
        id: "a-steve",
        userId: "u-steve",
        name: "Steve Korshakov",
        imageUrl: STEVE_PHOTO,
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
    {
        id: "a-tom",
        userId: "u-tom",
        name: "Tom Becker",
        teams: [],
        owner: false,
        joined: "Joined Nov 12",
        self: false,
        saving: false,
    },
    {
        id: "a-new",
        name: "Someone who hasn't signed in yet",
        teams: ["contractors"],
        owner: false,
        joined: "Joined Nov 20",
        self: false,
        saving: false,
    },
];

/** The server's shared bots, in its Shared Bots team. */
const bots: readonly HappyAgentMemberBotRow[] = [
    { id: "b-ledger", name: "Ledger", username: "ledger", createdBy: "Priya Shah" },
    { id: "b-scout", name: "Scout", username: "scout", createdBy: "Steve Korshakov" },
];

/** People mirrored in from elsewhere; the page puts disabled ones last. */
const externalUsers: readonly HappyAgentExternalUserRow[] = [
    {
        id: "ext-ann",
        name: "Ann Lee",
        handle: "ann",
        system: "slack",
        disabled: false,
        saving: false,
    },
    {
        id: "ext-boris",
        name: "Boris Ivanov",
        handle: "boris_i",
        system: "telegram",
        disabled: true,
        saving: false,
    },
    {
        id: "ext-cleo",
        name: "Cleo Park",
        handle: "cleo",
        system: "happy",
        disabled: false,
        saving: false,
    },
    { id: "ext-dan", name: "Dan Okafor", system: "matrix", disabled: false, saving: false },
];

export const invites: readonly HappyAgentInviteRow[] = [
    {
        id: "i-grace",
        email: "grace@example.com",
        status: "pending",
        delivery: "sent",
        detail: "Admins · Sent just now · Resend in a minute · Expires in 7 days",
        resendWaiting: true,
        saving: false,
    },
    {
        id: "i-edsger",
        email: "edsger@example.com",
        status: "pending",
        delivery: "failed",
        detail: "Member · Expires in 6 days",
        resendWaiting: false,
        saving: false,
    },
    {
        id: "i-link",
        status: "pending",
        detail: "Design · Used 1 of 5 · Expires in 3 days",
        resendWaiting: false,
        saving: false,
    },
    {
        id: "i-alan",
        email: "alan@example.com",
        status: "accepted",
        delivery: "sent",
        detail: "Member · Accepted by Alan Turing · Nov 8",
        resendWaiting: false,
        saving: false,
    },
    {
        id: "i-ken",
        email: "ken@example.com",
        status: "revoked",
        delivery: "sent",
        detail: "Member · Revoked Nov 6",
        resendWaiting: false,
        saving: false,
    },
    {
        id: "i-old",
        status: "expired",
        detail: "Member · Expired Nov 4 · Used once",
        resendWaiting: false,
        saving: false,
    },
    {
        id: "i-used",
        status: "exhausted",
        detail: "Design · Used 2 of 2",
        resendWaiting: false,
        saving: false,
    },
];

const LINK = "https://happybases.com/join#q3T9vYk2mLx8RfA0pWn4cZs7HbE1uJd6GoV5iNy_-Xt";

/** Settings › Members as an owner sees it, with what a screen varies. */
function Members(props: Partial<HappyAgentMembersSettingsProps>) {
    return (
        <HappyAgentMembersSettings
            bots={[]}
            externalUsers={[]}
            inviteEmail=""
            invites={invites}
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
            onBotOpen={noop}
            onExternalUserRemove={noop}
            onProfileOpen={noop}
            onRemove={noop}
            onTeamsChange={noop}
            owner
            serverName="acme"
            teams={teams}
            {...props}
        />
    );
}

/** The invites dialog over the list, with what a screen varies. */
function Invites(props: {
    readonly invites?: readonly HappyAgentInviteRow[];
    readonly notice?: HappyAgentInviteNoticeView;
    readonly email?: string;
    readonly creating?: "link" | "email";
    readonly step?: HappyAgentInvitesStep;
}) {
    return (
        <>
            <Members />
            <HappyAgentInvitesDialog
                grant={{ teams: ["contractors"], owner: false }}
                inviteEmail={props.email ?? ""}
                {...(props.creating ? { inviteCreating: props.creating } : {})}
                {...(props.notice ? { inviteNotice: props.notice } : {})}
                {...(props.step ? { initialStep: props.step } : {})}
                invites={props.invites ?? invites}
                onClose={noop}
                onGrantChange={noop}
                onInviteEmailChange={noop}
                onInviteEmailCreate={noop}
                onInviteLinkCreate={noop}
                onInviteNoticeDismiss={noop}
                onInviteResend={noop}
                onInviteRevoke={noop}
                teams={teams}
            />
        </>
    );
}

function Screen(props: { number: string; screen: string; detail: string; children: ReactNode }) {
    return (
        <HappyCloudSettingsScreen
            category="members"
            description="Who is on this server"
            detail={props.detail}
            number={props.number}
            screen={props.screen}
            title="Members"
        >
            {props.children}
        </HappyCloudSettingsScreen>
    );
}

const mia = members.find((member) => member.id === "a-mia")!;

export function HappyCloudMembersFlowPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Settings › Members on a Happy Cloud server: one list of who is on the server, each person with their avatar, name and role, sorted by name. Tapping someone opens their owner flag, teams and removal in a dialog, for a reader who may change them, and their profile otherwise. Invites sit behind the Invites button, which counts the pending ones: one dialog invites by email or link, says what the newcomer joins as, and lists pending invites to resend or revoke and past ones with how each ended. Every screen is shown at the desktop window and at a phone's width, where each dialog is a sheet risen from the bottom."
            title="Happy Cloud members flow"
        >
            <HappyCloudSettingsScreen
                categoriesShown
                category="members"
                description="Who is on this server"
                detail="on a phone, settings shows one pane at a time: the categories, and each page leads back to them"
                number="00"
                screen="00-categories"
                title="Members"
            >
                <Members />
            </HappyCloudSettingsScreen>
            <Screen
                detail="the list, as an owner sees it: Invites counts three pending"
                number="01"
                screen="01-members"
            >
                <Members />
            </Screen>
            <Screen
                detail="the list, as a member sees it: no Invites, and each row opens a profile"
                number="02"
                screen="02-members-read-only"
            >
                <Members manage={false} manageTeams={false} owner={false} />
            </Screen>
            <Screen
                detail="a change on its way, and one refused, each on its own row"
                number="03"
                screen="03-members-saving"
            >
                <Members
                    members={members.map((member) =>
                        member.id === "a-priya"
                            ? { ...member, saving: true }
                            : member.id === "a-ana"
                              ? {
                                    ...member,
                                    refusal:
                                        "You may only give or take what you hold yourself, so Finance is out of reach.",
                                }
                              : member,
                    )}
                />
            </Screen>
            <Screen
                detail="someone's owner flag and teams, saved together, with Remove"
                number="04"
                screen="04-member"
            >
                <Members defaultMemberOpen="a-mia" />
            </Screen>
            <Screen
                detail="as an admin, who is not an owner: the owner flag is locked, and so is Finance"
                number="05"
                screen="05-member-admin"
            >
                <Members
                    defaultMemberOpen="a-mia"
                    owner={false}
                    teams={teams.map((team) =>
                        team.id === "finance"
                            ? { ...team, locked: "It gives what you don't hold." }
                            : team,
                    )}
                />
            </Screen>
            <Screen
                detail="removing someone, confirmed on the dialog's second step"
                number="06"
                screen="06-member-remove"
            >
                <Members />
                <HappyAgentMemberDialog
                    initialStep="remove"
                    member={mia}
                    onClose={noop}
                    onProfileOpen={noop}
                    onRemove={noop}
                    onSave={noop}
                    removable
                    standing="Contractors, Design"
                    teams={teams}
                />
            </Screen>
            <Screen
                detail="invites: the form, what a newcomer joins as, pending and past invites"
                number="07"
                screen="07-invites"
            >
                <Invites />
            </Screen>
            <Screen
                detail="an email on its way: the address stays while the server answers"
                number="08"
                screen="08-invites-sending"
            >
                <Invites creating="email" email="linus@example.com" />
            </Screen>
            <Screen
                detail="a link just made, shown this once, to copy"
                number="09"
                screen="09-invites-link"
            >
                <Invites
                    notice={{ type: "link", link: LINK, detail: "Contractors · Expires in 7 days" }}
                />
            </Screen>
            <Screen
                detail="an invite whose email didn't go out: it is made, and can be resent"
                number="10"
                screen="10-invites-email-failed"
            >
                <Invites
                    notice={{
                        type: "email",
                        id: "i-linus",
                        email: "linus@example.com",
                        delivery: "failed",
                        detail: "Contractors · Expires in 7 days",
                        saving: false,
                    }}
                />
            </Screen>
            <Screen
                detail="a server that can't send email yet refuses, in the notice line"
                number="11"
                screen="11-invites-refused"
            >
                <Invites
                    email="linus@example.com"
                    notice={{
                        type: "refused",
                        message: "This server can't send email yet. Create a link instead.",
                    }}
                />
            </Screen>
            <Screen
                detail="what the next invite gives: owner flag and teams, a step of the same dialog"
                number="12"
                screen="12-invites-teams"
            >
                <Invites step={{ kind: "teams", chosen: ["contractors"], owner: false }} />
            </Screen>
            <Screen
                detail="revoking an invite, confirmed on its own step"
                number="13"
                screen="13-invites-revoke"
            >
                <Invites step={{ kind: "revoke", inviteId: "i-grace" }} />
            </Screen>
            <Screen detail="a server with no invites yet" number="14" screen="14-invites-empty">
                <Invites invites={[]} />
            </Screen>
            <Screen
                detail="shared bots and external users, each in its own section under the people; a disabled one dimmed"
                number="17"
                screen="17-members-bots-external"
            >
                <Members bots={bots} externalUsers={externalUsers} members={members.slice(0, 2)} />
            </Screen>
            <Screen
                detail="a smaller server, as a member sees it: no Remove on the external users"
                number="18"
                screen="18-members-bots-external-read-only"
            >
                <Members
                    bots={bots}
                    externalUsers={externalUsers}
                    members={members.slice(0, 2)}
                    manage={false}
                    manageTeams={false}
                    owner={false}
                />
            </Screen>
            <Screen detail="reading the members" number="15" screen="15-loading">
                <Members loading />
            </Screen>
            <Screen detail="the members could not be read" number="16" screen="16-error">
                <Members error="The server didn't answer. It may be restarting." />
            </Screen>
        </ComponentPage>
    );
}
