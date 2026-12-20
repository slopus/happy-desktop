import type {
    ConversationGenUiDocument,
    HappyAgentMemoryAssertion,
    HappyAgentMemoryAssertionId,
    HappyAgentMemoryBaseType,
    HappyAgentMemoryClass,
    HappyAgentMemoryClassField,
    HappyAgentMemoryEntity,
    HappyAgentMemoryEntityId,
    HappyAgentMemoryEntityView,
    HappyAgentMemoryGraph,
    HappyAgentMemoryPredicate,
    HappyAgentMemoryPredicateId,
    HappyAgentMemorySource,
    HappyAgentMemoryValue,
    HappyAgentMemoryValueType,
} from "happy-desktop-state";

/*
 * A team's memory as an agent would leave it after a few weeks: its members,
 * computers and repositories (reflected), customers with their companies and
 * servers, the decisions taken and the projects under way. Every time is fixed,
 * so the blueprint draws the same thing every time.
 */

const id = (value: string) => value as HappyAgentMemoryEntityId;
const pid = (value: string) => value as HappyAgentMemoryPredicateId;

/** Fixed: 18 Dec 2026, 17:00 UTC. */
const NOW = Date.UTC(2026, 11, 18, 17, 0);
const DAY = 86_400_000;
const daysAgo = (days: number, hours = 0) => NOW - days * DAY - hours * 3_600_000;

const AGENT: HappyAgentMemorySource = { kind: "agent", id: "chief" };
const SYSTEM: HappyAgentMemorySource = { kind: "system", id: null };
const STEVE: HappyAgentMemorySource = { kind: "user", id: "steve" };

function predicate(
    name: string,
    valueType: HappyAgentMemoryValueType,
    options: {
        readonly description?: string;
        readonly label?: string;
        readonly cardinality?: "one" | "many";
        readonly fields?: readonly HappyAgentMemoryClassField[];
    } = {},
): HappyAgentMemoryPredicate {
    return {
        id: pid(name.replace("/", ":")),
        name,
        valueType,
        cardinality: options.cardinality ?? (valueType === "entity" ? "many" : "one"),
        description: options.description ?? "",
        builtIn: name.startsWith("core/"),
        label: options.label ?? null,
        fields: options.fields ?? [],
    };
}

const field = (
    predicateRecord: HappyAgentMemoryPredicate,
    required = false,
): HappyAgentMemoryClassField => ({
    predicateId: predicateRecord.id,
    name: predicateRecord.name,
    valueType: predicateRecord.valueType,
    cardinality: predicateRecord.cardinality,
    required,
    description: predicateRecord.description,
});

const P = {
    name: predicate("core/name", "text", { description: "What it is called." }),
    cls: predicate("core/class", "entity", { description: "A class it is a record of." }),
    note: predicate("core/note", "text", {
        cardinality: "many",
        description: "Anything else worth keeping.",
    }),
    status: predicate("core/status", "text", { description: "Where it stands." }),
    url: predicate("core/url", "text", { label: "Website" }),
    owner: predicate("core/owner", "entity", {
        cardinality: "one",
        description: "Who is responsible for it.",
    }),
    repository: predicate("core/repository", "entity", {
        description: "The repository it lives in.",
    }),
    computer: predicate("core/computer", "entity", { description: "A computer it runs on." }),
    role: predicate("core/role", "text", { description: "The part someone plays." }),
    email: predicate("crm/email", "text", {
        label: "Email",
        description: "Where they are reached.",
    }),
    registeredAt: predicate("crm/registered_at", "timestamp", { label: "Signed up" }),
    internal: predicate("crm/internal", "boolean", {
        label: "Internal",
        description: "One of the team's own test accounts.",
    }),
    fit: predicate("crm/fit", "text", {
        label: "Fit",
        description: "High, medium, low or spam, with a reason.",
    }),
    teamSize: predicate("crm/team_size_estimate", "number", {
        label: "Team size",
        description: "Employees, from LinkedIn or the company's site.",
    }),
    industry: predicate("crm/industry", "text"),
    serverId: predicate("crm/server_id", "text", { label: "Server ID" }),
    access: predicate("crm/access", "text", { description: "Active, waitlisted or banned." }),
    plan: predicate("crm/plan", "text"),
    memberCount: predicate("crm/member_count", "number", { label: "Members" }),
    decidedAt: predicate("decision/decided_at", "timestamp", { label: "Decided" }),
    reason: predicate("decision/reason", "text"),
};
const ROLE_FIELD = field(P.role);
const L = {
    worksAt: predicate("crm/works_at", "entity", { label: "Works at", fields: [ROLE_FIELD] }),
    memberOf: predicate("crm/member_of", "entity", { label: "Member of", fields: [ROLE_FIELD] }),
    creator: predicate("crm/creator", "entity", { cardinality: "one", label: "Created by" }),
    companyLink: predicate("crm/company_link", "entity", { cardinality: "one", label: "Company" }),
    decidedBy: predicate("decision/decided_by", "entity", { label: "Decided by" }),
    about: predicate("decision/about", "entity", { label: "About" }),
    usesComputer: P.computer,
};

function klass(
    key: string,
    name: string,
    fields: readonly HappyAgentMemoryClassField[],
    options: { readonly builtIn?: boolean; readonly description?: string } = {},
): HappyAgentMemoryClass {
    return {
        id: id(`class:${key}`),
        name,
        description: options.description ?? "",
        fields,
        builtIn: options.builtIn ?? false,
        disabled: false,
    };
}

const C = {
    user: klass("user", "User", [field(P.note)], {
        builtIn: true,
        description: "A member of the team.",
    }),
    computer: klass("computer", "Computer", [field(P.status), field(P.owner)], {
        builtIn: true,
        description: "A computer agents work on.",
    }),
    repository: klass("repository", "Repository", [field(P.url)], {
        builtIn: true,
        description: "A git repository the server holds.",
    }),
    session: klass(
        "session",
        "Session",
        [field(P.status), field(P.computer), field(P.repository)],
        { builtIn: true, description: "An agent's conversation." },
    ),
    consumer: klass(
        "consumer",
        "Consumer",
        [
            field(P.email, true),
            field(P.registeredAt),
            field(P.fit),
            field(P.internal),
            field(L.worksAt),
            field(L.memberOf),
        ],
        { description: "A person outside the team who signed up for Happy Cloud." },
    ),
    company: klass(
        "company",
        "Company",
        [field(P.url), field(P.industry), field(P.teamSize), field(P.fit)],
        {
            description: "An organization a customer works at.",
        },
    ),
    customerServer: klass(
        "customerserver",
        "CustomerServer",
        [
            field(P.serverId, true),
            field(P.access),
            field(P.plan),
            field(P.memberCount),
            field(L.creator),
            field(L.companyLink),
        ],
        { description: "A server a consumer created." },
    ),
    decision: klass(
        "decision",
        "Decision",
        [field(P.status), field(P.decidedAt), field(L.decidedBy), field(P.reason), field(L.about)],
        {
            description: "A choice the team made, and why.",
        },
    ),
    project: klass("project", "Project", [field(P.status), field(P.owner), field(P.repository)], {
        description: "Work under way.",
    }),
};

const PREDICATES = [...Object.values(P), ...Object.values(L)];

interface EntitySeed {
    readonly id: string;
    readonly name: string;
    readonly classes: readonly HappyAgentMemoryClass[];
    readonly baseType?: HappyAgentMemoryBaseType;
    readonly updated: number;
    readonly disabled?: boolean;
}

const SEEDS: readonly EntitySeed[] = [
    {
        id: "user:steve",
        name: "Steve",
        classes: [C.user],
        baseType: "user",
        updated: daysAgo(0, 2),
    },
    { id: "user:kirill", name: "Kirill", classes: [C.user], baseType: "user", updated: daysAgo(1) },
    {
        id: "user:ana",
        name: "Ana Petrova",
        classes: [C.user],
        baseType: "user",
        updated: daysAgo(4),
    },
    {
        id: "user:marco",
        name: "Marco Rossi",
        classes: [C.user],
        baseType: "user",
        updated: daysAgo(9),
    },
    {
        id: "computer:joy",
        name: "joy",
        classes: [C.computer],
        baseType: "computer",
        updated: daysAgo(0, 5),
    },
    {
        id: "computer:core",
        name: "core",
        classes: [C.computer],
        baseType: "computer",
        updated: daysAgo(2),
    },
    {
        id: "computer:arm",
        name: "happy-arm",
        classes: [C.computer],
        baseType: "computer",
        updated: daysAgo(0, 1),
    },
    {
        id: "computer:mini",
        name: "Kirills-Mini",
        classes: [C.computer],
        baseType: "computer",
        updated: daysAgo(3),
    },
    {
        id: "repository:desktop",
        name: "happy-desktop",
        classes: [C.repository],
        baseType: "repository",
        updated: daysAgo(0, 1),
    },
    {
        id: "repository:cluster",
        name: "happy-cluster",
        classes: [C.repository],
        baseType: "repository",
        updated: daysAgo(1),
    },
    {
        id: "repository:happy",
        name: "happy",
        classes: [C.repository],
        baseType: "repository",
        updated: daysAgo(5),
    },
    {
        id: "session:memory",
        name: "Desktop memory viewer",
        classes: [C.session],
        baseType: "session",
        updated: daysAgo(0, 1),
    },
    {
        id: "session:qr",
        name: "QR onboarding rollout",
        classes: [C.session],
        baseType: "session",
        updated: daysAgo(2),
    },
    {
        id: "session:research",
        name: "Customer research: Acme",
        classes: [C.session],
        baseType: "session",
        updated: daysAgo(6),
    },
    { id: "consumer:dana", name: "Dana Whitfield", classes: [C.consumer], updated: daysAgo(1, 3) },
    { id: "consumer:li", name: "Li Wei", classes: [C.consumer], updated: daysAgo(3) },
    { id: "consumer:omar", name: "Omar Haddad", classes: [C.consumer], updated: daysAgo(7) },
    { id: "consumer:jules", name: "Jules Moreau", classes: [C.consumer], updated: daysAgo(11) },
    {
        id: "consumer:qa",
        name: "qa-onboarding-7",
        classes: [C.consumer],
        updated: daysAgo(14),
        disabled: true,
    },
    { id: "company:acme", name: "Acme Robotics", classes: [C.company], updated: daysAgo(1, 3) },
    { id: "company:northwind", name: "Northwind Labs", classes: [C.company], updated: daysAgo(3) },
    { id: "company:lumen", name: "Lumen Health", classes: [C.company], updated: daysAgo(7) },
    {
        id: "server:acme",
        name: "Acme Robotics team",
        classes: [C.customerServer],
        updated: daysAgo(1),
    },
    {
        id: "server:northwind",
        name: "northwind-agents",
        classes: [C.customerServer],
        updated: daysAgo(4),
    },
    {
        id: "server:jules",
        name: "Jules's workspace",
        classes: [C.customerServer],
        updated: daysAgo(11),
    },
    {
        id: "decision:feature",
        name: "Memory is a feature plugin",
        classes: [C.decision],
        updated: daysAgo(24),
    },
    {
        id: "decision:desktop",
        name: "Desktop is desktop-only",
        classes: [C.decision],
        updated: daysAgo(40),
    },
    {
        id: "decision:calver",
        name: "Versions are CalVer",
        classes: [C.decision],
        updated: daysAgo(55),
    },
    {
        id: "decision:macs",
        name: "Macs only for mobile builds",
        classes: [C.decision],
        updated: daysAgo(18),
    },
    { id: "project:memory", name: "Memory viewer", classes: [C.project], updated: daysAgo(0, 1) },
    { id: "project:qr", name: "Desktop QR onboarding", classes: [C.project], updated: daysAgo(2) },
    {
        id: "project:research",
        name: "Customer research",
        classes: [C.project],
        updated: daysAgo(6),
    },
];

const ENTITIES: readonly HappyAgentMemoryEntity[] = [
    ...SEEDS.map(
        (seed): HappyAgentMemoryEntity => ({
            id: id(seed.id),
            baseType: seed.baseType ?? null,
            baseId: seed.baseType ? seed.id.slice(seed.id.indexOf(":") + 1) : null,
            classIds: seed.classes.map((entry) => entry.id),
            types: seed.classes.map((entry) => entry.name),
            name: seed.name,
            createdAt: seed.updated - 20 * DAY,
            updatedAt: seed.updated,
            disabled: seed.disabled ?? false,
        }),
    ),
    ...Object.values(C).map(
        (entry): HappyAgentMemoryEntity => ({
            id: entry.id,
            baseType: "class",
            baseId: entry.id.slice("class:".length),
            classIds: [],
            types: [],
            name: entry.name,
            createdAt: daysAgo(60),
            updatedAt: daysAgo(30),
            disabled: false,
        }),
    ),
];

let sequence = 0;
function said(
    subject: string,
    predicateRecord: HappyAgentMemoryPredicate,
    value: HappyAgentMemoryValue,
    options: {
        readonly at?: number;
        readonly source?: HappyAgentMemorySource;
        readonly evidence?: string;
        readonly retractedAt?: number;
    } = {},
): HappyAgentMemoryAssertion {
    sequence += 1;
    return {
        id: `a${String(sequence).padStart(4, "0")}` as HappyAgentMemoryAssertionId,
        subjectId: subject,
        predicateId: predicateRecord.id,
        value,
        source: options.source ?? AGENT,
        evidence: options.evidence ?? null,
        assertedAt: options.at ?? daysAgo(10),
        retractedAt: options.retractedAt ?? null,
    };
}
const text = (value: string): HappyAgentMemoryValue => ({ kind: "text", text: value });
const num = (value: number): HappyAgentMemoryValue => ({ kind: "number", number: value });
const when = (at: number): HappyAgentMemoryValue => ({ kind: "timestamp", at });
const yes = (value: boolean): HappyAgentMemoryValue => ({ kind: "boolean", boolean: value });
const link = (target: string): HappyAgentMemoryValue => ({ kind: "entity", entityId: id(target) });

const ASSERTIONS: HappyAgentMemoryAssertion[] = [
    ...SEEDS.flatMap((seed) => [
        said(seed.id, P.name, text(seed.name), {
            source: seed.baseType ? SYSTEM : AGENT,
            at: seed.updated - 20 * DAY,
        }),
        ...seed.classes.map((entry) =>
            said(seed.id, P.cls, link(entry.id), {
                source: seed.baseType ? SYSTEM : AGENT,
                at: seed.updated - 20 * DAY,
            }),
        ),
    ]),
    said("user:steve", P.note, text("Owns product direction; dictates the master plans."), {
        at: daysAgo(30),
    }),
    said("user:kirill", P.note, text("Runs releases and the Mac minis."), { at: daysAgo(21) }),
    said("computer:joy", P.status, text("online")),
    said("computer:joy", P.owner, link("user:steve")),
    said("computer:core", P.status, text("online")),
    said("computer:core", P.owner, link("user:kirill")),
    said("computer:arm", P.status, text("online")),
    said("computer:mini", P.status, text("idle")),
    said("computer:mini", P.owner, link("user:kirill")),
    said("repository:desktop", P.url, text("https://github.com/slopus/happy-desktop")),
    said("repository:cluster", P.url, text("https://github.com/slopus/happy-cluster")),
    said("repository:happy", P.url, text("https://github.com/slopus/happy")),
    said("session:memory", P.status, text("working")),
    said("session:memory", P.computer, link("computer:arm")),
    said("session:memory", P.repository, link("repository:desktop")),
    said("session:qr", P.status, text("done")),
    said("session:qr", P.computer, link("computer:mini")),
    said("session:qr", P.repository, link("repository:happy")),
    said("session:research", P.status, text("done")),
    said("consumer:dana", P.email, text("dana@acmerobotics.io"), {
        at: daysAgo(12),
        evidence: "Sign-up record in SuperAdmin",
    }),
    said("consumer:dana", P.registeredAt, when(daysAgo(12))),
    said("consumer:dana", P.fit, text("high"), {
        at: daysAgo(1, 3),
        evidence: "A 140-person robotics company building internal agents; needs a team product.",
    }),
    said("consumer:dana", P.fit, text("medium"), { at: daysAgo(11), retractedAt: daysAgo(1, 3) }),
    said("consumer:dana", P.internal, yes(false)),
    said("consumer:dana", P.note, text("Asked for SSO and audit logs on the first call."), {
        at: daysAgo(5),
        source: STEVE,
    }),
    said("consumer:li", P.email, text("li.wei@northwind.dev")),
    said("consumer:li", P.registeredAt, when(daysAgo(9))),
    said("consumer:li", P.fit, text("medium")),
    said("consumer:li", P.internal, yes(false)),
    said("consumer:omar", P.email, text("omar@lumen.health")),
    said("consumer:omar", P.registeredAt, when(daysAgo(8))),
    said("consumer:omar", P.fit, text("high")),
    said("consumer:jules", P.email, text("jules.moreau@gmail.com")),
    said("consumer:jules", P.registeredAt, when(daysAgo(15))),
    said("consumer:jules", P.fit, text("low"), {
        evidence: "Personal account; no company found publicly.",
    }),
    said("consumer:qa", P.email, text("kirill2003de+qa7@gmail.com")),
    said("consumer:qa", P.internal, yes(true)),
    said("company:acme", P.url, text("https://acmerobotics.io")),
    said("company:acme", P.industry, text("Robotics")),
    said("company:acme", P.teamSize, num(140), { evidence: "LinkedIn, 140 employees (estimate)" }),
    said("company:acme", P.fit, text("high")),
    said("company:northwind", P.url, text("https://northwind.dev")),
    said("company:northwind", P.industry, text("Developer tools")),
    said("company:northwind", P.teamSize, num(32)),
    said("company:lumen", P.url, text("https://lumen.health")),
    said("company:lumen", P.industry, text("Healthcare")),
    said("company:lumen", P.teamSize, num(410)),
    said("server:acme", P.serverId, text("4f1c2a9e-8b7d-4e21-9a30-1c55d0e7a2b4")),
    said("server:acme", P.access, text("active")),
    said("server:acme", P.plan, text("Team")),
    said("server:acme", P.memberCount, num(12)),
    said("server:acme", L.creator, link("consumer:dana")),
    said("server:acme", L.companyLink, link("company:acme")),
    said("server:northwind", P.serverId, text("b20e6d14-37f2-4c8a-8e91-6a0d3f5c7e19")),
    said("server:northwind", P.access, text("waitlisted")),
    said("server:northwind", P.memberCount, num(3)),
    said("server:northwind", L.creator, link("consumer:li")),
    said("server:northwind", L.companyLink, link("company:northwind")),
    said("server:jules", P.serverId, text("e9a7c3b1-5d24-4f68-b0e2-9c1a7d3e5f80")),
    said("server:jules", P.access, text("active")),
    said("server:jules", P.memberCount, num(1)),
    said("server:jules", L.creator, link("consumer:jules")),
    said("decision:feature", P.status, text("decided")),
    said("decision:feature", P.decidedAt, when(Date.UTC(2026, 10, 26))),
    said("decision:feature", L.decidedBy, link("user:steve")),
    said(
        "decision:feature",
        P.reason,
        text("A person installs Memory for their account in every team they belong to."),
    ),
    said("decision:feature", L.about, link("project:memory")),
    said("decision:desktop", P.status, text("decided")),
    said("decision:desktop", L.decidedBy, link("user:steve")),
    said("decision:desktop", L.about, link("repository:desktop")),
    said("decision:calver", P.status, text("decided")),
    said("decision:calver", L.decidedBy, link("user:kirill")),
    said("decision:calver", L.about, link("repository:desktop")),
    said("decision:macs", P.status, text("decided")),
    said("decision:macs", L.decidedBy, link("user:kirill")),
    said("decision:macs", L.about, link("computer:mini")),
    said("project:memory", P.status, text("in progress")),
    said("project:memory", P.owner, link("user:steve")),
    said("project:memory", P.repository, link("repository:desktop")),
    said("project:memory", P.repository, link("repository:cluster")),
    said("project:qr", P.status, text("rolling out")),
    said("project:qr", P.owner, link("user:kirill")),
    said("project:qr", P.repository, link("repository:happy")),
    said("project:research", P.status, text("ongoing")),
    said("project:research", P.owner, link("user:ana")),
];

const worksAt = (consumer: string, company: string, role: string) => {
    const assertion = said(consumer, L.worksAt, link(company));
    ASSERTIONS.push(assertion);
    return said(assertion.id, P.role, text(role));
};
const memberOf = (consumer: string, server: string, role: string) => {
    const assertion = said(consumer, L.memberOf, link(server));
    ASSERTIONS.push(assertion);
    return said(assertion.id, P.role, text(role));
};
const LINK_FIELDS = [
    worksAt("consumer:dana", "company:acme", "Head of platform"),
    worksAt("consumer:li", "company:northwind", "Founding engineer"),
    worksAt("consumer:omar", "company:lumen", "Staff engineer"),
    memberOf("consumer:dana", "server:acme", "owner"),
    memberOf("consumer:omar", "server:acme", "member"),
    memberOf("consumer:li", "server:northwind", "owner"),
    memberOf("consumer:jules", "server:jules", "owner"),
];

const LIVE = ASSERTIONS.filter((assertion) => assertion.retractedAt === null);

export const memoryGraphFixture: HappyAgentMemoryGraph = {
    entities: new Map(ENTITIES.map((entity) => [entity.id, entity])),
    classes: new Map(Object.values(C).map((entry) => [entry.id, entry])),
    predicates: new Map(PREDICATES.map((entry) => [entry.id, entry])),
    assertions: [...LIVE].sort((left, right) => left.assertedAt - right.assertedAt),
    linkFields: LINK_FIELDS,
    truncated: false,
};

/** The same memory, as one too large to read whole. */
export const memoryGraphTruncatedFixture: HappyAgentMemoryGraph = {
    ...memoryGraphFixture,
    truncated: true,
};

/** Memory with nothing in it yet: only the system's classes. */
export const memoryGraphEmptyFixture: HappyAgentMemoryGraph = {
    entities: new Map(),
    classes: memoryGraphFixture.classes,
    predicates: memoryGraphFixture.predicates,
    assertions: [],
    linkFields: [],
    truncated: false,
};

type Element = ConversationGenUiDocument["elements"][string];

/** An entity's card as the server compiles it: its live fields as label and value rows. */
function cardOf(
    entity: HappyAgentMemoryEntity,
    assertions: readonly HappyAgentMemoryAssertion[],
): ConversationGenUiDocument | null {
    const shown = assertions.filter(
        (assertion) =>
            assertion.retractedAt === null &&
            assertion.predicateId !== P.cls.id &&
            assertion.predicateId !== P.name.id,
    );
    if (shown.length === 0) return null;
    const names = (target: HappyAgentMemoryEntityId) =>
        memoryGraphFixture.entities.get(target)?.name ?? target;
    const elements: Record<string, Element> = {
        root: { type: "box", props: { gap: "items", divide: "line" }, children: [] },
    };
    const rows: string[] = [];
    shown.forEach((assertion, index) => {
        const predicateRecord = memoryGraphFixture.predicates.get(assertion.predicateId);
        const label =
            predicateRecord?.label ??
            (predicateRecord?.name.split("/")[1] ?? assertion.predicateId).replace(/_/gu, " ");
        const value = assertion.value;
        const shownValue =
            value.kind === "text"
                ? value.text
                : value.kind === "number"
                  ? String(value.number)
                  : value.kind === "boolean"
                    ? value.boolean
                        ? "Yes"
                        : "No"
                    : value.kind === "timestamp"
                      ? new Date(value.at).toISOString().slice(0, 10)
                      : value.kind === "entity"
                        ? names(value.entityId)
                        : value.json;
        const key = `f${String(index)}`;
        rows.push(key);
        elements[key] = {
            type: "box",
            props: { direction: "row", justify: "between", gap: "inline", align: "center" },
            children: [`${key}.l`, `${key}.v`],
        };
        elements[`${key}.l`] = {
            type: "text",
            props: {
                spans: [{ text: label.charAt(0).toUpperCase() + label.slice(1) }],
                role: "detail",
                fixed: true,
            },
        };
        elements[`${key}.v`] =
            predicateRecord?.name === "crm/fit"
                ? {
                      type: "pill",
                      props: {
                          text: shownValue,
                          tone: shownValue === "high" ? "success" : "neutral",
                      },
                  }
                : {
                      type: "text",
                      props: {
                          spans: [{ text: shownValue }],
                          role: "item",
                          align: "end",
                          overflow: "truncate",
                      },
                  };
    });
    elements.root = { ...elements.root, children: rows } as Element;
    return {
        genuiRender: 1,
        compiler: "1.0.0",
        fallback: entity.name ?? entity.id,
        root: "root",
        elements,
    } as ConversationGenUiDocument;
}

/** One entity's page, as `GET /v0/memory/entities/:id` would answer for the fixture. */
export function memoryEntityViewFixture(
    entityId: HappyAgentMemoryEntityId,
): HappyAgentMemoryEntityView | null {
    const entity = memoryGraphFixture.entities.get(entityId);
    if (!entity) return null;
    const newest = (left: HappyAgentMemoryAssertion, right: HappyAgentMemoryAssertion) =>
        Number(left.retractedAt !== null) - Number(right.retractedAt !== null) ||
        right.assertedAt - left.assertedAt;
    const assertions = ASSERTIONS.filter((assertion) => assertion.subjectId === entityId).sort(
        newest,
    );
    const incoming = ASSERTIONS.filter(
        (assertion) => assertion.value.kind === "entity" && assertion.value.entityId === entityId,
    ).sort(newest);
    const others = new Set<HappyAgentMemoryEntityId>();
    for (const assertion of assertions)
        if (assertion.value.kind === "entity") others.add(assertion.value.entityId);
    for (const assertion of incoming) others.add(id(assertion.subjectId));
    const related = new Map(
        [...others].flatMap((other) => {
            const found = memoryGraphFixture.entities.get(other);
            return found ? [[other, found] as const] : [];
        }),
    );
    const linkIds = new Set([...assertions, ...incoming].map((assertion) => assertion.id));
    return {
        entity,
        assertions,
        incoming,
        related,
        predicates: memoryGraphFixture.predicates,
        linkFields: LINK_FIELDS.filter((linkField) => linkIds.has(linkField.subjectId as never)),
        card: cardOf(entity, assertions),
        definition: memoryGraphFixture.classes.get(entityId) ?? null,
    };
}
