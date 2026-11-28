import type { ReactNode } from "react";
import {
    HappyAgentPermissionsSettings,
    HappyAgentSettingsShell,
    HappyAgentZoneDeleteDialog,
    HappyAgentZoneDetailsDialog,
    HappyAgentZonePage,
    HappyAgentZonePickDialog,
    HappyAgentZonePluginsSection,
    HappyAgentZonePoliciesSection,
    HappyAgentZonePolicyPage,
    type HappyAgentSettingsCategory,
    type HappyAgentZoneBotRow,
    type HappyAgentZoneCandidateRow,
    type HappyAgentZoneDeleteDialogProps,
    type HappyAgentZoneDetailsDialogProps,
    type HappyAgentZoneDraftView,
    type HappyAgentZoneMemberRow,
    type HappyAgentZonePageProps,
    type HappyAgentZonePersonRow,
    type HappyAgentZonePluginRow,
    type HappyAgentZonePolicyPageProps,
    type HappyAgentZoneRow,
    type HappyAgentZoneTeamRow,
} from "../../src";
import { ComponentPage, FullScreenSpecimen } from "../kit";

/** The component plan this page documents. */
export const componentNumber = "P-049";

/** The settings categories a Happy Cloud server lists. */
const categories: readonly HappyAgentSettingsCategory[] = [
    { icon: "settings", id: "general", label: "General", tone: "gray" },
    { icon: "users", id: "account", label: "Account", tone: "blue" },
    { icon: "bell", id: "sharing", label: "Notifications", tone: "red" },
    { group: "Agents", icon: "globe", id: "providers", label: "Inference", tone: "indigo" },
    { group: "Agents", icon: "terminal", id: "compute", label: "Compute", tone: "blue" },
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

/** The Payments zone's own picture, bundled so nothing loads over the network. */
const PAYMENTS_IMAGE = new URL("../assets/zone-payments.webp", import.meta.url).href;
const STEVE_PHOTO = new URL("../assets/user-profile-photo.webp", import.meta.url).href;

const people: readonly HappyAgentZonePersonRow[] = [
    { id: "u-ana", name: "Ana Lima", detail: "Research" },
    { id: "u-kirill", name: "Kirill", detail: "Admins · Finance" },
    { id: "u-mia", name: "Mia Chen", detail: "Research" },
    { id: "u-priya", name: "Priya Shah", detail: "Finance" },
    { id: "u-steve", name: "Steve Korshakov", imageUrl: STEVE_PHOTO, detail: "Owner" },
    { id: "u-tom", name: "Tom Becker" },
];

/** The server's teams, `owners` and `members` first, which a restricted zone may list. */
const teams: readonly HappyAgentZoneTeamRow[] = [
    { id: "owners", name: "Owners", color: "amber", detail: "The server's owners · 1 person" },
    { id: "members", name: "Members", color: "gray", detail: "Everyone on the server" },
    { id: "admins", name: "Admins", color: "blue", detail: "Team · 1 person" },
    { id: "finance", name: "Finance", color: "green", detail: "Team · 2 people" },
    { id: "research", name: "Research", color: "purple", detail: "Team · 2 people" },
];

/** The server's bots, which a restricted zone may list. */
const serverBots: readonly HappyAgentZoneBotRow[] = [
    { id: "b-ledger", name: "Ledger reconciler" },
    { id: "b-release", name: "Release manager" },
    { id: "b-support", name: "Support triage" },
];

const person = (id: string): HappyAgentZoneMemberRow => ({
    kind: "user",
    ...people.find((entry) => entry.id === id)!,
});
const team = (id: string): HappyAgentZoneMemberRow => ({
    kind: "team",
    ...teams.find((entry) => entry.id === id)!,
});
const owner = (id: string): HappyAgentZonePersonRow => people.find((entry) => entry.id === id)!;

/**
 * An open zone anyone may join; a research zone restricted to a team and
 * one person, with an owner; a zone off the internet and with no computers;
 * and Payments, restricted to the finance team, the owners and one bot, on
 * its own computers, with its own picture.
 */
const zones: readonly HappyAgentZoneRow[] = [
    {
        id: "z-sandbox",
        name: "Sandbox",
        description: "Throwaway work for trying tools out.",
        restricted: false,
        color: "teal",
        members: "everyone",
        internet: "on",
        compute: "any",
        agentCount: 0,
    },
    {
        id: "z-research",
        name: "Research",
        description: "Experiments and prototypes. Nothing here touches production data.",
        restricted: true,
        color: "amber",
        members: [team("research"), person("u-tom")],
        bots: [],
        internet: "on",
        compute: "any",
        owner: owner("u-ana"),
        agentCount: 3,
    },
    {
        id: "z-reading",
        name: "Reading room",
        description:
            "Agents read the handbook and customer notes here and write summaries. Nothing leaves it.",
        restricted: false,
        color: "indigo",
        members: "everyone",
        internet: "off",
        compute: "none",
        agentCount: 12,
    },
    {
        id: "z-payments",
        name: "Payments",
        description:
            "Stripe, refunds and the ledger. Agents here can move money. Card numbers, customer bank details and payout schedules never leave this zone.",
        restricted: true,
        color: "purple",
        imageUrl: PAYMENTS_IMAGE,
        members: [team("finance"), team("owners"), person("u-kirill")],
        bots: [serverBots[0]!],
        internet: "off",
        compute: "listed",
        owner: owner("u-steve"),
        agentCount: 0,
    },
];

/** The installations the Payments zone lists, with their tools. */
const zonePlugins: readonly HappyAgentZonePluginRow[] = [
    {
        id: "i-stripe",
        name: "Stripe",
        policyCount: 0,
        tools: [
            {
                name: "create_refund",
                description: "Refunds a charge, in full or in part.",
                enabled: true,
                policyCount: 1,
            },
            {
                name: "create_payment_link",
                description: "Makes a link a customer pays through.",
                enabled: false,
                changing: true,
                policyCount: 0,
            },
            {
                name: "list_charges",
                description: "Lists recent charges, newest first.",
                enabled: true,
                policyCount: 0,
            },
        ],
    },
    {
        id: "i-ledger",
        name: "Ledger",
        label: "Finance",
        needsSetup: true,
        allTools: true,
        policyCount: 1,
        tools: [
            {
                name: "reconcile",
                description: "Matches payouts to ledger entries.",
                enabled: true,
                policyCount: 0,
            },
            {
                name: "export_report",
                description: "Exports a month's ledger as CSV.",
                enabled: true,
                policyCount: 0,
            },
        ],
    },
    {
        id: "i-linear",
        name: "Linear",
        serverOff: true,
        policyCount: 0,
        tools: [
            {
                name: "create_issue",
                description: "Files an issue in a team's backlog.",
                enabled: false,
                policyCount: 0,
            },
        ],
    },
    // The built-in plugin lists no tools of its own.
    { id: "i-happy", name: "Happy", policyCount: 0, tools: [] },
];

/** The server's installations the zone doesn't list yet. */
const otherInstallations: readonly HappyAgentZoneCandidateRow[] = [
    { kind: "installation", id: "i-github", name: "GitHub" },
    { kind: "installation", id: "i-notion", name: "Notion" },
    { kind: "installation", id: "i-slack", name: "Slack" },
];

/** Every plugin and tool a policy of the Payments zone may be on. */
const policyTargets = [
    { value: "plugin:i-stripe", label: "Stripe · every tool" },
    { value: "tool:i-stripe/create_refund", label: "Stripe · create_refund" },
    { value: "tool:i-stripe/create_payment_link", label: "Stripe · create_payment_link" },
    { value: "tool:i-stripe/list_charges", label: "Stripe · list_charges" },
    { value: "plugin:i-ledger", label: "Ledger · Finance · every tool" },
    { value: "tool:i-ledger/reconcile", label: "Ledger · Finance · reconcile" },
    { value: "tool:i-ledger/export_report", label: "Ledger · Finance · export_report" },
];

const WEEKENDS_CODE = `# plugin access: no refunds on weekends, UTC.
from datetime import datetime, timezone

now = datetime.now(timezone.utc)
print("weekday", now.weekday())
if isinstance(request, Call) and request.tool == "create_refund":
    assert now.weekday() < 5, "Refunds are not issued on weekends."
`;

const WEEKENDS_CODE_TYPO = WEEKENDS_CODE.replace("request.tool ==", "request.tol ==");

const WEEKENDS_SAMPLE = JSON.stringify(
    {
        user: { id: "u-steve", teams: ["members", "owners"], permissions: [] },
        agent: { id: "a_1", kind: "task", mode: "auto" },
        action: "call",
        request: { tool: "create_refund", arguments: { charge: "ch_3PqL2", amount: 4200 } },
    },
    null,
    2,
);

const TYPO_DIAGNOSTICS = [
    "policy.py:6:23: error[unresolved-attribute] Object of type `Call` has no attribute `tol`",
];

/** The window Happy opens at, and its minimum. */
const WINDOWS = [
    { width: 1100, height: 760 },
    { width: 720, height: 640 },
] as const;

/** A zone's page heading, in place of the Permissions one, with a way back. */
interface Heading {
    readonly title: string;
    readonly description: string;
}

/** One screen of the settings window on Permissions, at both review window sizes. */
function Screen(props: {
    number: string;
    screen: string;
    detail: string;
    heading?: Heading;
    children: ReactNode;
}) {
    return WINDOWS.map((window) => (
        <FullScreenSpecimen
            detail={props.detail}
            key={window.width}
            label={`Settings — Permissions, ${String(window.width)} × ${String(window.height)}`}
            number={props.number}
            screen={`${props.screen}-${String(window.width)}x${String(window.height)}`}
            window={window}
        >
            {/* The overlay is fixed; the transform keeps a dialog inside its screen. */}
            <div style={{ display: "flex", transform: "translateZ(0)" }}>
                <HappyAgentSettingsShell
                    activeCategoryId="permissions"
                    categories={categories}
                    description={
                        props.heading?.description ?? "The server's zones and who may join each"
                    }
                    onCategorySelect={noop}
                    onClose={noop}
                    title={props.heading?.title ?? "Permissions"}
                    {...(props.heading ? { onBack: noop } : {})}
                >
                    {props.children}
                </HappyAgentSettingsShell>
            </div>
        </FullScreenSpecimen>
    ));
}

function List(props: { manage: boolean; empty?: boolean }) {
    return (
        <HappyAgentPermissionsSettings
            loading={false}
            manage={props.manage}
            onZoneCreate={noop}
            onZoneOpen={noop}
            zones={props.empty ? [] : zones}
        />
    );
}

const zoneOf = (id: string): HappyAgentZoneRow => zones.find((zone) => zone.id === id)!;

/** The settings header over a zone's page, with the way back to the list. */
const ZONE_HEADING: Heading = {
    title: "Permissions",
    description: "A zone: who may join, and what its agents reach",
};

/** A zone's page, as someone who may manage it sees it. */
function Page(props: Partial<HappyAgentZonePageProps> & { readonly zoneId: string }) {
    const { zoneId, ...rest } = props;
    return (
        <HappyAgentZonePage
            manage
            onBotRemove={noop}
            onBotsAdd={noop}
            onDetailsOpen={noop}
            onMemberRemove={noop}
            onMembersAdd={noop}
            zone={zoneOf(zoneId)}
            {...rest}
        />
    );
}

/** The Payments zone's page with what it may reach: its plugins, and the policies on them. */
function ReachPage(props: {
    readonly manage: boolean;
    readonly expanded: readonly string[];
    /** False for a server with plugins on zones but no policies yet. */
    readonly policies?: boolean;
}) {
    const policies = props.policies !== false;
    return (
        <Page manage={props.manage} zoneId="z-payments">
            <HappyAgentZonePluginsSection
                expanded={props.expanded}
                manage={props.manage}
                policies={policies}
                onAdd={noop}
                onRemove={noop}
                onToggle={noop}
                onToolChange={noop}
                plugins={zonePlugins}
            />
            {policies ? (
                <HappyAgentZonePoliciesSection
                    canAdd
                    manage={props.manage}
                    onAdd={noop}
                    onOpen={noop}
                    policies={[
                        {
                            id: "p-weekends",
                            description: "No refunds on weekends",
                            targetLabel: "Stripe · create_refund",
                            enabled: true,
                        },
                        {
                            id: "p-exports",
                            description: "Ledger exports only for finance",
                            targetLabel: "Ledger · Finance · every tool",
                            enabled: false,
                        },
                    ]}
                />
            ) : null}
        </Page>
    );
}

/** The settings header over the "not on weekends" policy. */
const POLICY_HEADING: Heading = { title: "Policy", description: "Stripe · create_refund" };

/** The "not on weekends" policy on Stripe's refund tool, on its own page. */
function Policy(props: Partial<HappyAgentZonePolicyPageProps>) {
    return (
        <HappyAgentZonePolicyPage
            clock="2026-11-28T10:00:00Z"
            clockPinned
            code={WEEKENDS_CODE}
            deleting={false}
            description="No refunds on weekends"
            diagnostics={[]}
            edited={false}
            enabled
            manage
            onClockChange={noop}
            onClockPinnedChange={noop}
            onCodeChange={noop}
            onDelete={noop}
            onDescriptionChange={noop}
            onDiscard={noop}
            onEnabledChange={noop}
            onSampleChange={noop}
            onSave={noop}
            onTargetChange={noop}
            onTest={noop}
            sample={WEEKENDS_SAMPLE}
            saved
            saving={false}
            target="tool:i-stripe/create_refund"
            targetKind="tool"
            targets={policyTargets}
            testing={false}
            {...props}
        />
    );
}

/** A listed zone's settings, as its details modal opens them. */
function draftOf(zone: HappyAgentZoneRow): HappyAgentZoneDraftView {
    return {
        name: zone.name,
        description: zone.description,
        color: zone.color,
        restricted: zone.restricted,
        internet: zone.internet,
        compute: zone.compute,
        owner: zone.owner?.id ?? null,
    };
}

/** A zone's details modal, or with `create` a new zone's. */
function Details(
    props: Partial<HappyAgentZoneDetailsDialogProps> & {
        readonly zoneId?: string;
        readonly create?: boolean;
    },
) {
    const { zoneId, create, ...rest } = props;
    const zone = create ? undefined : zoneOf(zoneId ?? "z-payments");
    return (
        <HappyAgentZoneDetailsDialog
            draft={
                zone
                    ? draftOf(zone)
                    : {
                          name: "",
                          description: "",
                          color: "blue",
                          restricted: false,
                          internet: "on",
                          compute: "any",
                          owner: "u-steve",
                      }
            }
            edited={false}
            imageSaving={false}
            manage
            onClose={noop}
            onColorChange={noop}
            onComputeChange={noop}
            onDelete={noop}
            onDescriptionChange={noop}
            onImagePick={noop}
            onImageRemove={noop}
            onInternetChange={noop}
            onNameChange={noop}
            onOwnerChange={noop}
            onRestrictedChange={noop}
            onSave={noop}
            people={people}
            saving={false}
            {...(zone
                ? {
                      zone: {
                          ...(zone.imageUrl ? { imageUrl: zone.imageUrl } : {}),
                          listsAnyone: zone.members !== "everyone" && zone.members.length > 0,
                          ...(zone.agentCount > 0
                              ? {
                                    deleteBlocked: `${String(zone.agentCount)} agents are in it, archived ones included, and agents never leave a zone. Only an empty zone can be deleted.`,
                                }
                              : {}),
                      },
                  }
                : {})}
            {...rest}
        />
    );
}

function Delete(props: Partial<HappyAgentZoneDeleteDialogProps>) {
    return (
        <HappyAgentZoneDeleteDialog
            deleting={false}
            name="Sandbox"
            onClose={noop}
            onDelete={noop}
            {...props}
        />
    );
}

/** The teams, then the people, a zone doesn't list yet, as its add modal offers them. */
function unlisted(zoneId: string): readonly HappyAgentZoneCandidateRow[] {
    const members = zoneOf(zoneId).members;
    const listed = (kind: "user" | "team", id: string): boolean =>
        members !== "everyone" && members.some((entry) => entry.kind === kind && entry.id === id);
    return [
        ...teams
            .filter((entry) => !listed("team", entry.id))
            .map((entry): HappyAgentZoneCandidateRow => ({ kind: "team", ...entry })),
        ...people
            .filter((entry) => !listed("user", entry.id))
            .map((entry): HappyAgentZoneCandidateRow => ({ kind: "user", ...entry })),
    ];
}

export function HappyCloudPermissionsFlowPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Settings › Permissions on a Happy Cloud server: the server's zones, oldest first, each with its picture or colour, owner, who may join, the computers its agents use and how many agents are in it. An agent in no zone runs on the server's defaults. A row opens the zone's page, built for reviewing who may reach it: a header with the zone's details, then on a restricted zone the people, teams and bots it lets in, each added in its own modal and removed in place, then the internet and computers its agents reach, its plugins with a switch per tool, and its policies. The details modal holds the rest of the zone's settings and Delete. A member without zones.manage reads the same pages."
            title="Happy Cloud permissions flow"
        >
            <Screen detail="zones, for someone who may manage them" number="01" screen="01-list">
                <List manage />
            </Screen>
            <Screen detail="zones, read-only for a member" number="02" screen="02-read-only">
                <List manage={false} />
            </Screen>
            <Screen detail="no zones yet: the server's defaults" number="03" screen="03-empty">
                <List empty manage />
            </Screen>
            <Screen detail="a new zone" number="04" screen="04-create">
                <List manage />
                <Details create />
            </Screen>
            <Screen
                detail="a restricted zone: teams, a person and a bot, off the internet, on its own computers"
                heading={ZONE_HEADING}
                number="05"
                screen="05-restricted"
            >
                <Page zoneId="z-payments" />
            </Screen>
            <Screen
                detail="a restricted zone's details"
                heading={ZONE_HEADING}
                number="06"
                screen="06-restricted-details"
            >
                <Page zoneId="z-payments" />
                <Details />
            </Screen>
            <Screen
                detail="adding people and teams, a team and a person picked"
                heading={ZONE_HEADING}
                number="07"
                screen="07-add-members"
            >
                <Page zoneId="z-payments" />
                <HappyAgentZonePickDialog
                    candidates={unlisted("z-payments")}
                    kind="members"
                    onAdd={noop}
                    onClose={noop}
                    onQueryChange={noop}
                    onToggle={noop}
                    query=""
                    saving={false}
                    selected={[
                        { kind: "team", id: "admins" },
                        { kind: "user", id: "u-priya" },
                    ]}
                />
            </Screen>
            <Screen
                detail="adding bots to a restricted zone"
                heading={ZONE_HEADING}
                number="08"
                screen="08-add-bots"
            >
                <Page zoneId="z-payments" />
                <HappyAgentZonePickDialog
                    candidates={serverBots
                        .slice(1)
                        .map((bot): HappyAgentZoneCandidateRow => ({ kind: "bot", ...bot }))}
                    kind="bots"
                    onAdd={noop}
                    onClose={noop}
                    onQueryChange={noop}
                    onToggle={noop}
                    query=""
                    saving={false}
                    selected={[{ kind: "bot", id: "b-release" }]}
                />
            </Screen>
            <Screen
                detail="a restricted zone, read-only for a member"
                heading={ZONE_HEADING}
                number="09"
                screen="09-restricted-read-only"
            >
                <Page manage={false} zoneId="z-payments" />
            </Screen>
            <Screen
                detail="a restricted zone's details, read-only for a member"
                heading={ZONE_HEADING}
                number="10"
                screen="10-details-read-only"
            >
                <Page manage={false} zoneId="z-payments" />
                <Details manage={false} />
            </Screen>
            <Screen
                detail="an open zone: everyone on the server may join"
                heading={ZONE_HEADING}
                number="11"
                screen="11-open"
            >
                <Page zoneId="z-sandbox" />
            </Screen>
            <Screen
                detail="an open zone with no internet and no computers"
                heading={ZONE_HEADING}
                number="12"
                screen="12-offline"
            >
                <Page zoneId="z-reading" />
            </Screen>
            <Screen
                detail="a zone restricted to a team and a person, with agents in it"
                heading={ZONE_HEADING}
                number="13"
                screen="13-research"
            >
                <Page zoneId="z-research" />
            </Screen>
            <Screen
                detail="opening a restricted zone, which clears its lists"
                heading={ZONE_HEADING}
                number="14"
                screen="14-opening"
            >
                <Page zoneId="z-research" />
                <Details
                    draft={{ ...draftOf(zoneOf("z-research")), restricted: false }}
                    edited
                    zoneId="z-research"
                />
            </Screen>
            <Screen
                detail="a description over 2000 characters"
                heading={ZONE_HEADING}
                number="15"
                screen="15-description-too-long"
            >
                <Page zoneId="z-sandbox" />
                <Details
                    draft={{
                        ...draftOf(zoneOf("z-sandbox")),
                        description: "Throwaway work for trying tools out. ".repeat(60),
                    }}
                    edited
                    zoneId="z-sandbox"
                />
            </Screen>
            <Screen
                detail="a zone's plugins: tools switched on one by one, a legacy all-tools listing, one off on the server, and policies"
                heading={ZONE_HEADING}
                number="16"
                screen="16-plugins"
            >
                <ReachPage expanded={["i-stripe", "i-ledger"]} manage />
            </Screen>
            <Screen
                detail="adding a plugin installation to the zone"
                heading={ZONE_HEADING}
                number="17"
                screen="17-add-plugins"
            >
                <ReachPage expanded={[]} manage />
                <HappyAgentZonePickDialog
                    candidates={otherInstallations}
                    kind="plugins"
                    onAdd={noop}
                    onClose={noop}
                    onQueryChange={noop}
                    onToggle={noop}
                    query=""
                    saving={false}
                    selected={[{ kind: "installation", id: "i-notion" }]}
                />
            </Screen>
            <Screen
                detail="the zone's plugins and policies, read-only for a member"
                heading={ZONE_HEADING}
                number="18"
                screen="18-plugins-read-only"
            >
                <ReachPage expanded={["i-stripe"]} manage={false} />
            </Screen>
            <Screen
                detail="a server with zones' plugins but no policies yet: nothing about policies"
                heading={ZONE_HEADING}
                number="19"
                screen="19-plugins-without-policies"
            >
                <ReachPage expanded={["i-stripe"]} manage policies={false} />
            </Screen>
            <Screen
                detail="writing a new policy"
                heading={{ title: "New policy", description: "Stripe · create_refund" }}
                number="20"
                screen="20-policy-new"
            >
                <Policy
                    clockPinned={false}
                    code={"# Deny by ending in a message, or with an assert:\n"}
                    description=""
                    saved={false}
                />
            </Screen>
            <Screen
                detail="not on weekends, tested on a Saturday: denied"
                heading={POLICY_HEADING}
                number="21"
                screen="21-policy-deny"
            >
                <Policy
                    test={{
                        verdict: "deny",
                        message: "Refunds are not issued on weekends.",
                        diagnostics: [],
                        output: "weekday 5\n",
                        durationMs: 0.8,
                    }}
                />
            </Screen>
            <Screen
                detail="not on weekends, tested on a Monday: allowed"
                heading={POLICY_HEADING}
                number="22"
                screen="22-policy-allow"
            >
                <Policy
                    clock="2026-11-30T10:00:00Z"
                    test={{
                        verdict: "allow",
                        diagnostics: [],
                        output: "weekday 0\n",
                        durationMs: 0.7,
                    }}
                />
            </Screen>
            <Screen
                detail="a typo, tested: an error with the type checker's findings"
                heading={POLICY_HEADING}
                number="23"
                screen="23-policy-error"
            >
                <Policy
                    code={WEEKENDS_CODE_TYPO}
                    edited
                    test={{
                        verdict: "error",
                        message:
                            'The policy "No refunds on weekends" doesn\'t type-check, so this is denied.',
                        diagnostics: TYPO_DIAGNOSTICS,
                        output: "",
                        durationMs: 0.3,
                    }}
                />
            </Screen>
            <Screen
                detail="saving a typo: refused with the type checker's findings"
                heading={POLICY_HEADING}
                number="24"
                screen="24-policy-refused"
            >
                <Policy
                    code={WEEKENDS_CODE_TYPO}
                    diagnostics={TYPO_DIAGNOSTICS}
                    edited
                    error="The policy doesn't type-check, so it wasn't saved."
                />
            </Screen>
            <Screen
                detail="a policy, read-only for a member"
                heading={POLICY_HEADING}
                number="25"
                screen="25-policy-read-only"
            >
                <Policy clockPinned={false} manage={false} />
            </Screen>
            <Screen
                detail="deleting an empty zone"
                heading={ZONE_HEADING}
                number="26"
                screen="26-delete"
            >
                <Page zoneId="z-sandbox" />
                <Delete />
            </Screen>
            <Screen
                detail="a zone with agents in it can't be deleted"
                heading={ZONE_HEADING}
                number="27"
                screen="27-delete-blocked"
            >
                <Page zoneId="z-research" />
                <Delete
                    blocked="3 agents are in it, archived ones included, and agents never leave a zone. Only an empty zone can be deleted."
                    name="Research"
                />
            </Screen>
        </ComponentPage>
    );
}
