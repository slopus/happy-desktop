import { t } from "happy-desktop-i18n";
import { useRef, useState } from "react";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { PopoverButton } from "../../PopoverButton";
import { QuestFindList } from "../quests/QuestFindList";
import { agentName, type HappyAgentClusterSecretRow } from "./HappyAgentClusterSecretSettings";

/** A bot or a task a secret may be given to, by its own agent's ID. */
export interface HappyAgentClusterSecretAgentChoice {
    readonly agentId: string;
    readonly name: string;
    readonly kind: "bot" | "task";
}

/** Who one secret may be given to, and giving and taking it; each rejects with the reason to show. */
export interface HappyAgentClusterSecretAgentsSource {
    /** The bots and tasks the reader may see, read each time the picker opens. */
    choicesRead(): Promise<readonly HappyAgentClusterSecretAgentChoice[]>;
    attach(agentId: string): Promise<void>;
    detach(agentId: string): Promise<void>;
}

type Choices =
    | { readonly kind: "loading" }
    | { readonly kind: "ready"; readonly choices: readonly HappyAgentClusterSecretAgentChoice[] }
    | { readonly kind: "failed"; readonly message: string };

function messageOf(reason: unknown): string {
    return reason instanceof Error ? reason.message : String(reason);
}

/**
 * The agents a secret is given to, each with a way to take it back, and a
 * searchable picker that gives it to another. Giving needs the reader to be
 * allowed to attach it, and taking back to use or manage it; the server decides
 * again and its refusal is shown.
 */
export function HappyAgentClusterSecretAgentsPanel(props: {
    readonly secret: HappyAgentClusterSecretRow;
    readonly source: HappyAgentClusterSecretAgentsSource;
    /** What having this secret lets an agent do. */
    readonly note?: string;
}) {
    const { secret, source } = props;
    const words = t().settingsAccess.secretAgents;
    const facts = t().settingsAccess.secretFacts;
    const [choices, setChoices] = useState<Choices>({ kind: "loading" });
    const [changing, setChanging] = useState<{
        readonly id: string;
        readonly kind: "attach" | "detach";
    }>();
    const [error, setError] = useState<{ readonly title: string; readonly message: string }>();
    /* Counts reads, so an older picker's answer never replaces a newer one's. */
    const reads = useRef(0);
    const granted = secret.reach.agents.filter((agent) => agent.via === "grant");
    const mayDetach = secret.access.use || secret.access.manage;
    const choicesRead = () => {
        const read = ++reads.current;
        setChoices({ kind: "loading" });
        void source.choicesRead().then(
            (next) => {
                if (reads.current === read) setChoices({ kind: "ready", choices: next });
            },
            (reason: unknown) => {
                if (reads.current === read)
                    setChoices({ kind: "failed", message: messageOf(reason) });
            },
        );
    };
    const change = (id: string, kind: "attach" | "detach") => {
        if (changing) return;
        setChanging({ id, kind });
        setError(undefined);
        void (kind === "attach" ? source.attach(id) : source.detach(id)).then(
            () => setChanging(undefined),
            (reason: unknown) => {
                setChanging(undefined);
                setError({
                    title: kind === "attach" ? words.notAttached : words.notDetached,
                    message: messageOf(reason),
                });
            },
        );
    };
    const offered = (choices.kind === "ready" ? choices.choices : []).filter(
        (choice) => !granted.some((agent) => agent.id === choice.agentId),
    );
    return (
        <Box
            className="happy-agent-cluster-secret-panel"
            data-happy-desktop-ui="happy-agent-cluster-secret-agents"
        >
            <span className="happy-agent-cluster-secret-form__label">{facts.agents}</span>
            {props.note ? (
                <span className="happy-agent-cluster-secret-form__hint">{props.note}</span>
            ) : null}
            {granted.map((agent) => (
                <Box className="happy-agent-cluster-secret-panel__row" key={agent.id}>
                    <span className="happy-agent-cluster-secret-panel__name">
                        {agentName(agent)}
                    </span>
                    {mayDetach ? (
                        <Button
                            aria-label={words.detachNamed({ name: agentName(agent) })}
                            disabled={changing !== undefined && changing.id !== agent.id}
                            loading={changing?.id === agent.id && changing.kind === "detach"}
                            onClick={() => change(agent.id, "detach")}
                            size="small"
                            variant="ghost"
                        >
                            {words.detach}
                        </Button>
                    ) : null}
                </Box>
            ))}
            {secret.reach.hidden > 0 ? (
                <span className="happy-agent-cluster-secret-form__hint">
                    {facts.hiddenGrants({ count: secret.reach.hidden })}
                </span>
            ) : granted.length === 0 ? (
                <span className="happy-agent-cluster-secret-form__hint">{facts.noneYet}</span>
            ) : null}
            {secret.access.attach ? (
                <Box className="happy-agent-cluster-secret-form__add">
                    <PopoverButton
                        label={words.attach}
                        onOpenChange={(open) => {
                            if (open) choicesRead();
                        }}
                        trigger={(open) => (
                            <Button
                                {...open}
                                disabled={changing !== undefined && changing.kind === "detach"}
                                icon="plus"
                                loading={changing?.kind === "attach"}
                                size="small"
                                variant="secondary"
                            >
                                {words.attach}
                            </Button>
                        )}
                        width={320}
                    >
                        {(close) => (
                            <QuestFindList
                                {...(choices.kind === "failed" ? { error: choices.message } : {})}
                                items={offered.map((choice) => ({
                                    id: choice.agentId,
                                    label: choice.name,
                                    detail: choice.kind === "bot" ? words.bot : words.task,
                                }))}
                                label={words.attach}
                                loading={choices.kind === "loading"}
                                noneLabel={words.noneFound}
                                onChoose={({ id }) => {
                                    close();
                                    change(id, "attach");
                                }}
                                placeholder={words.find}
                            />
                        )}
                    </PopoverButton>
                </Box>
            ) : null}
            {error ? (
                <Banner tone="danger" title={error.title}>
                    {error.message}
                </Banner>
            ) : null}
        </Box>
    );
}
