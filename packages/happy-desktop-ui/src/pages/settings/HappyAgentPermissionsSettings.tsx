import { useRef, type ReactNode } from "react";
import { Avatar } from "../../Avatar";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { Checkbox } from "../../Checkbox";
import { Icon } from "../../Icon";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { Select } from "../../Select";
import { Spinner } from "../../Spinner";
import { Switch } from "../../Switch";
import { TextField } from "../../TextField";
import { SearchField } from "../../TitleBar";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

/** The fixed palette a zone's or team's colour is picked from. */
export type HappyAgentZoneColorName =
    | "gray"
    | "red"
    | "orange"
    | "amber"
    | "green"
    | "teal"
    | "blue"
    | "indigo"
    | "purple"
    | "pink";

/** The palette in the order the picker offers it. */
export const HAPPY_AGENT_ZONE_PALETTE: readonly HappyAgentZoneColorName[] = [
    "gray",
    "red",
    "orange",
    "amber",
    "green",
    "teal",
    "blue",
    "indigo",
    "purple",
    "pink",
];

export const HAPPY_AGENT_ZONE_COLOR_LABEL: Readonly<Record<HappyAgentZoneColorName, string>> = {
    gray: "Gray",
    red: "Red",
    orange: "Orange",
    amber: "Amber",
    green: "Green",
    teal: "Teal",
    blue: "Blue",
    indigo: "Indigo",
    purple: "Purple",
    pink: "Pink",
};

/** The longest description a zone takes. */
export const HAPPY_AGENT_ZONE_DESCRIPTION_LIMIT = 2000;

/** Whether a zone's agents reach the internet. */
export type HappyAgentZoneInternetView = "on" | "off";

/** Which computers a zone's agents may use. */
export type HappyAgentZoneComputeView = "any" | "listed" | "none";

/** A person on the server, as a zone names them. */
export interface HappyAgentZonePersonRow {
    readonly id: string;
    /** Already worded where they saved no name. */
    readonly name: string;
    readonly imageUrl?: string;
    /** What they are on the server, such as "Owner · Design", where it says anything. */
    readonly detail?: string;
}

/** A team, as a restricted zone lists it or may add it. */
export interface HappyAgentZoneTeamRow {
    readonly id: string;
    readonly name: string;
    readonly color: HappyAgentZoneColorName;
    readonly imageUrl?: string;
    /** How many people are in it, already worded. */
    readonly detail?: string;
}

/** Someone a restricted zone lets in: a person, or everyone in a team. */
export type HappyAgentZoneMemberRow =
    | ({ readonly kind: "user" } & HappyAgentZonePersonRow)
    | ({ readonly kind: "team" } & HappyAgentZoneTeamRow);

/** A server bot, as a restricted zone lists it. */
export interface HappyAgentZoneBotRow {
    readonly id: string;
    readonly name: string;
    readonly imageUrl?: string;
}

/** One zone, as the list shows it. */
export interface HappyAgentZoneRow {
    readonly id: string;
    readonly name: string;
    readonly description: string;
    /** Only the people, teams and bots it lists may join. */
    readonly restricted: boolean;
    readonly color: HappyAgentZoneColorName;
    readonly imageUrl?: string;
    /** Who may join: every member of an open zone, or the people and teams listed. */
    readonly members: "everyone" | readonly HappyAgentZoneMemberRow[];
    /** The bots whose agents may join a restricted zone; absent on an open one. */
    readonly bots?: readonly HappyAgentZoneBotRow[];
    readonly internet: HappyAgentZoneInternetView;
    readonly compute: HappyAgentZoneComputeView;
    /** Its author, shown only. */
    readonly owner?: HappyAgentZonePersonRow;
    readonly agentCount: number;
}

/**
 * A zone's picture, or a tile in its colour where it has none, with a lock
 * for a restricted zone and a globe for an open one. The colour is the
 * zone's, never its state.
 */
export function HappyAgentZoneMark(props: {
    readonly restricted: boolean;
    readonly color: HappyAgentZoneColorName;
    readonly imageUrl?: string;
    readonly size?: "medium" | "large";
}) {
    return (
        <span
            aria-hidden="true"
            className="happy-agent-zones__mark"
            data-color={props.color}
            data-happy-desktop-ui="zone-mark"
            data-size={props.size ?? "medium"}
        >
            {props.imageUrl ? (
                <img
                    alt=""
                    className="happy-agent-zones__mark-image"
                    draggable={false}
                    src={props.imageUrl}
                />
            ) : (
                <Icon
                    name={props.restricted ? "lock" : "globe"}
                    size={props.size === "large" ? 24 : 18}
                />
            )}
        </span>
    );
}

/** A team's picture, or a tile in its colour under a group of people where it has none. */
export function HappyAgentTeamMark(props: {
    readonly color: HappyAgentZoneColorName;
    readonly imageUrl?: string;
    readonly size?: "medium" | "large";
}) {
    return (
        <span
            aria-hidden="true"
            className="happy-agent-zones__mark"
            data-color={props.color}
            data-happy-desktop-ui="team-mark"
            data-size={props.size ?? "medium"}
        >
            {props.imageUrl ? (
                <img
                    alt=""
                    className="happy-agent-zones__mark-image"
                    draggable={false}
                    src={props.imageUrl}
                />
            ) : (
                <Icon name="users" size={props.size === "large" ? 24 : 18} />
            )}
        </span>
    );
}

function agentsText(count: number): string {
    return `${String(count)} ${count === 1 ? "agent" : "agents"}`;
}

function botsText(count: number): string {
    if (count === 0) return "No bots";
    return `${String(count)} ${count === 1 ? "bot" : "bots"}`;
}

function membersText(members: HappyAgentZoneRow["members"]): string {
    if (members === "everyone") return "Every member";
    if (members.length === 0) return "Nobody listed";
    return members.map((member) => member.name).join(", ");
}

const INTERNET_TEXT: Readonly<Record<HappyAgentZoneInternetView, string>> = {
    on: "Internet on",
    off: "No internet",
};

const COMPUTE_TEXT: Readonly<Record<HappyAgentZoneComputeView, string>> = {
    any: "Any computer",
    listed: "Only its computers",
    none: "No computers",
};

/** What each setting means for the zone's agents, in one line. */
const INTERNET_NOTE: Readonly<Record<HappyAgentZoneInternetView, string>> = {
    on: "Agents here search and fetch the web, and commands reach approved hosts.",
    off: "No web tools and no network for commands, even in Full access. The security zone's plugins and git still work.",
};

const COMPUTE_NOTE: Readonly<Record<HappyAgentZoneComputeView, string>> = {
    any: "The computers that list no security zone, and those that list this one.",
    listed: "Only the computers that list this security zone.",
    none: "No computer: no shell, computer or MCP server tools.",
};

const COMPUTE_LABEL: Readonly<Record<HappyAgentZoneComputeView, string>> = {
    any: "Any computer",
    listed: "Only its computers",
    none: "None",
};

function HappyAgentZoneOwner(props: {
    readonly owner: HappyAgentZonePersonRow;
    /** Beside an "Owner" label, the name alone. */
    readonly nameOnly?: boolean;
}) {
    return (
        <span className="happy-agent-zones__owner" data-happy-desktop-ui="zone-owner">
            <Avatar
                initials={props.owner.name.slice(0, 1).toUpperCase()}
                placeholderSeed={props.owner.id}
                size="xs"
                {...(props.owner.imageUrl ? { imageUrl: props.owner.imageUrl } : {})}
            />
            <span className="happy-agent-zones__owner-name">
                {props.nameOnly ? props.owner.name : `Owned by ${props.owner.name}`}
            </span>
        </span>
    );
}

/** A restricted zone's badge, and one for a zone kept off the internet. */
function HappyAgentZoneTags(props: { readonly zone: HappyAgentZoneRow }) {
    return (
        <>
            {props.zone.restricted ? (
                <span className="happy-agent-zones__tag" data-tone="restricted">
                    Restricted
                </span>
            ) : null}
            {props.zone.internet === "off" ? (
                <span className="happy-agent-zones__tag">No internet</span>
            ) : null}
        </>
    );
}

/** A zone's row, which opens its page. */
function HappyAgentZoneItem(props: {
    readonly zone: HappyAgentZoneRow;
    onOpen: (zoneId: string) => void;
}) {
    const zone = props.zone;
    return (
        <button
            className="happy-agent-zones__row"
            data-happy-desktop-ui="zone"
            onClick={() => props.onOpen(zone.id)}
            type="button"
        >
            <HappyAgentZoneMark
                color={zone.color}
                restricted={zone.restricted}
                {...(zone.imageUrl ? { imageUrl: zone.imageUrl } : {})}
            />
            <span className="happy-agent-zones__text">
                <span className="happy-agent-zones__title">
                    <span className="happy-agent-zones__name">{zone.name}</span>
                    <HappyAgentZoneTags zone={zone} />
                    <span className="happy-agent-zones__color" data-color={zone.color}>
                        <span className="happy-agent-zones__swatch-dot" />
                        {HAPPY_AGENT_ZONE_COLOR_LABEL[zone.color]}
                    </span>
                </span>
                {zone.description ? (
                    <span className="happy-agent-zones__description">{zone.description}</span>
                ) : null}
                <span className="happy-agent-zones__meta" data-wrap="">
                    {[
                        membersText(zone.members),
                        ...(zone.bots ? [botsText(zone.bots.length)] : []),
                        ...(zone.compute === "any" ? [] : [COMPUTE_TEXT[zone.compute]]),
                        agentsText(zone.agentCount),
                    ].join(" · ")}
                </span>
                {zone.owner ? <HappyAgentZoneOwner owner={zone.owner} /> : null}
            </span>
            <span aria-hidden="true" className="happy-agent-zones__row-actions">
                <Icon name="chevron-right" size={16} />
            </span>
        </button>
    );
}

export interface HappyAgentPermissionsSettingsProps {
    readonly loading: boolean;
    readonly error?: string;
    /** Whether the reader may create, change and delete zones. */
    readonly manage: boolean;
    /** Oldest first. */
    readonly zones: readonly HappyAgentZoneRow[];
    onZoneCreate: () => void;
    /** Opens a zone's page, for anyone; it is read-only without `zones.manage`. */
    onZoneOpen: (zoneId: string) => void;
}

/**
 * Settings › Zones on a Happy Cloud server: the server's zones, with
 * who may join each, what its agents reach and how many are in it. Someone
 * without `zones.manage` reads the same list with nothing to change.
 */
export function HappyAgentPermissionsSettings(props: HappyAgentPermissionsSettingsProps) {
    if (props.error)
        return (
            <Banner tone="danger" title="Security Zones unavailable">
                {props.error}
            </Banner>
        );
    if (props.loading)
        return (
            <Box className="happy-agent-settings__pending">
                <Spinner size={16} />
                <span>Reading the security zones…</span>
            </Box>
        );
    return (
        <>
            {props.manage ? null : (
                <Banner tone="info">
                    Only people whose teams may manage security zones can change them.
                </Banner>
            )}
            <HappyAgentSettingsSection
                description="An agent in no security zone gets the server's defaults: the plugins enabled on the server with their default tools, the internet, and the computers that list no security zone. A security zone replaces them for the agents that join it, once. The permission reviewer judges every join, and every subtask or message across security zones."
                title="Security Zones"
            >
                {props.zones.length === 0 ? (
                    <Box className="happy-agent-zones__none">
                        No security zones, so every agent runs on the server&apos;s defaults.
                    </Box>
                ) : (
                    <Box className="happy-agent-zones__list" data-happy-desktop-ui="zones">
                        {props.zones.map((zone) => (
                            <HappyAgentZoneItem
                                key={zone.id}
                                onOpen={props.onZoneOpen}
                                zone={zone}
                            />
                        ))}
                    </Box>
                )}
            </HappyAgentSettingsSection>
            {props.manage ? (
                <Box className="happy-agent-zones__actions">
                    <Button
                        icon="plus"
                        onClick={props.onZoneCreate}
                        size="small"
                        variant="secondary"
                    >
                        Add security zone
                    </Button>
                </Box>
            ) : null}
        </>
    );
}

/** A person, team, bot or plugin installation on a zone's page, as its actions name it. */
export interface HappyAgentZoneEntryRef {
    readonly kind: "user" | "team" | "bot" | "installation";
    readonly id: string;
}

function refSame(left: HappyAgentZoneEntryRef | undefined, right: HappyAgentZoneEntryRef): boolean {
    return left !== undefined && left.kind === right.kind && left.id === right.id;
}

export interface HappyAgentZonePageProps {
    readonly zone: HappyAgentZoneRow;
    /** Whether the reader may change the zone; without it every part is read-only. */
    readonly manage: boolean;
    /** The person, team or bot whose removal is on its way. */
    readonly removing?: HappyAgentZoneEntryRef;
    /** Why the last change on the page did not go through. */
    readonly error?: string;
    /** Opens the details modal, which holds the rest of the zone's settings. */
    onDetailsOpen: () => void;
    onMembersAdd: () => void;
    onMemberRemove: (member: { readonly kind: "user" | "team"; readonly id: string }) => void;
    onBotsAdd: () => void;
    onBotRemove: (botId: string) => void;
    /** Further sections of the zone, after what its agents reach. */
    children?: ReactNode;
}

/** "Restricted · Internet on · Any computer · 2 agents": what the header says under the zone's name. */
function zoneSummary(zone: HappyAgentZoneRow): string {
    return [
        zone.restricted ? "Restricted" : "Open",
        INTERNET_TEXT[zone.internet],
        COMPUTE_TEXT[zone.compute],
        agentsText(zone.agentCount),
    ].join(" · ");
}

/** A listed person, team or bot on the zone's page, with Remove for someone who may change it. */
function HappyAgentZoneEntry(props: {
    readonly entry: HappyAgentZoneMemberRow | ({ readonly kind: "bot" } & HappyAgentZoneBotRow);
    readonly manage: boolean;
    readonly removing?: HappyAgentZoneEntryRef;
    onRemove: () => void;
}) {
    const entry = props.entry;
    const detail = entry.kind === "bot" ? undefined : entry.detail;
    return (
        <Box className="happy-agent-zones__entry" data-happy-desktop-ui="zone-entry">
            {entry.kind === "team" ? (
                <HappyAgentTeamMark
                    color={entry.color}
                    {...(entry.imageUrl ? { imageUrl: entry.imageUrl } : {})}
                />
            ) : (
                <Avatar
                    initials={entry.name.slice(0, 1).toUpperCase()}
                    placeholderSeed={entry.id}
                    size="sm"
                    type={entry.kind === "bot" ? "agent" : "human"}
                    {...(entry.imageUrl ? { imageUrl: entry.imageUrl } : {})}
                />
            )}
            <span className="happy-agent-zones__text">
                <span className="happy-agent-zones__name">{entry.name}</span>
                {detail ? <span className="happy-agent-zones__meta">{detail}</span> : null}
            </span>
            {props.manage ? (
                <Button
                    disabled={props.removing !== undefined && !refSame(props.removing, entry)}
                    loading={refSame(props.removing, entry)}
                    onClick={props.onRemove}
                    size="small"
                    variant="ghost"
                >
                    Remove
                </Button>
            ) : null}
        </Box>
    );
}

/** One of a zone's settings on its page: what it is, and what that means for its agents. */
function HappyAgentZoneSetting(props: {
    readonly label: string;
    readonly value: string;
    readonly note: string;
}) {
    return (
        <Box className="happy-agent-zones__entry" data-happy-desktop-ui="zone-setting">
            <span className="happy-agent-zones__text">
                <span className="happy-agent-zones__name">{props.label}</span>
                <span className="happy-agent-zones__meta" data-wrap="">
                    {props.note}
                </span>
            </span>
            <span className="happy-agent-zones__value">{props.value}</span>
        </Box>
    );
}

/**
 * One zone's page in Settings › Zones, opened from its row, built for
 * reviewing who may reach it and what its agents reach. The header names the
 * zone and opens its details modal; the body lists, on a restricted zone,
 * the people, teams and bots it lets in, each added in its own modal and
 * removed in place, then its internet and computers. Further sections follow
 * as `children`. Someone without `zones.manage` reads the same page.
 */
export function HappyAgentZonePage(props: HappyAgentZonePageProps) {
    const zone = props.zone;
    const members = zone.members;
    return (
        <>
            <Box className="happy-agent-zones__header" data-happy-desktop-ui="zone-header">
                <HappyAgentZoneMark
                    color={zone.color}
                    restricted={zone.restricted}
                    size="large"
                    {...(zone.imageUrl ? { imageUrl: zone.imageUrl } : {})}
                />
                <span className="happy-agent-zones__text">
                    <span className="happy-agent-zones__title">
                        <span className="happy-agent-zones__name" data-size="large">
                            {zone.name}
                        </span>
                        <HappyAgentZoneTags zone={zone} />
                    </span>
                    <span className="happy-agent-zones__meta">{zoneSummary(zone)}</span>
                    {zone.description ? (
                        <span className="happy-agent-zones__description">{zone.description}</span>
                    ) : null}
                    {zone.owner ? <HappyAgentZoneOwner owner={zone.owner} /> : null}
                </span>
                <Button
                    icon={props.manage ? "edit" : undefined}
                    onClick={props.onDetailsOpen}
                    size="small"
                    variant="secondary"
                >
                    {props.manage ? "Edit details" : "Details"}
                </Button>
            </Box>
            {props.error ? (
                <Banner tone="danger" title="Not saved">
                    {props.error}
                </Banner>
            ) : null}
            <HappyAgentSettingsSection
                {...(members === "everyone"
                    ? {}
                    : {
                          description:
                              "Only the people listed here, and the people in the teams listed here, may put an agent in it.",
                      })}
                title="Who may join"
            >
                {members === "everyone" ? (
                    <Box className="happy-agent-zones__none">
                        {props.manage
                            ? "Everyone on the server may join. To list people and teams instead, restrict it in its details."
                            : "Everyone on the server may join."}
                    </Box>
                ) : members.length === 0 ? (
                    <Box className="happy-agent-zones__none">
                        Nobody is listed, so no one may join yet.
                    </Box>
                ) : (
                    members.map((member) => (
                        <HappyAgentZoneEntry
                            entry={member}
                            key={`${member.kind}:${member.id}`}
                            manage={props.manage}
                            onRemove={() =>
                                props.onMemberRemove({ kind: member.kind, id: member.id })
                            }
                            {...(props.removing === undefined ? {} : { removing: props.removing })}
                        />
                    ))
                )}
            </HappyAgentSettingsSection>
            {props.manage && members !== "everyone" ? (
                <Box className="happy-agent-zones__actions">
                    <Button
                        icon="plus"
                        onClick={props.onMembersAdd}
                        size="small"
                        variant="secondary"
                    >
                        Add people or teams
                    </Button>
                </Box>
            ) : null}
            {zone.restricted ? (
                <>
                    <HappyAgentSettingsSection
                        description="A bot's agents may join only when the bot is listed here, and the person they work for may join too."
                        title="Bots"
                    >
                        {(zone.bots ?? []).length === 0 ? (
                            <Box className="happy-agent-zones__none">
                                {"No bots, so no bot's agents may join."}
                            </Box>
                        ) : (
                            (zone.bots ?? []).map((bot) => (
                                <HappyAgentZoneEntry
                                    entry={{ kind: "bot", ...bot }}
                                    key={bot.id}
                                    manage={props.manage}
                                    onRemove={() => props.onBotRemove(bot.id)}
                                    {...(props.removing === undefined
                                        ? {}
                                        : { removing: props.removing })}
                                />
                            ))
                        )}
                    </HappyAgentSettingsSection>
                    {props.manage ? (
                        <Box className="happy-agent-zones__actions">
                            <Button
                                icon="plus"
                                onClick={props.onBotsAdd}
                                size="small"
                                variant="secondary"
                            >
                                Add bots
                            </Button>
                        </Box>
                    ) : null}
                </>
            ) : null}
            <HappyAgentSettingsSection
                description="These replace the server's defaults for the agents in this security zone."
                title="What its agents reach"
            >
                <HappyAgentZoneSetting
                    label="Internet"
                    note={INTERNET_NOTE[zone.internet]}
                    value={zone.internet === "on" ? "On" : "Off"}
                />
                <HappyAgentZoneSetting
                    label="Computers"
                    note={COMPUTE_NOTE[zone.compute]}
                    value={COMPUTE_LABEL[zone.compute]}
                />
            </HappyAgentSettingsSection>
            {props.children}
        </>
    );
}

/** A zone's settings, as its details modal holds them. */
export interface HappyAgentZoneDraftView {
    readonly name: string;
    readonly description: string;
    readonly color: HappyAgentZoneColorName;
    /** Only the listed people, teams and bots may join, or every member. */
    readonly restricted: boolean;
    readonly internet: HappyAgentZoneInternetView;
    readonly compute: HappyAgentZoneComputeView;
    readonly owner: string | null;
}

export interface HappyAgentZoneDetailsDialogProps {
    /** The zone the modal describes; absent while a new one is made. */
    readonly zone?: {
        readonly imageUrl?: string;
        /** Why the cluster will refuse to delete it, as far as the list can tell. */
        readonly deleteBlocked?: string;
        /** Whether it lists anyone, which opening it forgets. */
        readonly listsAnyone?: boolean;
    };
    /** Whether the reader may change the zone; without it every setting is read-only. */
    readonly manage: boolean;
    readonly draft: HappyAgentZoneDraftView;
    /** Whether a setting changed since the modal opened. */
    readonly edited: boolean;
    /** The server's people, for its owner. */
    readonly people: readonly HappyAgentZonePersonRow[];
    readonly saving: boolean;
    readonly imageSaving: boolean;
    /** Why the last save or picture change did not go through. */
    readonly error?: string;
    onNameChange: (value: string) => void;
    onDescriptionChange: (value: string) => void;
    onColorChange: (color: HappyAgentZoneColorName) => void;
    onOwnerChange: (userId: string | null) => void;
    onRestrictedChange: (restricted: boolean) => void;
    onInternetChange: (internet: HappyAgentZoneInternetView) => void;
    onComputeChange: (compute: HappyAgentZoneComputeView) => void;
    onImagePick: (file: File) => void;
    onImageRemove: () => void;
    onSave: () => void;
    /** Asks to delete it; only for an existing zone. */
    onDelete: () => void;
    onClose: () => void;
}

const IMAGE_ACCEPT = "image/png,image/jpeg,image/webp,image/gif";
const NO_OWNER = "";

/** One radio choice with its explanation, in the zone form's own option style. */
function HappyAgentZoneOption(props: {
    readonly checked: boolean;
    readonly disabled: boolean;
    readonly label: string;
    readonly description: string;
    onSelect: () => void;
}) {
    return (
        <button
            aria-checked={props.checked}
            className="happy-agent-zones__option"
            disabled={props.disabled}
            onClick={props.onSelect}
            role="radio"
            type="button"
        >
            <span aria-hidden="true" className="happy-agent-zones__radio" />
            <span className="happy-agent-zones__option-text">
                <span className="happy-agent-zones__option-label">{props.label}</span>
                <span className="happy-agent-zones__option-description">{props.description}</span>
            </span>
        </button>
    );
}

/** A labelled part of the details modal. */
function HappyAgentZoneField(props: {
    readonly label: string;
    readonly hint?: string;
    readonly children: ReactNode;
}) {
    return (
        <Box className="happy-agent-zones__field">
            <span className="happy-agent-zones__field-label">{props.label}</span>
            {props.children}
            {props.hint ? <span className="happy-agent-zones__note">{props.hint}</span> : null}
        </Box>
    );
}

const COMPUTE_CHOICES: readonly HappyAgentZoneComputeView[] = ["any", "listed", "none"];

/**
 * Every setting of one zone, or of a new zone, in one modal opened from its
 * page's header: picture, name, description, colour, owner, who may join,
 * the internet and computers its agents reach, and Delete. Someone without
 * `zones.manage` reads the same settings.
 */
export function HappyAgentZoneDetailsDialog(props: HappyAgentZoneDetailsDialogProps) {
    const imageInput = useRef<HTMLInputElement>(null);
    const draft = props.draft;
    const readOnly = !props.manage;
    const disabled = props.saving;
    const owner = props.people.find((person) => person.id === draft.owner);
    const busy = props.saving || props.imageSaving;
    const tooLong = draft.description.length > HAPPY_AGENT_ZONE_DESCRIPTION_LIMIT;
    const close = (): void => {
        if (!busy) props.onClose();
    };
    return (
        <ModalOverlay onDismiss={close}>
            <Modal
                footer={
                    readOnly ? (
                        <Button onClick={close}>Done</Button>
                    ) : (
                        <>
                            <Button disabled={busy} onClick={close} variant="ghost">
                                Cancel
                            </Button>
                            <Button
                                disabled={
                                    props.imageSaving ||
                                    tooLong ||
                                    draft.name.trim() === "" ||
                                    (props.zone !== undefined && !props.edited)
                                }
                                loading={props.saving}
                                onClick={props.onSave}
                            >
                                {props.zone ? "Save" : "Create security zone"}
                            </Button>
                        </>
                    )
                }
                onClose={busy ? undefined : close}
                size="large"
                title={props.zone ? (readOnly ? draft.name : "Edit details") : "New security zone"}
            >
                <Box className="happy-agent-zones__form" data-happy-desktop-ui="zone-details">
                    {props.error ? (
                        <Banner tone="danger" title="Not saved">
                            {props.error}
                        </Banner>
                    ) : null}
                    <HappyAgentZoneField
                        label="Picture"
                        {...(readOnly
                            ? {}
                            : {
                                  hint: props.zone
                                      ? "PNG, JPEG, WebP or GIF, up to 8 MB. Without one it shows its colour."
                                      : "Add a picture once the security zone is created. Until then it shows its colour.",
                              })}
                    >
                        <Box className="happy-agent-zones__picture">
                            <HappyAgentZoneMark
                                color={draft.color}
                                restricted={draft.restricted}
                                size="large"
                                {...(props.zone?.imageUrl ? { imageUrl: props.zone.imageUrl } : {})}
                            />
                            {readOnly || !props.zone ? null : (
                                <>
                                    <Button
                                        disabled={disabled}
                                        loading={props.imageSaving}
                                        onClick={(event) => {
                                            event.currentTarget.focus();
                                            imageInput.current?.click();
                                        }}
                                        size="small"
                                        variant="secondary"
                                    >
                                        {props.zone.imageUrl ? "Replace" : "Upload"}
                                    </Button>
                                    {props.zone.imageUrl ? (
                                        <Button
                                            disabled={disabled || props.imageSaving}
                                            onClick={props.onImageRemove}
                                            size="small"
                                            variant="ghost"
                                        >
                                            Remove
                                        </Button>
                                    ) : null}
                                    <input
                                        accept={IMAGE_ACCEPT}
                                        hidden
                                        onChange={(event) => {
                                            const file = event.currentTarget.files?.[0];
                                            // Picking the same file again is a new choice.
                                            event.currentTarget.value = "";
                                            if (file) props.onImagePick(file);
                                        }}
                                        ref={imageInput}
                                        type="file"
                                    />
                                </>
                            )}
                        </Box>
                    </HappyAgentZoneField>
                    {readOnly ? (
                        <>
                            <HappyAgentZoneField
                                hint="The permission reviewer reads it when an agent asks to join."
                                label="Description"
                            >
                                <span className="happy-agent-zones__value" data-wrap="">
                                    {draft.description || "No description"}
                                </span>
                            </HappyAgentZoneField>
                            <HappyAgentZoneField label="Colour">
                                <span className="happy-agent-zones__color" data-color={draft.color}>
                                    <span className="happy-agent-zones__swatch-dot" />
                                    {HAPPY_AGENT_ZONE_COLOR_LABEL[draft.color]}
                                </span>
                            </HappyAgentZoneField>
                        </>
                    ) : (
                        <>
                            <TextField
                                disabled={disabled}
                                fullWidth
                                label="Name"
                                onSubmit={props.onSave}
                                onValueChange={props.onNameChange}
                                placeholder="Payments"
                                value={draft.name}
                            />
                            <TextField
                                disabled={disabled}
                                fullWidth
                                {...(tooLong
                                    ? {
                                          error: `${String(draft.description.length)} of ${String(HAPPY_AGENT_ZONE_DESCRIPTION_LIMIT)} characters. Shorten it to save.`,
                                      }
                                    : {
                                          hint: "The permission reviewer reads it when an agent asks to join, so say what the security zone is for and what must not leave it. Up to 2000 characters.",
                                      })}
                                label="Description"
                                multiline
                                onValueChange={props.onDescriptionChange}
                                placeholder="What agents in this security zone work on, and what stays in it"
                                rows={4}
                                value={draft.description}
                            />
                            <HappyAgentZoneField label="Colour">
                                <Box
                                    aria-label="Colour"
                                    className="happy-agent-zones__swatches"
                                    role="radiogroup"
                                >
                                    {HAPPY_AGENT_ZONE_PALETTE.map((color) => (
                                        <button
                                            aria-checked={draft.color === color}
                                            aria-label={HAPPY_AGENT_ZONE_COLOR_LABEL[color]}
                                            className="happy-agent-zones__swatch"
                                            data-color={color}
                                            disabled={disabled}
                                            key={color}
                                            onClick={() => props.onColorChange(color)}
                                            role="radio"
                                            title={HAPPY_AGENT_ZONE_COLOR_LABEL[color]}
                                            type="button"
                                        >
                                            <span className="happy-agent-zones__swatch-dot" />
                                        </button>
                                    ))}
                                </Box>
                            </HappyAgentZoneField>
                        </>
                    )}
                    <HappyAgentZoneField
                        label="Owner"
                        hint="Shown as the security zone's author. It grants nothing."
                    >
                        {readOnly ? (
                            owner ? (
                                <HappyAgentZoneOwner nameOnly owner={owner} />
                            ) : (
                                <span className="happy-agent-zones__value">No owner</span>
                            )
                        ) : (
                            <Select
                                aria-label="Owner"
                                disabled={disabled}
                                onValueChange={(id) =>
                                    props.onOwnerChange(id === NO_OWNER ? null : id)
                                }
                                options={[
                                    { value: NO_OWNER, label: "No owner" },
                                    ...props.people.map((person) => ({
                                        value: person.id,
                                        label: person.name,
                                    })),
                                ]}
                                value={draft.owner ?? NO_OWNER}
                                width={280}
                            />
                        )}
                    </HappyAgentZoneField>
                    <HappyAgentZoneField label="Who may join">
                        {readOnly ? (
                            <span className="happy-agent-zones__value">
                                {draft.restricted ? "Restricted" : "Everyone on the server"}
                            </span>
                        ) : (
                            <Box
                                aria-label="Who may join"
                                className="happy-agent-zones__options"
                                role="radiogroup"
                            >
                                <HappyAgentZoneOption
                                    checked={!draft.restricted}
                                    description={
                                        draft.restricted && props.zone?.listsAnyone
                                            ? "Everyone on the server. Its lists of people, teams and bots are cleared."
                                            : "Everyone on the server."
                                    }
                                    disabled={disabled}
                                    label="Open"
                                    onSelect={() => props.onRestrictedChange(false)}
                                />
                                <HappyAgentZoneOption
                                    checked={draft.restricted}
                                    description="Only the people and teams listed on its page, and on bots' agents only the bots listed there."
                                    disabled={disabled}
                                    label="Restricted"
                                    onSelect={() => props.onRestrictedChange(true)}
                                />
                            </Box>
                        )}
                    </HappyAgentZoneField>
                    <Box className="happy-agent-zones__toggle">
                        <span className="happy-agent-zones__text">
                            <span className="happy-agent-zones__field-label">Internet</span>
                            <span className="happy-agent-zones__note">
                                {INTERNET_NOTE[draft.internet]}
                            </span>
                        </span>
                        {readOnly ? (
                            <span className="happy-agent-zones__value">
                                {draft.internet === "on" ? "On" : "Off"}
                            </span>
                        ) : (
                            <Switch
                                aria-label="Internet"
                                checked={draft.internet === "on"}
                                disabled={disabled}
                                onChange={(on) => props.onInternetChange(on ? "on" : "off")}
                            />
                        )}
                    </Box>
                    <HappyAgentZoneField label="Computers">
                        {readOnly ? (
                            <span className="happy-agent-zones__value" data-wrap="">
                                {`${COMPUTE_LABEL[draft.compute]}. ${COMPUTE_NOTE[draft.compute]}`}
                            </span>
                        ) : (
                            <Box
                                aria-label="Computers"
                                className="happy-agent-zones__options"
                                role="radiogroup"
                            >
                                {COMPUTE_CHOICES.map((compute) => (
                                    <HappyAgentZoneOption
                                        checked={draft.compute === compute}
                                        description={COMPUTE_NOTE[compute]}
                                        disabled={disabled}
                                        key={compute}
                                        label={COMPUTE_LABEL[compute]}
                                        onSelect={() => props.onComputeChange(compute)}
                                    />
                                ))}
                            </Box>
                        )}
                    </HappyAgentZoneField>
                    {readOnly || !props.zone ? null : (
                        <Box className="happy-agent-zones__danger">
                            <span className="happy-agent-zones__text">
                                <span className="happy-agent-zones__field-label">
                                    Delete this security zone
                                </span>
                                <span className="happy-agent-zones__note">
                                    {props.zone.deleteBlocked ??
                                        "Only a security zone no agent has joined can be deleted."}
                                </span>
                            </span>
                            <Button
                                disabled={busy || props.zone.deleteBlocked !== undefined}
                                onClick={props.onDelete}
                                size="small"
                                variant="danger"
                            >
                                Delete…
                            </Button>
                        </Box>
                    )}
                </Box>
            </Modal>
        </ModalOverlay>
    );
}

/** Something a zone may list: a person, a team, a bot or a plugin installation. */
export interface HappyAgentZoneCandidateRow extends HappyAgentZoneEntryRef {
    readonly name: string;
    readonly imageUrl?: string;
    /** A team's colour, drawn where it has no picture. */
    readonly color?: HappyAgentZoneColorName;
    /** What they are, such as "Owner · Design" or "7 people". */
    readonly detail?: string;
}

export interface HappyAgentZonePickDialogProps {
    readonly kind: "members" | "bots" | "plugins";
    /** What may be added: everything not listed yet. */
    readonly candidates: readonly HappyAgentZoneCandidateRow[];
    readonly query: string;
    /** What was picked so far. */
    readonly selected: readonly HappyAgentZoneEntryRef[];
    readonly saving: boolean;
    /** Why the last add did not go through. */
    readonly error?: string;
    onQueryChange: (value: string) => void;
    onToggle: (entry: HappyAgentZoneEntryRef) => void;
    onAdd: () => void;
    onClose: () => void;
}

/** What each add modal is called, searches and says once everything is listed. */
const PICK_TEXT = {
    members: {
        title: "Add people or teams",
        search: "Search people and teams",
        none: "Everyone and every team is listed already.",
        help: "Listing a team lets in everyone in it, as its people change.",
    },
    bots: { title: "Add bots", search: "Search bots", none: "Every bot is listed already." },
    plugins: {
        title: "Add plugins",
        search: "Search plugins",
        none: "Every plugin installation is listed already.",
        help: "A plugin added here gives this security zone's agents no tools until you turn them on.",
    },
} as const;

/**
 * Adds several people and teams, on a restricted zone several bots, or
 * several plugin installations to a zone at once: a searchable list of those
 * it doesn't list yet, each picked with a checkbox, and Add for all of them.
 */
export function HappyAgentZonePickDialog(props: HappyAgentZonePickDialogProps) {
    const query = props.query.trim().toLowerCase();
    const shown = props.candidates.filter(
        (candidate) =>
            query === "" ||
            candidate.name.toLowerCase().includes(query) ||
            candidate.detail?.toLowerCase().includes(query) === true,
    );
    const text = PICK_TEXT[props.kind];
    const close = (): void => {
        if (!props.saving) props.onClose();
    };
    const count = props.selected.length;
    return (
        <ModalOverlay onDismiss={close}>
            <Modal
                footer={
                    <>
                        <Button disabled={props.saving} onClick={close} variant="ghost">
                            Cancel
                        </Button>
                        <Button disabled={count === 0} loading={props.saving} onClick={props.onAdd}>
                            {count === 0 ? "Add" : `Add ${String(count)}`}
                        </Button>
                    </>
                }
                onClose={props.saving ? undefined : close}
                size="medium"
                subheader={
                    <Box className="happy-agent-zones__search">
                        <SearchField
                            onChange={props.onQueryChange}
                            placeholder={text.search}
                            shortcutHint={false}
                            value={props.query}
                        />
                    </Box>
                }
                title={text.title}
            >
                <Box className="happy-agent-zones__form" data-happy-desktop-ui="zone-pick">
                    {"help" in text ? (
                        <span className="happy-agent-zones__note">{text.help}</span>
                    ) : null}
                    {props.error ? (
                        <Banner tone="danger" title="Not added">
                            {props.error}
                        </Banner>
                    ) : null}
                    {shown.length === 0 ? (
                        <Box className="happy-agent-zones__none">
                            {props.candidates.length === 0
                                ? text.none
                                : `Nothing matches “${props.query.trim()}”.`}
                        </Box>
                    ) : (
                        <Box className="happy-agent-zones__picks">
                            {shown.map((candidate) => {
                                const picked = props.selected.some((entry) =>
                                    refSame(entry, candidate),
                                );
                                const toggle = (): void =>
                                    props.onToggle({ kind: candidate.kind, id: candidate.id });
                                return (
                                    <Box
                                        className="happy-agent-zones__pick"
                                        data-happy-desktop-ui="zone-pick-row"
                                        data-picked={picked ? "" : undefined}
                                        key={`${candidate.kind}:${candidate.id}`}
                                    >
                                        <Checkbox
                                            aria-label={candidate.name}
                                            checked={picked}
                                            disabled={props.saving}
                                            onChange={toggle}
                                        />
                                        {/* The whole row picks; the checkbox keeps the keyboard. */}
                                        <button
                                            className="happy-agent-zones__pick-label"
                                            disabled={props.saving}
                                            onClick={toggle}
                                            tabIndex={-1}
                                            type="button"
                                        >
                                            {candidate.kind === "team" ? (
                                                <HappyAgentTeamMark
                                                    color={candidate.color ?? "gray"}
                                                    {...(candidate.imageUrl
                                                        ? { imageUrl: candidate.imageUrl }
                                                        : {})}
                                                />
                                            ) : (
                                                <Avatar
                                                    initials={candidate.name
                                                        .slice(0, 1)
                                                        .toUpperCase()}
                                                    placeholderSeed={candidate.id}
                                                    size="sm"
                                                    type={
                                                        candidate.kind === "user"
                                                            ? "human"
                                                            : "agent"
                                                    }
                                                    {...(candidate.imageUrl
                                                        ? { imageUrl: candidate.imageUrl }
                                                        : {})}
                                                />
                                            )}
                                            <span className="happy-agent-zones__text">
                                                <span className="happy-agent-zones__name">
                                                    {candidate.name}
                                                </span>
                                                {candidate.detail ? (
                                                    <span className="happy-agent-zones__meta">
                                                        {candidate.detail}
                                                    </span>
                                                ) : null}
                                            </span>
                                        </button>
                                    </Box>
                                );
                            })}
                        </Box>
                    )}
                </Box>
            </Modal>
        </ModalOverlay>
    );
}

export interface HappyAgentZoneDeleteDialogProps {
    readonly name: string;
    /**
     * Why the cluster will refuse, as far as this list can tell: agents in
     * it. The delete button is held back.
     */
    readonly blocked?: string;
    readonly deleting: boolean;
    /** The cluster's own words when it refused. */
    readonly error?: string;
    onDelete: () => void;
    onClose: () => void;
}

/** Confirms deleting a zone, which only a zone no agent has joined may be. */
export function HappyAgentZoneDeleteDialog(props: HappyAgentZoneDeleteDialogProps) {
    const close = props.deleting ? undefined : props.onClose;
    return (
        <ModalOverlay onDismiss={close}>
            <Modal
                footer={
                    <>
                        <Button disabled={props.deleting} onClick={props.onClose} variant="ghost">
                            Cancel
                        </Button>
                        <Button
                            disabled={props.blocked !== undefined}
                            loading={props.deleting}
                            onClick={props.onDelete}
                            variant="danger"
                        >
                            Delete security zone
                        </Button>
                    </>
                }
                icon="trash"
                onClose={close}
                size="small"
                title={`Delete ${props.name}?`}
                tone="danger"
            >
                <Box className="happy-agent-zones__form" data-happy-desktop-ui="zone-delete">
                    {props.error ? (
                        <Banner tone="danger" title="Not deleted">
                            {props.error}
                        </Banner>
                    ) : props.blocked ? (
                        <Banner tone="warning" title="This security zone can't be deleted">
                            {props.blocked}
                        </Banner>
                    ) : null}
                    {props.blocked === undefined && props.error === undefined ? (
                        <p className="happy-agent-zones__note">
                            No agent has joined it, so nothing loses its security zone. Its plugin
                            listings go with it, and computers stop listing it.
                        </p>
                    ) : null}
                </Box>
            </Modal>
        </ModalOverlay>
    );
}
