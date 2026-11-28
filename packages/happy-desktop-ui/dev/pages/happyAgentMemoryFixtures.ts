import {
    happyAgentMemoryEntityDetailRead,
    happyAgentMemoryGraphRead,
    type HappyAgentMemoryEntityDetail,
    type HappyAgentMemoryGraph,
} from "happy-desktop-state";

/*
 * A stand-in for Happy Cloud's memory routes. It keeps entities, predicates
 * and assertions the way the server does, answers in the wire shapes of
 * `GET /v0/memory/graph` and `GET /v0/memory/entities/:id`, and those answers
 * go through the same readers the app uses, so the fixture exercises the
 * contract rather than the page's own types.
 *
 * IDs follow the cluster's: a reflected entity is `<baseType>:<baseId>`, a
 * built-in predicate `core:<name>`, and whatever an agent made has an opaque
 * 24-character ID. The graph lists no predicate entities and only assertions
 * whose two ends it lists; its revision is a journal sequence number.
 *
 * `HAPPY_AGENT_MEMORY_TIMELINE` is a list of changes applied one after another;
 * `happyAgentMemoryFixtureAt(n)` is the server after the first `n` of them.
 */

type Source = { kind: "system" | "agent" | "user"; id: string | null };

type WireEntity = {
    id: string;
    baseType: string | null;
    baseId: string | null;
    createdAt: number;
    disabled: boolean;
};

type WirePredicate = {
    id: string;
    name: string;
    valueType: "text" | "number" | "boolean" | "timestamp" | "json" | "entity";
    cardinality: "one" | "many";
    description: string;
    builtIn: boolean;
    ui: { component: string; label?: string } | null;
    createdBy: Source;
};

type WireAssertion = {
    id: string;
    subjectId: string;
    predicateId: string;
    value?: unknown;
    objectId?: string;
    source: Source;
    evidence: string | null;
    assertedAt: number;
    retractedAt: number | null;
};

/** A link's value: the entity it points at. */
type Link = { readonly to: string };

const MINUTE = 60_000;
const START = Date.UTC(2026, 10, 20, 17, 0, 0);
const SYSTEM: Source = { kind: "system", id: null };

/** An opaque 24-character ID that is the same every time for the same key. */
function opaqueId(key: string): string {
    let id = "";
    let hash = 0x811c9dc5;
    for (let round = 0; id.length < 24; round += 1) {
        for (const character of `${key}#${String(round)}`) {
            hash ^= character.charCodeAt(0);
            hash = Math.imul(hash, 0x01000193);
        }
        id += (hash >>> 0).toString(36);
    }
    return id.slice(0, 24);
}

class Server {
    /** Every entity but the predicates' own, which the graph does not list. */
    readonly entities = new Map<string, WireEntity>();
    readonly predicates = new Map<string, WirePredicate>();
    readonly assertions: WireAssertion[] = [];
    private now = START;
    private serial = 0;
    /** The journal's sequence number, which every write advances. */
    private journal = 1000;

    /** Every write happens a few minutes after the one before. */
    private tick(): number {
        this.now += 7 * MINUTE;
        this.journal += 1;
        return this.now;
    }

    predicate(
        name: string,
        valueType: WirePredicate["valueType"],
        cardinality: WirePredicate["cardinality"],
        description: string,
        ui: WirePredicate["ui"] = null,
        createdBy: Source = SYSTEM,
    ): void {
        const id =
            createdBy.kind === "system" ? name.replace("/", ":") : opaqueId(`predicate ${name}`);
        this.predicates.set(name, {
            id,
            name,
            valueType,
            cardinality,
            description,
            builtIn: createdBy.kind === "system",
            ui,
            createdBy,
        });
    }

    /** States one thing. A `one` predicate retracts what it said before. */
    assert(
        subjectId: string,
        name: string,
        value: string | number | boolean | Link,
        source: Source = SYSTEM,
        evidence: string | null = null,
    ): void {
        const predicate = this.predicates.get(name);
        if (!predicate) throw new Error(`The fixture has no predicate ${name}.`);
        const at = this.tick();
        if (predicate.cardinality === "one") this.retract(subjectId, name, at);
        this.serial += 1;
        const link = typeof value === "object" ? value.to : undefined;
        this.assertions.push({
            id: opaqueId(`assertion ${String(this.serial)}`),
            subjectId,
            predicateId: predicate.id,
            ...(link === undefined ? { value } : { objectId: link }),
            source,
            evidence,
            assertedAt: at,
            retractedAt: null,
        });
    }

    retract(subjectId: string, name: string, at = this.tick(), objectId?: string): void {
        const predicate = this.predicates.get(name);
        for (const assertion of this.assertions)
            if (
                assertion.subjectId === subjectId &&
                assertion.predicateId === predicate?.id &&
                assertion.retractedAt === null &&
                (objectId === undefined || assertion.objectId === objectId)
            )
                assertion.retractedAt = at;
    }

    /** A reflected base object, with its type and, once it has one, its name. */
    reflect(baseType: string, key: string, type: string, name?: string): string {
        const baseId = opaqueId(`${baseType} ${key}`);
        const id = `${baseType}:${baseId}`;
        this.entities.set(id, {
            id,
            baseType,
            baseId,
            createdAt: this.tick(),
            disabled: false,
        });
        this.assert(id, "core/type", type);
        if (name !== undefined) this.assert(id, "core/name", name);
        return id;
    }

    /** An entity an agent made: the system records which session it came from. */
    make(key: string, type: string, name: string, session: string): string {
        const id = opaqueId(`entity ${key}`);
        this.entities.set(id, {
            id,
            baseType: null,
            baseId: null,
            createdAt: this.tick(),
            disabled: false,
        });
        const source = this.agent(session);
        this.assert(id, "core/origin", { to: session });
        this.assert(id, "core/type", type, source);
        this.assert(id, "core/name", name, source);
        return id;
    }

    /** The agent of a session, as the source of what it records. */
    agent(session: string): Source {
        return { kind: "agent", id: this.entities.get(session)?.baseId ?? null };
    }

    /** A team member, as the source of what they record themselves. */
    member(user: string): Source {
        return { kind: "user", id: this.entities.get(user)?.baseId ?? null };
    }

    disable(id: string): void {
        const entity = this.entities.get(id);
        if (entity) entity.disabled = true;
        this.tick();
    }

    /** The reader loses sight of an entity: it and everything about it leave their answers. */
    hide(id: string): void {
        this.entities.delete(id);
        for (let index = this.assertions.length - 1; index >= 0; index -= 1) {
            const assertion = this.assertions[index]!;
            if (assertion.subjectId === id || assertion.objectId === id)
                this.assertions.splice(index, 1);
        }
    }

    private live(subjectId: string, name: string): unknown[] {
        const predicate = this.predicates.get(name);
        return this.assertions
            .filter(
                (assertion) =>
                    assertion.subjectId === subjectId &&
                    assertion.predicateId === predicate?.id &&
                    assertion.retractedAt === null,
            )
            .map((assertion) => assertion.value);
    }

    private entityWire(entity: WireEntity) {
        const about = this.assertions.filter((assertion) => assertion.subjectId === entity.id);
        const name = this.live(entity.id, "core/name")[0];
        return {
            ...entity,
            types: this.live(entity.id, "core/type"),
            name: typeof name === "string" ? name : null,
            updatedAt: Math.max(
                entity.createdAt,
                ...about.map((assertion) => assertion.retractedAt ?? assertion.assertedAt),
            ),
        };
    }

    /** `GET /v0/memory/graph`. */
    graph(): unknown {
        return {
            revision: String(this.journal),
            entities: [...this.entities.values()].map((entity) => this.entityWire(entity)),
            predicates: [...this.predicates.values()],
            // Closed: both ends of every assertion are among the entities.
            assertions: this.assertions.filter(
                (assertion) =>
                    assertion.retractedAt === null &&
                    this.entities.has(assertion.subjectId) &&
                    (assertion.objectId === undefined || this.entities.has(assertion.objectId)),
            ),
            truncated: false,
        };
    }

    /** `GET /v0/memory/entities/:id`. A predicate's ID answers with its own entity. */
    entity(id: string): unknown {
        const defined = [...this.predicates.values()].find((predicate) => predicate.id === id);
        const entity =
            this.entities.get(id) ??
            (defined
                ? { id, baseType: "predicate", baseId: null, createdAt: START, disabled: false }
                : undefined);
        if (!entity) return undefined;
        return {
            entity: this.entityWire(entity),
            assertions: this.assertions.filter((assertion) => assertion.subjectId === id),
            incoming: this.assertions.filter(
                (assertion) => assertion.objectId === id && assertion.retractedAt === null,
            ),
            ui: this.ui(id),
        };
    }

    /**
     * The Gen UI render document the server compiles from an entity's live
     * literal fields and each predicate's `ui`: badges for the fields that are
     * one, then the rest as labelled pairs, then its notes.
     */
    private ui(id: string): unknown {
        const elements: Record<string, unknown> = {};
        const text = (key: string, value: string, role: string, more: object = {}): string => {
            elements[key] = { type: "text", props: { spans: [{ text: value }], role, ...more } };
            return key;
        };
        const byId = new Map([...this.predicates.values()].map((each) => [each.id, each]));
        const fields = this.assertions.filter(
            (assertion) =>
                assertion.subjectId === id &&
                assertion.retractedAt === null &&
                assertion.objectId === undefined,
        );
        const badges: string[] = [];
        const pairs: string[] = [];
        const notes: string[] = [];
        for (const [index, assertion] of fields.entries()) {
            const predicate = byId.get(assertion.predicateId);
            if (!predicate?.ui || predicate.name === "core/name" || predicate.name === "core/type")
                continue;
            const key = `field.${String(index)}`;
            const value =
                predicate.valueType === "timestamp"
                    ? new Date(assertion.value as number).toISOString().slice(0, 10)
                    : String(assertion.value);
            if (predicate.ui.component === "badge") {
                elements[key] = {
                    type: "pill",
                    props: {
                        text: value,
                        tone: /^active|enterprise|fixed/iu.test(value)
                            ? "success"
                            : /draining|revoked|blocked/iu.test(value)
                              ? "warning"
                              : "neutral",
                    },
                };
                badges.push(key);
            } else if (predicate.ui.component === "markdown") {
                notes.push(text(key, value, "body"));
            } else {
                pairs.push(
                    text(`${key}.label`, predicate.ui.label ?? predicate.name, "label"),
                    text(
                        `${key}.value`,
                        value,
                        "body",
                        predicate.ui.component === "link"
                            ? { spans: [{ text: value, link: value }] }
                            : {},
                    ),
                );
            }
        }
        const children: string[] = [];
        if (badges.length > 0) {
            elements.badges = {
                type: "box",
                props: { direction: "row", gap: "inline", wrap: true, align: "center" },
                children: badges,
            };
            children.push("badges");
        }
        if (pairs.length > 0) {
            elements.pairs = {
                type: "grid",
                props: { columns: [{ width: "auto" }, { width: "fill" }], density: "pairs" },
                children: pairs,
            };
            children.push("pairs");
        }
        if (notes.length > 0) {
            elements.notes = { type: "box", props: { gap: "items" }, children: notes };
            children.push("notes");
        }
        if (children.length === 0) return null;
        elements.root = { type: "box", props: { gap: "blocks" }, children };
        return { genuiRender: 1, fallback: "This entity's fields.", root: "root", elements };
    }
}

/** The IDs the fixture's changes and the Blueprint's screens refer to. */
type Names = Record<string, string>;

function serverCreate(): { readonly server: Server; readonly ids: Names } {
    const server = new Server();
    const text = { component: "text" };
    server.predicate("core/name", "text", "one", "What it is called.", text);
    server.predicate("core/type", "text", "many", "What kind of thing it is.", {
        component: "badge",
    });
    server.predicate("core/status", "text", "one", "Whether it is still in use.", {
        component: "badge",
        label: "Status",
    });
    server.predicate("core/role", "text", "one", "A member's role on the team.", {
        component: "badge",
        label: "Role",
    });
    server.predicate("core/url", "text", "one", "Where it lives.", {
        component: "link",
        label: "URL",
    });
    server.predicate("core/note", "text", "many", "A free-form observation.", {
        component: "markdown",
    });
    server.predicate("core/owner", "entity", "one", "The person it belongs to.");
    server.predicate("core/parent", "entity", "one", "The session that started this one.");
    server.predicate("core/computer", "entity", "one", "The computer a session runs on.");
    server.predicate("core/repository", "entity", "many", "A repository a session works in.");
    server.predicate("core/origin", "entity", "one", "The session that created this entity.");

    const steve = server.reflect("user", "steve", "User", "Steve");
    const kirill = server.reflect("user", "kirill", "User", "Kirill");
    const dana = server.reflect("user", "dana", "User", "Dana");
    server.assert(steve, "core/role", "Owner");
    server.assert(kirill, "core/role", "Member");
    server.assert(dana, "core/role", "Member");

    const macbook = server.reflect("computer", "macbook", "Computer", "Steve's MacBook Pro");
    const mini = server.reflect("computer", "mini", "Computer", "Kirill Mac mini");
    const androids = server.reflect("computer", "androids", "Computer", "androids");
    const runner = server.reflect("computer", "runner2", "Computer", "build-runner-2");
    server.assert(macbook, "core/status", "active");
    server.assert(macbook, "core/owner", { to: steve });
    server.assert(mini, "core/status", "active");
    server.assert(mini, "core/owner", { to: kirill });
    server.assert(androids, "core/status", "active");
    server.assert(runner, "core/status", "draining");

    const desktop = server.reflect("repository", "desktop", "Repository", "happy-desktop");
    const cluster = server.reflect("repository", "cluster", "Repository", "happy-cluster");
    const agentRepo = server.reflect("repository", "agent", "Repository", "happy-agent");
    const billing = server.reflect("repository", "billing", "Repository", "billing-service");
    server.assert(desktop, "core/url", "https://github.com/slopus/happy-desktop");
    server.assert(cluster, "core/url", "https://github.com/slopus/happy-cluster");
    server.assert(agentRepo, "core/url", "https://github.com/slopus/happy-agent");
    server.assert(billing, "core/url", "https://github.com/acme-dev/billing-service");

    const session = (
        key: string,
        name: string | undefined,
        status: "active" | "archived",
        links: {
            owner: string;
            computer: string;
            parent?: string;
            repositories?: readonly string[];
        },
    ): string => {
        const id = server.reflect("session", key, "Session", name);
        server.assert(id, "core/status", status);
        server.assert(id, "core/owner", { to: links.owner });
        server.assert(id, "core/computer", { to: links.computer });
        if (links.parent) server.assert(id, "core/parent", { to: links.parent });
        for (const repository of links.repositories ?? [])
            server.assert(id, "core/repository", { to: repository });
        return id;
    };
    const chief = session("chief", "Chief of Staff", "active", { owner: steve, computer: macbook });
    const memoryCloud = session("memcloud", "Memory graph in Cloud", "active", {
        owner: steve,
        computer: macbook,
        parent: chief,
        repositories: [cluster, agentRepo],
    });
    const memoryCanvas = session("memcanvas", "Memory canvas in Settings", "active", {
        owner: steve,
        computer: macbook,
        parent: memoryCloud,
        repositories: [desktop],
    });
    const research = session("research", "Customer research: Acme and Beta", "active", {
        owner: dana,
        computer: androids,
    });
    const billingPage = session("billingpage", "Ship the billing page", "archived", {
        owner: kirill,
        computer: mini,
        repositories: [billing, desktop],
    });
    const qa = session("qa", "QA the sign-up flow", "active", {
        owner: kirill,
        computer: androids,
        parent: billingPage,
        repositories: [desktop],
    });
    const oncall = session("oncall", "Infra on-call", "active", {
        owner: dana,
        computer: runner,
        repositories: [cluster],
    });
    // A session nobody has named yet has no `core/name`.
    session("scratch", undefined, "active", { owner: kirill, computer: mini });

    // What the research agent learned, in predicates of its own.
    const researcher = server.agent(research);
    const field = (
        name: string,
        valueType: WirePredicate["valueType"],
        description: string,
        ui: WirePredicate["ui"] = null,
        cardinality: WirePredicate["cardinality"] = "one",
        by: Source = researcher,
    ) => server.predicate(name, valueType, cardinality, description, ui, by);
    field("crm/contact", "entity", "The person an assignment is about.");
    field("crm/organization", "entity", "The organization an assignment is at.");
    field("crm/role", "text", "The role the person holds there.", {
        component: "badge",
        label: "Role",
    });
    field("crm/account_owner", "entity", "Who on the team looks after this account or person.");
    field("crm/email", "text", "Where to write to them.", { component: "text", label: "Email" });
    field("crm/plan", "text", "The plan the organization is on.", {
        component: "badge",
        label: "Plan",
    });
    field("crm/seats", "number", "Seats on their plan.", { component: "number", label: "Seats" });
    field("crm/renewal", "timestamp", "When their plan renews.", {
        component: "date",
        label: "Renews",
    });
    field("crm/website", "text", "Their website.", { component: "link", label: "Website" });

    const alice = server.make("alice", "Person", "Alice Chen", research);
    server.assert(
        alice,
        "crm/account_owner",
        { to: dana },
        researcher,
        "Dana asked for this research",
    );
    server.assert(
        alice,
        "crm/email",
        "alice.chen@acme.example",
        researcher,
        "Signature of her email of 12 Nov",
    );
    const acme = server.make("acme", "Organization", "Acme", research);
    server.assert(acme, "crm/account_owner", { to: steve }, researcher, "CRM export, row 14");
    server.assert(acme, "crm/plan", "Team", researcher, "CRM export, row 14");
    server.assert(acme, "crm/seats", 42, researcher, "CRM export, row 14");
    server.assert(acme, "crm/renewal", Date.UTC(2027, 1, 1), researcher, "CRM export, row 14");
    server.assert(acme, "crm/website", "https://acme.example", researcher);
    const beta = server.make("beta", "Organization", "Beta", research);
    server.assert(beta, "crm/account_owner", { to: dana }, researcher, "CRM export, row 31");
    server.assert(beta, "crm/plan", "Trial", researcher, "CRM export, row 31");
    server.assert(beta, "crm/website", "https://beta.example", researcher);

    const atAcme = server.make(
        "alice_acme",
        "Assignment",
        "Alice · billing contact at Acme",
        research,
    );
    server.assert(
        atAcme,
        "crm/contact",
        { to: alice },
        researcher,
        "Email of 12 Nov: “Finance lead, Acme. Send invoices to me.”",
    );
    server.assert(
        atAcme,
        "crm/organization",
        { to: acme },
        researcher,
        "Same email, her signature",
    );
    server.assert(
        atAcme,
        "crm/role",
        "Billing contact",
        researcher,
        "Email of 12 Nov: “Finance lead, Acme. Send invoices to me.”",
    );
    const atBeta = server.make(
        "alice_beta",
        "Assignment",
        "Alice · technical contact at Beta",
        research,
    );
    server.assert(
        atBeta,
        "crm/contact",
        { to: alice },
        researcher,
        "Beta kickoff call notes, 19 Nov: Alice owns the API integration",
    );
    server.assert(
        atBeta,
        "crm/organization",
        { to: beta },
        researcher,
        "https://docs.beta.example/kickoff-2026-11-19",
    );
    server.assert(
        atBeta,
        "crm/role",
        "Technical contact",
        researcher,
        "Beta kickoff call notes, 19 Nov: Alice owns the API integration",
    );
    server.assert(
        acme,
        "core/note",
        "Renewal call went well. They want invoices as PDF.",
        server.member(steve),
        "Call on 21 Nov",
    );
    // An entity whose only link is where it came from.
    server.predicate(
        "crm/open_question",
        "text",
        "many",
        "Something still to find out.",
        { component: "markdown" },
        researcher,
    );
    const question = server.make("sso", "Question", "Does Beta need SSO?", research);
    server.assert(
        question,
        "crm/open_question",
        "Their security page mentions Okta, but nobody has asked for it.",
        researcher,
        "https://beta.example/security",
    );

    // What the billing agents recorded about their own work.
    const builder = server.agent(billingPage);
    field("eng/repository", "entity", "The repository a project lives in.", null, "one", builder);
    field("eng/customer", "entity", "Who a project is for.", null, "many", builder);
    field(
        "eng/state",
        "text",
        "Where a project or issue stands.",
        {
            component: "badge",
            label: "State",
        },
        "one",
        builder,
    );
    field("eng/blocks", "entity", "What an issue holds up.", null, "many", builder);
    field("eng/found_in", "entity", "Where an issue was found.", null, "one", builder);
    field("eng/reported_by", "entity", "Who reported an issue.", null, "one", builder);
    const launch = server.make("launch", "Project", "Billing page launch", billingPage);
    server.assert(launch, "eng/repository", { to: billing }, builder, "Task brief");
    server.assert(launch, "eng/customer", { to: acme }, builder, "Task brief: “Acme asked first”");
    server.assert(launch, "eng/state", "In review", builder, "PR #212 is open");
    const bug = server.make("pdfbug", "Issue", "Invoice PDF is blank", qa);
    server.assert(
        bug,
        "eng/blocks",
        { to: launch },
        server.agent(qa),
        "Failed check 7 of the QA run",
    );
    server.assert(
        bug,
        "eng/found_in",
        { to: desktop },
        server.agent(qa),
        "Stack trace in the QA run",
    );
    server.assert(bug, "eng/state", "Blocked", server.agent(qa), "Failed check 7 of the QA run");

    return {
        server,
        ids: {
            steve,
            kirill,
            dana,
            macbook,
            mini,
            androids,
            runner,
            desktop,
            cluster,
            billing,
            chief,
            memoryCloud,
            memoryCanvas,
            research,
            billingPage,
            qa,
            oncall,
            alice,
            acme,
            beta,
            atAcme,
            atBeta,
            launch,
            bug,
        },
    };
}

export interface HappyAgentMemoryFixtureChange {
    /** What happened, as the Blueprint's live specimen announces it. */
    readonly title: string;
    readonly apply: (server: Server, ids: Names) => void;
}

/** The changes the live specimen plays, in order: one of each kind the canvas must absorb. */
export const HAPPY_AGENT_MEMORY_TIMELINE: readonly HappyAgentMemoryFixtureChange[] = [
    {
        title: "A field changes: Acme moves to the Enterprise plan with 58 seats",
        apply: (server, ids) => {
            const researcher = server.agent(ids.research!);
            server.assert(
                ids.acme!,
                "crm/plan",
                "Enterprise",
                researcher,
                "Order form signed 24 Nov",
            );
            server.assert(ids.acme!, "crm/seats", 58, researcher, "Order form signed 24 Nov");
        },
    },
    {
        title: "Two nodes arrive: Bob Ruiz, and his assignment as security contact at Acme",
        apply: (server, ids) => {
            const researcher = server.agent(ids.research!);
            const bob = server.make("bob", "Person", "Bob Ruiz", ids.research!);
            ids.bob = bob;
            server.assert(
                bob,
                "crm/account_owner",
                { to: ids.steve! },
                researcher,
                "CRM export, row 15",
            );
            const atAcme = server.make(
                "bob_acme",
                "Assignment",
                "Bob · security contact at Acme",
                ids.research!,
            );
            ids.bobAtAcme = atAcme;
            server.assert(
                atAcme,
                "crm/contact",
                { to: bob },
                researcher,
                "Security questionnaire, page 1",
            );
            server.assert(
                atAcme,
                "crm/organization",
                { to: ids.acme! },
                researcher,
                "Security questionnaire, page 1",
            );
            server.assert(
                atAcme,
                "crm/role",
                "Security contact",
                researcher,
                "Security questionnaire, page 1",
            );
        },
    },
    {
        title: "A link appears between two nodes already there: Alice reported the blank PDF",
        apply: (server, ids) => {
            server.assert(
                ids.bug!,
                "eng/reported_by",
                { to: ids.alice! },
                server.agent(ids.qa!),
                "Support ticket 4411",
            );
        },
    },
    {
        title: "A session starts: Follow up with Beta",
        apply: (server, ids) => {
            const id = server.reflect("session", "followup", "Session", "Follow up with Beta");
            ids.followUp = id;
            server.assert(id, "core/status", "active");
            server.assert(id, "core/owner", { to: ids.dana! });
            server.assert(id, "core/computer", { to: ids.androids! });
            server.assert(id, "core/parent", { to: ids.research! });
        },
    },
    {
        title: "A session is renamed, and a note is added to Beta",
        apply: (server, ids) => {
            server.assert(ids.memoryCanvas!, "core/name", "Memory canvas: live layout");
            server.assert(
                ids.beta!,
                "core/note",
                "Trial ends 5 Dec. Alice wants SSO before they buy.",
                server.agent(ids.followUp ?? ids.research!),
                "Call with Alice, 26 Nov",
            );
        },
    },
    {
        title: "A reflected entity is disabled: build-runner-2 was deleted",
        apply: (server, ids) => server.disable(ids.runner!),
    },
    {
        title: "An agent disables an entity it made: the blank PDF is fixed",
        apply: (server, ids) => {
            server.assert(ids.bug!, "eng/state", "Fixed", server.agent(ids.qa!), "PR #219 merged");
            server.retract(ids.bug!, "eng/blocks");
            server.disable(ids.bug!);
        },
    },
    {
        title: "A link is retracted: the billing session no longer works in happy-desktop",
        apply: (server, ids) =>
            server.retract(ids.billingPage!, "core/repository", undefined, ids.desktop!),
    },
    {
        title: "A node leaves: the reader can no longer see Infra on-call",
        apply: (server, ids) => server.hide(ids.oncall!),
    },
];

export interface HappyAgentMemoryFixture {
    readonly graph: HappyAgentMemoryGraph;
    readonly ids: Readonly<Names>;
    /** One entity's own read, or `undefined` for an entity this server does not hold. */
    readonly detail: (entityId: string) => HappyAgentMemoryEntityDetail | undefined;
}

/** The fixture server after the first `step` changes of the timeline. */
export function happyAgentMemoryFixtureAt(step: number): HappyAgentMemoryFixture {
    const { server, ids } = serverCreate();
    for (const change of HAPPY_AGENT_MEMORY_TIMELINE.slice(0, step)) change.apply(server, ids);
    const graph = happyAgentMemoryGraphRead(server.graph());
    return {
        graph,
        ids,
        detail: (entityId) => {
            const answer = server.entity(entityId);
            return answer === undefined
                ? undefined
                : happyAgentMemoryEntityDetailRead(answer, graph.predicates);
        },
    };
}

/**
 * A larger graph in the same shape, for judging the canvas with a few hundred
 * nodes: sessions on computers in repositories, owned by people, and what
 * agents made of them. Its numbers come from a fixed sequence, never chance.
 */
export function happyAgentMemoryFixtureLarge(size: number): HappyAgentMemoryGraph {
    const server = new Server();
    for (const [name, type] of [
        ["core/name", "text"],
        ["core/type", "text"],
        ["core/owner", "entity"],
        ["core/computer", "entity"],
        ["core/repository", "entity"],
        ["core/parent", "entity"],
        ["core/origin", "entity"],
        ["work/about", "entity"],
    ] as const)
        server.predicate(name, type, name === "core/type" ? "many" : "one", "");
    let state = 20261128;
    const next = (below: number): number => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return Math.floor((state / 0x100000000) * below);
    };
    const users = Array.from({ length: Math.max(3, Math.round(size * 0.04)) }, (_, index) =>
        server.reflect("user", `u${String(index)}`, "User", `Person ${String(index + 1)}`),
    );
    const computers = Array.from({ length: Math.max(3, Math.round(size * 0.05)) }, (_, index) => {
        const id = server.reflect(
            "computer",
            `c${String(index)}`,
            "Computer",
            `computer-${String(index + 1)}`,
        );
        server.assert(id, "core/owner", { to: users[next(users.length)]! });
        return id;
    });
    const repositories = Array.from({ length: Math.max(3, Math.round(size * 0.06)) }, (_, index) =>
        server.reflect(
            "repository",
            `r${String(index)}`,
            "Repository",
            `repository-${String(index + 1)}`,
        ),
    );
    const sessions: string[] = [];
    for (let index = 0; index < Math.round(size * 0.3); index += 1) {
        const id = server.reflect(
            "session",
            `s${String(index)}`,
            "Session",
            `Session ${String(index + 1)}`,
        );
        server.assert(id, "core/owner", { to: users[next(users.length)]! });
        server.assert(id, "core/computer", { to: computers[next(computers.length)]! });
        if (next(10) < 6)
            server.assert(id, "core/repository", { to: repositories[next(repositories.length)]! });
        if (sessions.length > 0 && next(10) < 4)
            server.assert(id, "core/parent", { to: sessions[next(sessions.length)]! });
        sessions.push(id);
    }
    const made: string[] = [];
    while (server.entities.size < size) {
        const session = sessions[next(sessions.length)]!;
        const id = server.make(
            `m${String(made.length)}`,
            "Note",
            `Finding ${String(made.length + 1)}`,
            session,
        );
        const about =
            made.length > 0 && next(10) < 5
                ? made[next(made.length)]!
                : next(2) === 0
                  ? repositories[next(repositories.length)]!
                  : users[next(users.length)]!;
        server.assert(id, "work/about", { to: about }, server.agent(session));
        made.push(id);
    }
    return happyAgentMemoryGraphRead(server.graph());
}
