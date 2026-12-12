import { useRef, type ReactNode } from "react";
import { Avatar } from "../../Avatar";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { Checkbox } from "../../Checkbox";
import { Icon } from "../../Icon";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { Spinner } from "../../Spinner";
import { Switch } from "../../Switch";
import { TextField } from "../../TextField";
import { SearchField } from "../../TitleBar";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

/*
 * Settings › Teams shares its parts with Settings › Members: the same rows,
 * headers, entries, forms and notes (happy-agent-teams-settings.css).
 */

/** The fixed palette a team's colour is picked from. */
export type HappyAgentTeamColorName =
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
export const HAPPY_AGENT_TEAM_PALETTE: readonly HappyAgentTeamColorName[] = [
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

export const HAPPY_AGENT_TEAM_COLOR_LABEL: Readonly<Record<HappyAgentTeamColorName, string>> = {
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

/** A team's picture, or a tile in its colour under a group of people where it has none. */
export function HappyAgentTeamMark(props: {
    readonly color: HappyAgentTeamColorName;
    readonly imageUrl?: string;
    readonly size?: "medium" | "large";
}) {
    return (
        <span
            aria-hidden="true"
            className="happy-agent-teams__mark"
            data-color={props.color}
            data-happy-desktop-ui="team-mark"
            data-size={props.size ?? "medium"}
        >
            {props.imageUrl ? (
                <img
                    alt=""
                    className="happy-agent-teams__mark-image"
                    draggable={false}
                    src={props.imageUrl}
                />
            ) : (
                <Icon name="users" size={props.size === "large" ? 24 : 18} />
            )}
        </span>
    );
}

/**
 * `owners` and `members` follow the server's people, `shared_bots` its shared
 * bots and `external_users` the people mirrored in from elsewhere; none is
 * ever deleted. The last two hold no permissions: policies say what their
 * bots and people may do. Every other team is the server's own.
 */
export type HappyAgentTeamKindView =
    | "owners"
    | "members"
    | "shared_bots"
    | "external_users"
    | "custom";

/** Whether policies, not permissions, say what the team's bots or people may do. */
function policyOnly(kind: HappyAgentTeamKindView): boolean {
    return kind === "shared_bots" || kind === "external_users";
}

/** The longest description a team takes. */
export const HAPPY_AGENT_TEAM_DESCRIPTION_LIMIT = 500;

/** One team, as the list shows it. */
export interface HappyAgentTeamRow {
    readonly id: string;
    readonly kind: HappyAgentTeamKindView;
    readonly name: string;
    readonly description: string;
    readonly color: HappyAgentTeamColorName;
    readonly imageUrl?: string;
    /** Everyone in it, through the teams inside it too. */
    readonly memberCount: number;
    /** How many permissions being in it gives on its own; `all` for owners, 0 where policies decide. */
    readonly permissionCount: number | "all";
    /** The names of the teams directly inside it. */
    readonly holds: readonly string[];
    /** The names of the teams it is directly inside. */
    readonly insideOf: readonly string[];
}

function peopleText(count: number): string {
    return `${String(count)} ${count === 1 ? "person" : "people"}`;
}

function permissionsText(count: HappyAgentTeamRow["permissionCount"]): string {
    if (count === "all") return "Every permission";
    if (count === 0) return "No permissions";
    return `${String(count)} ${count === 1 ? "permission" : "permissions"}`;
}

function countOf(team: HappyAgentTeamRow): string {
    const count = team.memberCount;
    switch (team.kind) {
        case "members":
            return "Everyone on the server";
        case "shared_bots":
            return `${String(count)} ${count === 1 ? "bot" : "bots"}`;
        case "external_users":
            return `${String(count)} ${count === 1 ? "external user" : "external users"}`;
        default:
            return peopleText(count);
    }
}

function teamMeta(team: HappyAgentTeamRow): string {
    return [
        countOf(team),
        policyOnly(team.kind) ? "Set by policies" : permissionsText(team.permissionCount),
        ...(team.holds.length > 0 ? [`Holds ${team.holds.join(", ")}`] : []),
        ...(team.insideOf.length > 0 ? [`Inside ${team.insideOf.join(", ")}`] : []),
    ].join(" · ");
}

/** The word beside a team's name that says it follows the server's people. */
function HappyAgentTeamTag(props: { readonly kind: HappyAgentTeamKindView }) {
    if (props.kind === "custom") return null;
    return <span className="happy-agent-teams__tag">Built in</span>;
}

function HappyAgentTeamItem(props: {
    readonly team: HappyAgentTeamRow;
    onOpen: (teamId: string) => void;
}) {
    const team = props.team;
    return (
        <button
            className="happy-agent-teams__row"
            data-happy-desktop-ui="team"
            onClick={() => props.onOpen(team.id)}
            type="button"
        >
            <HappyAgentTeamMark
                color={team.color}
                {...(team.imageUrl ? { imageUrl: team.imageUrl } : {})}
            />
            <span className="happy-agent-teams__text">
                <span className="happy-agent-teams__title">
                    <span className="happy-agent-teams__name">{team.name}</span>
                    <HappyAgentTeamTag kind={team.kind} />
                </span>
                {team.description ? (
                    <span className="happy-agent-teams__description">{team.description}</span>
                ) : null}
                <span className="happy-agent-teams__meta" data-wrap="">
                    {teamMeta(team)}
                </span>
            </span>
            <span aria-hidden="true" className="happy-agent-teams__row-actions">
                <Icon name="chevron-right" size={16} />
            </span>
        </button>
    );
}

export interface HappyAgentTeamsSettingsProps {
    readonly loading: boolean;
    readonly error?: string;
    /** Whether the reader may make teams and change them. */
    readonly manage: boolean;
    /** Owners, Members, then the server's own teams by name. */
    readonly teams: readonly HappyAgentTeamRow[];
    onTeamCreate: () => void;
    onTeamOpen: (teamId: string) => void;
}

/**
 * Settings › Teams on a Happy Cloud server: the groups its people are in,
 * each with what it holds and who is in it. Someone without `teams.manage`
 * reads the same list with nothing to change.
 */
export function HappyAgentTeamsSettings(props: HappyAgentTeamsSettingsProps) {
    if (props.error)
        return (
            <Banner tone="danger" title="Teams unavailable">
                {props.error}
            </Banner>
        );
    if (props.loading)
        return (
            <Box className="happy-agent-settings__pending">
                <Spinner size={16} />
                <span>Reading the teams…</span>
            </Box>
        );
    return (
        <>
            {props.manage ? null : (
                <Banner tone="info">
                    Only people whose teams may manage teams can change them.
                </Banner>
            )}
            <HappyAgentSettingsSection
                description="A person holds every permission of each team they are in. Owners hold everything, and everyone is in Members. A team can hold other teams, whose people are then in it too. Shared Bots and External Users follow the server's shared bots and mirrored people; policies say what they may do."
                title="Teams"
            >
                <Box className="happy-agent-teams__list" data-happy-desktop-ui="teams">
                    {props.teams.map((team) => (
                        <HappyAgentTeamItem key={team.id} onOpen={props.onTeamOpen} team={team} />
                    ))}
                </Box>
            </HappyAgentSettingsSection>
            {props.manage ? (
                <Box className="happy-agent-teams__actions">
                    <Button
                        icon="plus"
                        onClick={props.onTeamCreate}
                        size="small"
                        variant="secondary"
                    >
                        Add team
                    </Button>
                </Box>
            ) : null}
        </>
    );
}

/** One permission on a team's page. */
export interface HappyAgentTeamPermissionRow {
    readonly id: string;
    readonly description: string;
    /** Whether the team gives it; while a change is on its way, as asked. */
    readonly held: boolean;
    /** Why the reader can't switch it, such as a permission only owners hold. */
    readonly locked?: string;
}

/** Someone in a team, with how they come to be in it. */
export interface HappyAgentTeamPersonRow {
    readonly id: string;
    readonly name: string;
    readonly imageUrl?: string;
    /** "Directly", "Through Contractors", or both. */
    readonly detail: string;
    /** Whether they are in the team themselves, so Remove takes them out. */
    readonly direct: boolean;
    /** A shared bot or an external user, whose name opens no profile. */
    readonly profileless?: boolean;
}

/** A team directly inside another. */
export interface HappyAgentTeamNestedRow {
    readonly id: string;
    readonly name: string;
    readonly color: HappyAgentTeamColorName;
    readonly imageUrl?: string;
    readonly detail: string;
}

export interface HappyAgentTeamPageProps {
    readonly team: HappyAgentTeamRow;
    /** Whether the reader may change it at all; without it every part is read-only. */
    readonly manage: boolean;
    /**
     * Why the reader may not change who is in it: it gives permissions they
     * don't hold. Absent when they may.
     */
    readonly peopleLocked?: string;
    readonly permissions: readonly HappyAgentTeamPermissionRow[];
    /** Whether a permission change is on its way, which holds the switches. */
    readonly permissionsSaving: boolean;
    /** Everyone in the team; absent while it is being read. */
    readonly people?: readonly HappyAgentTeamPersonRow[];
    readonly nested: readonly HappyAgentTeamNestedRow[];
    /** The person or team whose removal is on its way. */
    readonly removing?: { readonly kind: "person" | "team"; readonly id: string };
    readonly error?: string;
    onDetailsOpen: () => void;
    onPermissionChange: (permissionId: string, held: boolean) => void;
    onPeopleAdd: () => void;
    onPersonRemove: (accountId: string) => void;
    onTeamsAdd: () => void;
    onTeamRemove: (teamId: string) => void;
    /** Opens someone's profile; absent where there are no profiles. */
    onProfileOpen?: (personId: string) => void;
}

const PERMISSIONS_NOTE: Readonly<Record<HappyAgentTeamKindView, string>> = {
    owners: "Owners hold every permission, always, those added later too.",
    members: "Everyone on the server holds these.",
    shared_bots: "What shared bots may do is set by policies.",
    external_users: "What external users may do is set by policies.",
    custom: "Everyone in this team holds these, the people in the teams inside it too.",
};

const PEOPLE_TITLE: Readonly<Record<HappyAgentTeamKindView, string>> = {
    owners: "People",
    members: "People",
    shared_bots: "Bots",
    external_users: "External users",
    custom: "People",
};

const PEOPLE_NOTE: Readonly<Record<HappyAgentTeamKindView, string>> = {
    owners: "Everyone whose owner flag is set. An owner gives the flag on Members.",
    members: "Everyone on the server. Nobody adds or takes anyone out.",
    shared_bots: "Every shared bot on the server. Sharing a bot puts it here.",
    external_users:
        "Everyone a plugin mirrors in from elsewhere, such as Slack or another Happy server, while enabled.",
    custom: "The people in this team, directly or through a team inside it.",
};

/** A row's Remove, held while another removal is on its way. */
function HappyAgentTeamRemove(props: {
    readonly busy: boolean;
    readonly loading: boolean;
    readonly label: string;
    onRemove: () => void;
}) {
    return (
        <Button
            aria-label={props.label}
            disabled={props.busy && !props.loading}
            loading={props.loading}
            onClick={props.onRemove}
            size="small"
            variant="ghost"
        >
            Remove
        </Button>
    );
}

/**
 * One team's page in Settings › Teams: its header with Edit details, then
 * what it gives, who is in it and the teams inside it. Each change is made
 * in place and saved at once. Owners and Members follow the server's people,
 * so only Members' permissions change there; Shared Bots and External Users
 * change nothing here at all. Someone without `teams.manage`
 * reads the same page.
 */
export function HappyAgentTeamPage(props: HappyAgentTeamPageProps) {
    const team = props.team;
    const custom = team.kind === "custom";
    const busy = props.removing !== undefined;
    const peopleChange = props.manage && custom && props.peopleLocked === undefined;
    return (
        <>
            <Box className="happy-agent-teams__header" data-happy-desktop-ui="team-header">
                <HappyAgentTeamMark
                    color={team.color}
                    size="large"
                    {...(team.imageUrl ? { imageUrl: team.imageUrl } : {})}
                />
                <span className="happy-agent-teams__text">
                    <span className="happy-agent-teams__title">
                        <span className="happy-agent-teams__name" data-size="large">
                            {team.name}
                        </span>
                        <HappyAgentTeamTag kind={team.kind} />
                    </span>
                    <span className="happy-agent-teams__meta" data-wrap="">
                        {teamMeta(team)}
                    </span>
                    {team.description ? (
                        <span className="happy-agent-teams__description">{team.description}</span>
                    ) : null}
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
                description={PERMISSIONS_NOTE[team.kind]}
                title="Permissions"
            >
                {policyOnly(team.kind) ? (
                    <Box className="happy-agent-teams__none">This team holds no permissions.</Box>
                ) : null}
                {(policyOnly(team.kind) ? [] : props.permissions).map((permission) => (
                    <Box
                        className="happy-agent-teams__entry"
                        data-happy-desktop-ui="team-permission"
                        key={permission.id}
                    >
                        <span className="happy-agent-teams__text">
                            <span className="happy-agent-teams__tool-name">{permission.id}</span>
                            <span className="happy-agent-teams__meta" data-wrap="">
                                {permission.locked
                                    ? `${permission.description} ${permission.locked}`
                                    : permission.description}
                            </span>
                        </span>
                        {props.manage && team.kind !== "owners" ? (
                            <Switch
                                aria-label={permission.id}
                                checked={permission.held}
                                disabled={
                                    props.permissionsSaving || permission.locked !== undefined
                                }
                                onChange={(held) => props.onPermissionChange(permission.id, held)}
                                size="small"
                            />
                        ) : (
                            <span
                                className="happy-agent-teams__count"
                                data-none={permission.held ? undefined : ""}
                            >
                                {permission.held ? "Held" : "Not held"}
                            </span>
                        )}
                    </Box>
                ))}
            </HappyAgentSettingsSection>
            <HappyAgentSettingsSection
                description={PEOPLE_NOTE[team.kind]}
                title={PEOPLE_TITLE[team.kind]}
            >
                {props.manage && custom && props.peopleLocked ? (
                    <Box className="happy-agent-teams__none">{props.peopleLocked}</Box>
                ) : null}
                {props.people === undefined ? (
                    <Box className="happy-agent-settings__pending">
                        <Spinner size={16} />
                        <span>Reading who is in it…</span>
                    </Box>
                ) : props.people.length === 0 ? (
                    <Box className="happy-agent-teams__none">Nobody is in this team yet.</Box>
                ) : (
                    props.people.map((person) => (
                        <Box
                            className="happy-agent-teams__entry"
                            data-happy-desktop-ui="team-person"
                            key={person.id}
                        >
                            <Avatar
                                initials={person.name.slice(0, 1).toUpperCase()}
                                placeholderSeed={person.id}
                                size="sm"
                                {...(person.imageUrl ? { imageUrl: person.imageUrl } : {})}
                            />
                            <span className="happy-agent-teams__text">
                                {props.onProfileOpen && !person.profileless ? (
                                    <button
                                        className="happy-agent-teams__name happy-agent-members__profile"
                                        onClick={() => props.onProfileOpen?.(person.id)}
                                        type="button"
                                    >
                                        {person.name}
                                    </button>
                                ) : (
                                    <span className="happy-agent-teams__name">{person.name}</span>
                                )}
                                <span className="happy-agent-teams__meta">{person.detail}</span>
                            </span>
                            {peopleChange && person.direct ? (
                                <HappyAgentTeamRemove
                                    busy={busy}
                                    label={`Take ${person.name} out of ${team.name}`}
                                    loading={
                                        props.removing?.kind === "person" &&
                                        props.removing.id === person.id
                                    }
                                    onRemove={() => props.onPersonRemove(person.id)}
                                />
                            ) : null}
                        </Box>
                    ))
                )}
            </HappyAgentSettingsSection>
            {peopleChange ? (
                <Box className="happy-agent-teams__actions">
                    <Button
                        icon="plus"
                        onClick={props.onPeopleAdd}
                        size="small"
                        variant="secondary"
                    >
                        Add people
                    </Button>
                </Box>
            ) : null}
            {custom ? (
                <>
                    <HappyAgentSettingsSection
                        description="Everyone in these teams is in this team too, as their people change."
                        title="Teams inside"
                    >
                        {props.nested.length === 0 ? (
                            <Box className="happy-agent-teams__none">No teams inside it.</Box>
                        ) : (
                            props.nested.map((nested) => (
                                <Box
                                    className="happy-agent-teams__entry"
                                    data-happy-desktop-ui="team-nested"
                                    key={nested.id}
                                >
                                    <HappyAgentTeamMark
                                        color={nested.color}
                                        {...(nested.imageUrl ? { imageUrl: nested.imageUrl } : {})}
                                    />
                                    <span className="happy-agent-teams__text">
                                        <span className="happy-agent-teams__name">
                                            {nested.name}
                                        </span>
                                        <span className="happy-agent-teams__meta">
                                            {nested.detail}
                                        </span>
                                    </span>
                                    {peopleChange ? (
                                        <HappyAgentTeamRemove
                                            busy={busy}
                                            label={`Take ${nested.name} out of ${team.name}`}
                                            loading={
                                                props.removing?.kind === "team" &&
                                                props.removing.id === nested.id
                                            }
                                            onRemove={() => props.onTeamRemove(nested.id)}
                                        />
                                    ) : null}
                                </Box>
                            ))
                        )}
                    </HappyAgentSettingsSection>
                    {peopleChange ? (
                        <Box className="happy-agent-teams__actions">
                            <Button
                                icon="plus"
                                onClick={props.onTeamsAdd}
                                size="small"
                                variant="secondary"
                            >
                                Add teams
                            </Button>
                        </Box>
                    ) : null}
                </>
            ) : null}
        </>
    );
}

/** A team's name, description and colour, as its details modal holds them. */
export interface HappyAgentTeamDraftView {
    readonly name: string;
    readonly description: string;
    readonly color: HappyAgentTeamColorName;
}

export interface HappyAgentTeamDetailsDialogProps {
    /** The team the modal describes; absent while a new one is made. */
    readonly team?: {
        readonly kind: HappyAgentTeamKindView;
        readonly imageUrl?: string;
        /** Why the reader may not delete it, such as permissions they don't hold. */
        readonly deleteLocked?: string;
    };
    readonly manage: boolean;
    readonly draft: HappyAgentTeamDraftView;
    readonly edited: boolean;
    readonly saving: boolean;
    readonly imageSaving: boolean;
    readonly error?: string;
    onNameChange: (value: string) => void;
    onDescriptionChange: (value: string) => void;
    onColorChange: (color: HappyAgentTeamColorName) => void;
    onImagePick: (file: File) => void;
    onImageRemove: () => void;
    onSave: () => void;
    /** Asks to delete it; only for a custom team. */
    onDelete: () => void;
    onClose: () => void;
}

const IMAGE_ACCEPT = "image/png,image/jpeg,image/webp,image/gif";

/** A labelled part of the details modal. */
function HappyAgentTeamField(props: {
    readonly label: string;
    readonly hint?: string;
    readonly children: ReactNode;
}) {
    return (
        <Box className="happy-agent-teams__field">
            <span className="happy-agent-teams__field-label">{props.label}</span>
            {props.children}
            {props.hint ? <span className="happy-agent-teams__note">{props.hint}</span> : null}
        </Box>
    );
}

/**
 * One team's picture, name, description and colour, or a new team's, with
 * Delete for a custom team. Owners and Members keep their names.
 */
export function HappyAgentTeamDetailsDialog(props: HappyAgentTeamDetailsDialogProps) {
    const imageInput = useRef<HTMLInputElement>(null);
    const draft = props.draft;
    const readOnly = !props.manage;
    const busy = props.saving || props.imageSaving;
    const fixedName = props.team !== undefined && props.team.kind !== "custom";
    const tooLong = draft.description.length > HAPPY_AGENT_TEAM_DESCRIPTION_LIMIT;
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
                                    (props.team !== undefined && !props.edited)
                                }
                                loading={props.saving}
                                onClick={props.onSave}
                            >
                                {props.team ? "Save" : "Create team"}
                            </Button>
                        </>
                    )
                }
                onClose={busy ? undefined : close}
                size="large"
                title={props.team ? (readOnly ? draft.name : "Edit details") : "New team"}
            >
                <Box className="happy-agent-teams__form" data-happy-desktop-ui="team-details">
                    {props.error ? (
                        <Banner tone="danger" title="Not saved">
                            {props.error}
                        </Banner>
                    ) : null}
                    <HappyAgentTeamField
                        label="Picture"
                        {...(readOnly
                            ? {}
                            : {
                                  hint: props.team
                                      ? "PNG, JPEG, WebP or GIF, up to 8 MB. Without one it shows its colour."
                                      : "Add a picture once the team is created. Until then it shows its colour.",
                              })}
                    >
                        <Box className="happy-agent-teams__picture">
                            <HappyAgentTeamMark
                                color={draft.color}
                                size="large"
                                {...(props.team?.imageUrl ? { imageUrl: props.team.imageUrl } : {})}
                            />
                            {readOnly || !props.team ? null : (
                                <>
                                    <Button
                                        disabled={props.saving}
                                        loading={props.imageSaving}
                                        onClick={(event) => {
                                            event.currentTarget.focus();
                                            imageInput.current?.click();
                                        }}
                                        size="small"
                                        variant="secondary"
                                    >
                                        {props.team.imageUrl ? "Replace" : "Upload"}
                                    </Button>
                                    {props.team.imageUrl ? (
                                        <Button
                                            disabled={busy}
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
                    </HappyAgentTeamField>
                    {readOnly ? (
                        <>
                            <HappyAgentTeamField label="Description">
                                <span className="happy-agent-teams__value" data-wrap="">
                                    {draft.description || "No description"}
                                </span>
                            </HappyAgentTeamField>
                            <HappyAgentTeamField label="Colour">
                                <span className="happy-agent-teams__color" data-color={draft.color}>
                                    <span className="happy-agent-teams__swatch-dot" />
                                    {HAPPY_AGENT_TEAM_COLOR_LABEL[draft.color]}
                                </span>
                            </HappyAgentTeamField>
                        </>
                    ) : (
                        <>
                            {fixedName ? (
                                <HappyAgentTeamField
                                    hint="Owners and Members keep their names."
                                    label="Name"
                                >
                                    <span className="happy-agent-teams__value">{draft.name}</span>
                                </HappyAgentTeamField>
                            ) : (
                                <TextField
                                    disabled={props.saving}
                                    fullWidth
                                    label="Name"
                                    onSubmit={props.onSave}
                                    onValueChange={props.onNameChange}
                                    placeholder="Design"
                                    value={draft.name}
                                />
                            )}
                            <TextField
                                disabled={props.saving}
                                fullWidth
                                {...(tooLong
                                    ? {
                                          error: `${String(draft.description.length)} of ${String(HAPPY_AGENT_TEAM_DESCRIPTION_LIMIT)} characters. Shorten it to save.`,
                                      }
                                    : {})}
                                label="Description"
                                multiline
                                onValueChange={props.onDescriptionChange}
                                placeholder="Who is in it, and what they work on"
                                rows={3}
                                value={draft.description}
                            />
                            <HappyAgentTeamField label="Colour">
                                <Box
                                    aria-label="Colour"
                                    className="happy-agent-teams__swatches"
                                    role="radiogroup"
                                >
                                    {HAPPY_AGENT_TEAM_PALETTE.map((color) => (
                                        <button
                                            aria-checked={draft.color === color}
                                            aria-label={HAPPY_AGENT_TEAM_COLOR_LABEL[color]}
                                            className="happy-agent-teams__swatch"
                                            data-color={color}
                                            disabled={props.saving}
                                            key={color}
                                            onClick={() => props.onColorChange(color)}
                                            role="radio"
                                            title={HAPPY_AGENT_TEAM_COLOR_LABEL[color]}
                                            type="button"
                                        >
                                            <span className="happy-agent-teams__swatch-dot" />
                                        </button>
                                    ))}
                                </Box>
                            </HappyAgentTeamField>
                        </>
                    )}
                    {readOnly || props.team?.kind !== "custom" ? null : (
                        <Box className="happy-agent-teams__danger">
                            <span className="happy-agent-teams__text">
                                <span className="happy-agent-teams__field-label">
                                    Delete this team
                                </span>
                                <span className="happy-agent-teams__note">
                                    {props.team.deleteLocked ??
                                        "Its people lose what it gave them, and it leaves every team, vault and secret that lists it."}
                                </span>
                            </span>
                            <Button
                                disabled={busy || props.team.deleteLocked !== undefined}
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

/** Someone or a team that may be put in the open team. */
export interface HappyAgentTeamCandidateRow {
    readonly id: string;
    readonly name: string;
    readonly imageUrl?: string;
    /** A team's colour; a person has none. */
    readonly color?: HappyAgentTeamColorName;
    readonly detail?: string;
    /** Why it can't be picked, such as a team that already holds this one. */
    readonly locked?: string;
}

export interface HappyAgentTeamPickDialogProps {
    readonly kind: "people" | "teams";
    readonly candidates: readonly HappyAgentTeamCandidateRow[];
    readonly query: string;
    readonly selected: readonly string[];
    readonly saving: boolean;
    readonly error?: string;
    onQueryChange: (value: string) => void;
    onToggle: (id: string) => void;
    onAdd: () => void;
    onClose: () => void;
}

const TEAM_PICK_TEXT = {
    people: {
        title: "Add people",
        search: "Search people",
        none: "Everyone on the server is in this team already.",
    },
    teams: {
        title: "Add teams",
        search: "Search teams",
        none: "Every team is inside this one already.",
    },
} as const;

/**
 * Puts several people, or several teams, in a team at once: a searchable
 * list of those not in it yet, each picked with a checkbox. A team that
 * would end up inside itself is listed but can't be picked.
 */
export function HappyAgentTeamPickDialog(props: HappyAgentTeamPickDialogProps) {
    const query = props.query.trim().toLowerCase();
    const shown = props.candidates.filter(
        (candidate) =>
            query === "" ||
            candidate.name.toLowerCase().includes(query) ||
            candidate.detail?.toLowerCase().includes(query) === true,
    );
    const text = TEAM_PICK_TEXT[props.kind];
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
                    <Box className="happy-agent-teams__search">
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
                <Box className="happy-agent-teams__form" data-happy-desktop-ui="team-pick">
                    {props.error ? (
                        <Banner tone="danger" title="Not added">
                            {props.error}
                        </Banner>
                    ) : null}
                    {shown.length === 0 ? (
                        <Box className="happy-agent-teams__none">
                            {props.candidates.length === 0
                                ? text.none
                                : `Nothing matches “${props.query.trim()}”.`}
                        </Box>
                    ) : (
                        <Box className="happy-agent-teams__picks">
                            {shown.map((candidate) => {
                                const picked = props.selected.includes(candidate.id);
                                const locked = candidate.locked !== undefined;
                                return (
                                    <Box
                                        className="happy-agent-teams__pick"
                                        data-happy-desktop-ui="team-pick-row"
                                        data-picked={picked ? "" : undefined}
                                        key={candidate.id}
                                    >
                                        <Checkbox
                                            aria-label={candidate.name}
                                            checked={picked}
                                            disabled={props.saving || locked}
                                            onChange={() => props.onToggle(candidate.id)}
                                        />
                                        {/* The whole row picks; the checkbox keeps the keyboard. */}
                                        <button
                                            className="happy-agent-teams__pick-label"
                                            disabled={props.saving || locked}
                                            onClick={() => props.onToggle(candidate.id)}
                                            tabIndex={-1}
                                            type="button"
                                        >
                                            {props.kind === "teams" ? (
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
                                                    {...(candidate.imageUrl
                                                        ? { imageUrl: candidate.imageUrl }
                                                        : {})}
                                                />
                                            )}
                                            <span className="happy-agent-teams__text">
                                                <span className="happy-agent-teams__name">
                                                    {candidate.name}
                                                </span>
                                                {candidate.locked || candidate.detail ? (
                                                    <span className="happy-agent-teams__meta">
                                                        {candidate.locked ?? candidate.detail}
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

export interface HappyAgentTeamDeleteDialogProps {
    readonly name: string;
    readonly deleting: boolean;
    readonly error?: string;
    onDelete: () => void;
    onClose: () => void;
}

/** Confirms deleting a custom team. */
export function HappyAgentTeamDeleteDialog(props: HappyAgentTeamDeleteDialogProps) {
    const close = props.deleting ? undefined : props.onClose;
    return (
        <ModalOverlay onDismiss={close}>
            <Modal
                footer={
                    <>
                        <Button disabled={props.deleting} onClick={props.onClose} variant="ghost">
                            Cancel
                        </Button>
                        <Button loading={props.deleting} onClick={props.onDelete} variant="danger">
                            Delete team
                        </Button>
                    </>
                }
                icon="trash"
                onClose={close}
                size="small"
                title={`Delete ${props.name}?`}
                tone="danger"
            >
                <Box className="happy-agent-teams__form" data-happy-desktop-ui="team-delete">
                    {props.error ? (
                        <Banner tone="danger" title="Not deleted">
                            {props.error}
                        </Banner>
                    ) : (
                        <p className="happy-agent-teams__note">
                            Its people lose what it gave them. It leaves every team, vault and
                            secret that lists it.
                        </p>
                    )}
                </Box>
            </Modal>
        </ModalOverlay>
    );
}

/** A custom team, as someone may be put in it. */
export interface HappyAgentTeamChoiceRow {
    readonly id: string;
    readonly name: string;
    readonly color: HappyAgentTeamColorName;
    readonly imageUrl?: string;
    readonly detail?: string;
    /** Why the reader can't give or take it, such as permissions they don't hold. */
    readonly locked?: string;
}

export interface HappyAgentTeamsChoiceFieldsProps {
    readonly teams: readonly HappyAgentTeamChoiceRow[];
    /** The custom teams chosen. */
    readonly chosen: readonly string[];
    /** Whether the owner flag is set. */
    readonly owner: boolean;
    /** Why the reader can't change the owner flag here; absent when they can. */
    readonly ownerLocked?: string;
    /** Holds every control while a change is on its way. */
    readonly disabled?: boolean;
    onChosenChange: (teams: readonly string[]) => void;
    onOwnerChange: (owner: boolean) => void;
}

/**
 * The custom teams someone is in, and whether they are an owner: for a
 * person on the server, or for whoever joins with an invite. Everyone is in
 * Members, so it isn't offered. The dialog holding it keeps the choice.
 */
export function HappyAgentTeamsChoiceFields(props: HappyAgentTeamsChoiceFieldsProps) {
    const toggle = (id: string): void =>
        props.onChosenChange(
            props.chosen.includes(id)
                ? props.chosen.filter((entry) => entry !== id)
                : [...props.chosen, id],
        );
    return (
        <Box className="happy-agent-teams__form" data-happy-desktop-ui="teams-choice">
            <Box className="happy-agent-teams__toggle">
                <span className="happy-agent-teams__text">
                    <span className="happy-agent-teams__field-label">Owner</span>
                    <span className="happy-agent-teams__note">
                        {props.ownerLocked ??
                            "Owners hold every permission and manage the server itself."}
                    </span>
                </span>
                <Switch
                    aria-label="Owner"
                    checked={props.owner}
                    disabled={props.disabled === true || props.ownerLocked !== undefined}
                    onChange={props.onOwnerChange}
                />
            </Box>
            <HappyAgentTeamField
                hint="Everyone is in Members, which needs no choosing."
                label="Teams"
            >
                {props.teams.length === 0 ? (
                    <Box className="happy-agent-teams__none">
                        This server has no teams of its own yet.
                    </Box>
                ) : (
                    <Box className="happy-agent-teams__picks">
                        {props.teams.map((team) => {
                            const picked = props.chosen.includes(team.id);
                            const locked = props.disabled === true || team.locked !== undefined;
                            return (
                                <Box
                                    className="happy-agent-teams__pick"
                                    data-happy-desktop-ui="teams-choice-row"
                                    data-picked={picked ? "" : undefined}
                                    key={team.id}
                                >
                                    <Checkbox
                                        aria-label={team.name}
                                        checked={picked}
                                        disabled={locked}
                                        onChange={() => toggle(team.id)}
                                    />
                                    <button
                                        className="happy-agent-teams__pick-label"
                                        disabled={locked}
                                        onClick={() => toggle(team.id)}
                                        tabIndex={-1}
                                        type="button"
                                    >
                                        <HappyAgentTeamMark
                                            color={team.color}
                                            {...(team.imageUrl ? { imageUrl: team.imageUrl } : {})}
                                        />
                                        <span className="happy-agent-teams__text">
                                            <span className="happy-agent-teams__name">
                                                {team.name}
                                            </span>
                                            {team.locked || team.detail ? (
                                                <span className="happy-agent-teams__meta">
                                                    {team.locked ?? team.detail}
                                                </span>
                                            ) : null}
                                        </span>
                                    </button>
                                </Box>
                            );
                        })}
                    </Box>
                )}
            </HappyAgentTeamField>
        </Box>
    );
}
