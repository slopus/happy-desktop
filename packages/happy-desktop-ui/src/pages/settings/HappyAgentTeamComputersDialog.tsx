import { useState } from "react";
import { Button } from "../../Button";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { PluginToolGroupGlyph } from "../plugins/PluginToolGroupGlyph";

/** The two kinds of computer, each a glyph on its own tile and a few plain words. */
const KINDS = [
    {
        id: "private",
        icon: "laptop-outline",
        tile: 2,
        title: "Private computers",
        description:
            "Yours, like the one you connected Happy Desktop on. Only your own agents can use them. Each agent asks you once, and the agents it creates come with it.",
    },
    {
        id: "team",
        icon: "people-outline",
        tile: 0,
        title: "Team computers",
        description:
            "Shared by the server and set up by admins. Any teammate's agents use them without asking.",
    },
] as const;

const ASK_NOTE = "Your Chief of Staff can help you set up a team computer.";

/**
 * What team and private computers are, in the plugin store's words and tiles,
 * opened from a `team_computers` button. Its one button writes a request into
 * the person's Chief of Staff draft and opens it; nothing is sent. Without
 * `onAsk` it only explains.
 */
export function HappyAgentTeamComputersDialog(props: {
    readonly onClose: () => void;
    /** Drafts the request in the Chief of Staff and opens it; rejects with why it couldn't. */
    readonly onAsk?: () => Promise<void>;
}) {
    const [asking, setAsking] = useState(false);
    const [error, setError] = useState<string>();
    const onAsk = props.onAsk;
    const ask = () => {
        if (!onAsk || asking) return;
        setAsking(true);
        setError(undefined);
        onAsk().then(
            () => {
                setAsking(false);
                props.onClose();
            },
            (refusal: unknown) => {
                setAsking(false);
                setError(
                    refusal instanceof Error
                        ? refusal.message
                        : "Chief of Staff couldn’t be opened.",
                );
            },
        );
    };
    return (
        <ModalOverlay onDismiss={props.onClose}>
            <Modal
                className="happy-team-computers"
                data-testid="happy-team-computers"
                {...(onAsk
                    ? {
                          footer: (
                              <Button loading={asking} onClick={ask} variant="primary">
                                  Ask Chief of Staff
                              </Button>
                          ),
                      }
                    : {})}
                onClose={props.onClose}
                size="medium"
                title="Private and team computers"
            >
                <div
                    className="happy-team-computers__kinds"
                    data-happy-desktop-ui="happy-team-computers"
                >
                    {KINDS.map((kind) => (
                        <section className="happy-team-computers__kind" key={kind.id}>
                            <PluginToolGroupGlyph icon={kind.icon} index={kind.tile} />
                            <div className="happy-team-computers__text">
                                <h3 className="happy-team-computers__title">{kind.title}</h3>
                                <p className="happy-team-computers__description">
                                    {kind.description}
                                </p>
                            </div>
                        </section>
                    ))}
                </div>
                {onAsk ? (
                    <p
                        className="happy-team-computers__note"
                        data-tone={error ? "danger" : undefined}
                        role={error ? "alert" : undefined}
                    >
                        {error ?? ASK_NOTE}
                    </p>
                ) : null}
            </Modal>
        </ModalOverlay>
    );
}
