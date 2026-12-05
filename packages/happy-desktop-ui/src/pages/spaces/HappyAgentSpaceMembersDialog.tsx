import { useState } from "react";
import {
    HAPPY_AGENT_SPACE_ROLES,
    type HappyAgentSpace,
    type HappyAgentSpaceMembersSheet,
    type HappyAgentSpaceRole,
} from "happy-desktop-state";
import { Avatar } from "../../Avatar";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { ScrollArea } from "../../Scrollbar";
import { Select } from "../../Select";
import { TextField } from "../../TextField";
import { initialsOf } from "../surfaces/surfacePresentation";
import { SPACE_ROLE_LABEL } from "./spacePresentation";

const ROLE_OPTIONS = HAPPY_AGENT_SPACE_ROLES.map((role) => ({
    value: role,
    label: SPACE_ROLE_LABEL[role],
}));

const roleOf = (value: string): HappyAgentSpaceRole =>
    HAPPY_AGENT_SPACE_ROLES.find((role) => role === value) ?? "view";

/** One person or team the dialog lists, named as the server names them. */
interface Principal {
    readonly kind: "user" | "team";
    readonly id: string;
    readonly name: string;
    readonly detail: string;
    readonly photo?: string;
}

/**
 * HappyAgentSpaceMembersDialog — who is in a Space and what each may do: view,
 * edit, or administer it. Admins change roles, remove people and teams, and
 * add more from the server's members and teams; everyone else reads the list.
 * Server owners administer every Space whether or not they are listed.
 */
export function HappyAgentSpaceMembersDialog(props: {
    readonly space: HappyAgentSpace;
    readonly sheet: HappyAgentSpaceMembersSheet;
    readonly onClose: () => void;
    readonly onQueryChange: (query: string) => void;
    readonly onRoleChange: (kind: "user" | "team", id: string, role: HappyAgentSpaceRole) => void;
    readonly onRemove: (kind: "user" | "team", id: string) => void;
}) {
    const [addRole, setAddRole] = useState<HappyAgentSpaceRole>("edit");
    const sheet = props.sheet;
    const admin = props.space.role === "admin";
    const principalOf = (kind: "user" | "team", id: string): Principal => {
        if (kind === "team") {
            const team = sheet.teams.find((entry) => entry.id === id);
            return {
                kind,
                id,
                name: team?.name ?? "Team",
                detail: team
                    ? `Team · ${String(team.memberCount)} ${team.memberCount === 1 ? "person" : "people"}`
                    : "Team",
            };
        }
        const person = sheet.people.get(id);
        return {
            kind,
            id,
            name: person?.name ?? "Someone",
            detail: "Person",
            ...(person?.photo ? { photo: person.photo.url } : {}),
        };
    };
    const listed = new Set(props.space.members.map((member) => `${member.kind}:${member.id}`));
    const query = sheet.query.trim().toLowerCase();
    const candidates: Principal[] = admin
        ? [
              ...[...sheet.people.values()].map((person) => principalOf("user", person.userId)),
              ...sheet.teams.map((team) => principalOf("team", team.id)),
          ].filter(
              (entry) =>
                  !listed.has(`${entry.kind}:${entry.id}`) &&
                  (query === "" || entry.name.toLowerCase().includes(query)),
          )
        : [];
    const face = (entry: Principal) => (
        <Avatar
            initials={initialsOf(entry.name)}
            size="sm"
            {...(entry.kind === "team" ? { icon: "users" as const } : {})}
            {...(entry.photo ? { imageUrl: entry.photo } : { placeholderSeed: entry.id })}
        />
    );
    return (
        <ModalOverlay onDismiss={props.onClose}>
            <Modal
                footer={
                    <Button onClick={props.onClose} variant="primary">
                        Done
                    </Button>
                }
                icon="users"
                onClose={props.onClose}
                size="medium"
                title={`Members of ${props.space.name}`}
            >
                <div
                    className="happy-space-members"
                    data-happy-desktop-ui="happy-agent-space-members"
                >
                    {sheet.error ? (
                        <Banner tone="danger" title="That change didn't go through">
                            {sheet.error.message}
                        </Banner>
                    ) : null}
                    <p className="happy-space-members__note">
                        Everyone here, and every agent in the Space, shares the Space&rsquo;s
                        permissions. Server owners administer every Space.
                    </p>
                    <ScrollArea
                        className="happy-space-members__scroll"
                        viewportClassName="happy-space-members__viewport"
                    >
                        <ul className="happy-space-members__list">
                            {props.space.members.length === 0 ? (
                                <li className="happy-space-members__none">Nobody is listed yet.</li>
                            ) : null}
                            {props.space.members.map((member) => {
                                const entry = principalOf(member.kind, member.id);
                                const saving = sheet.saving.has(`${member.kind}:${member.id}`);
                                return (
                                    <li
                                        className="happy-space-members__row"
                                        key={`${member.kind}:${member.id}`}
                                    >
                                        {face(entry)}
                                        <span className="happy-space-members__name">
                                            <span className="happy-space-members__label">
                                                {entry.name}
                                            </span>
                                            <span className="happy-space-members__detail">
                                                {entry.detail}
                                            </span>
                                        </span>
                                        {admin ? (
                                            <>
                                                <Select
                                                    aria-label={`Role of ${entry.name}`}
                                                    disabled={saving}
                                                    onValueChange={(value) =>
                                                        props.onRoleChange(
                                                            member.kind,
                                                            member.id,
                                                            roleOf(value),
                                                        )
                                                    }
                                                    options={ROLE_OPTIONS}
                                                    size="small"
                                                    value={member.role}
                                                    width={120}
                                                />
                                                <Button
                                                    aria-label={`Remove ${entry.name}`}
                                                    disabled={saving}
                                                    icon="close"
                                                    iconOnly
                                                    onClick={() =>
                                                        props.onRemove(member.kind, member.id)
                                                    }
                                                    size="small"
                                                    variant="ghost"
                                                />
                                            </>
                                        ) : (
                                            <span className="happy-space-members__role">
                                                {SPACE_ROLE_LABEL[member.role]}
                                            </span>
                                        )}
                                    </li>
                                );
                            })}
                        </ul>
                        {admin ? (
                            <div className="happy-space-members__add">
                                <div className="happy-space-members__add-bar">
                                    <TextField
                                        fullWidth
                                        onValueChange={props.onQueryChange}
                                        placeholder="Add people or teams"
                                        size="small"
                                        value={sheet.query}
                                    />
                                    <Select
                                        aria-label="Role to add with"
                                        onValueChange={(value) => setAddRole(roleOf(value))}
                                        options={ROLE_OPTIONS}
                                        size="small"
                                        value={addRole}
                                        width={120}
                                    />
                                </div>
                                {sheet.loading ? (
                                    <p className="happy-space-members__none">
                                        Reading the server&rsquo;s people and teams…
                                    </p>
                                ) : candidates.length === 0 ? (
                                    <p className="happy-space-members__none">
                                        {query === ""
                                            ? "Everyone on the server is already here."
                                            : "Nobody by that name."}
                                    </p>
                                ) : (
                                    <ul className="happy-space-members__list">
                                        {candidates.map((entry) => {
                                            const saving = sheet.saving.has(
                                                `${entry.kind}:${entry.id}`,
                                            );
                                            return (
                                                <li
                                                    className="happy-space-members__row"
                                                    key={`${entry.kind}:${entry.id}`}
                                                >
                                                    {face(entry)}
                                                    <span className="happy-space-members__name">
                                                        <span className="happy-space-members__label">
                                                            {entry.name}
                                                        </span>
                                                        <span className="happy-space-members__detail">
                                                            {entry.detail}
                                                        </span>
                                                    </span>
                                                    <Button
                                                        loading={saving}
                                                        onClick={() =>
                                                            props.onRoleChange(
                                                                entry.kind,
                                                                entry.id,
                                                                addRole,
                                                            )
                                                        }
                                                        size="small"
                                                        variant="secondary"
                                                    >
                                                        Add
                                                    </Button>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                            </div>
                        ) : null}
                    </ScrollArea>
                </div>
            </Modal>
        </ModalOverlay>
    );
}
