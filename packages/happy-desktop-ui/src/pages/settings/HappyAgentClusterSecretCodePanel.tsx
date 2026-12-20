import { t } from "happy-desktop-i18n";
import { useRef, useState, useSyncExternalStore } from "react";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { OneTimeCode } from "../../OneTimeCode";
import type { HappyAgentClusterSecretClock } from "./happyAgentClusterSecretExpiry";

/**
 * One 2FA code, with its times on the reader's clock: the application moves
 * them there from the cluster's, so the countdown ends when the cluster's
 * next code begins.
 */
export interface HappyAgentClusterSecretCode {
    readonly code: string;
    /** When it started working, in epoch milliseconds on the reader's clock. */
    readonly startedAt: number;
    /** When it stops working, on the reader's clock. */
    readonly expiresAt: number;
}

/** Where a 2FA secret's codes come from, and the clock their countdown reads. */
export interface HappyAgentClusterSecretCodeSource {
    readonly clock: HappyAgentClusterSecretClock;
    /** The current code; rejects with the reason to show. */
    read(): Promise<HappyAgentClusterSecretCode>;
    /** A code already read, shown on opening without a read, for fixtures. */
    readonly initial?: HappyAgentClusterSecretCode;
}

type CodeState =
    | { readonly kind: "hidden" }
    | { readonly kind: "reading" }
    | { readonly kind: "shown"; readonly code: HappyAgentClusterSecretCode }
    | { readonly kind: "failed"; readonly message: string };

/** A moment past a code's expiry, so the next read gets the next code. */
const NEXT_CODE_DELAY_MS = 150;

const clockStill = () => () => undefined;

/**
 * A 2FA secret's current code behind a Show code button. While shown it
 * counts down on the reader's clock and reads the next code when this one
 * expires; hidden or closed, it reads nothing.
 */
export function HappyAgentClusterSecretCodePanel(props: {
    readonly source: HappyAgentClusterSecretCodeSource;
    /** How many digits the codes have, for the placeholder while the first is read. */
    readonly digits: number;
}) {
    const [state, setState] = useState<CodeState>(
        props.source.initial ? { kind: "shown", code: props.source.initial } : { kind: "hidden" },
    );
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    /* Counts reads, so one answered after Hide or a newer read is dropped. */
    const generation = useRef(0);
    const words = t().settingsAccess.secretCode;
    const shown = state.kind === "shown";
    const now = useSyncExternalStore(
        shown ? props.source.clock.subscribe : clockStill,
        props.source.clock.get,
        props.source.clock.get,
    );
    const stop = () => {
        generation.current += 1;
        clearTimeout(timer.current);
        timer.current = undefined;
    };
    const read = (keepShown: boolean) => {
        stop();
        const current = generation.current;
        if (!keepShown) setState({ kind: "reading" });
        void Promise.resolve()
            .then(() => props.source.read())
            .then(
                (code) => {
                    if (generation.current !== current) return;
                    setState({ kind: "shown", code });
                    timer.current = setTimeout(
                        () => read(true),
                        Math.max(0, code.expiresAt - Date.now()) + NEXT_CODE_DELAY_MS,
                    );
                },
                (reason: unknown) => {
                    if (generation.current !== current) return;
                    setState({
                        kind: "failed",
                        message: reason instanceof Error ? reason.message : String(reason),
                    });
                },
            );
    };
    /* The next read stops with the panel. */
    const [rootRef] = useState(() => (element: HTMLDivElement | null) => {
        if (element === null) return undefined;
        return () => {
            generation.current += 1;
            clearTimeout(timer.current);
        };
    });
    return (
        <div
            className="happy-box happy-agent-cluster-secret-code"
            data-happy-desktop-ui="happy-agent-cluster-secret-code"
            data-state={state.kind}
            ref={rootRef}
        >
            <Box className="happy-agent-cluster-secret-code__head">
                <span className="happy-agent-cluster-secret-form__label">{words.title}</span>
                {shown ? (
                    <Button
                        onClick={() => {
                            stop();
                            setState({ kind: "hidden" });
                        }}
                        size="small"
                        variant="ghost"
                    >
                        {words.hide}
                    </Button>
                ) : null}
            </Box>
            {state.kind === "shown" ? (
                <OneTimeCode
                    code={state.code.code}
                    copyLabel={words.copy}
                    expiresAt={state.code.expiresAt}
                    now={now}
                    startedAt={state.code.startedAt}
                />
            ) : (
                <Box className="happy-agent-cluster-secret-code__hidden">
                    <span
                        aria-hidden="true"
                        className="happy-agent-cluster-secret-code__placeholder"
                    >
                        {"•".repeat(props.digits)}
                    </span>
                    <Button
                        icon="eye"
                        loading={state.kind === "reading"}
                        onClick={() => read(false)}
                        size="small"
                        variant="secondary"
                    >
                        {words.show}
                    </Button>
                </Box>
            )}
            {state.kind === "failed" ? (
                <Banner tone="danger" title={words.failed}>
                    {state.message}
                </Banner>
            ) : null}
        </div>
    );
}
