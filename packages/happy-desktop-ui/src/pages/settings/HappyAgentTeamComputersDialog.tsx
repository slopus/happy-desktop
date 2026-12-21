import { t } from "happy-desktop-i18n";
import { useState } from "react";
import { Button } from "../../Button";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { PluginToolGroupGlyph } from "../plugins/PluginToolGroupGlyph";

/** The two kinds of computer, each a glyph on its own tile and a few plain words. */
function kinds() {
    const words = t().settingsAccess.teamComputers;
    return [
        {
            id: "private",
            icon: "laptop-outline",
            tile: 2,
            title: words.privateTitle,
            description: words.privateDescription,
        },
        {
            id: "team",
            icon: "people-outline",
            tile: 0,
            title: words.teamTitle,
            description: words.teamDescription,
        },
    ] as const;
}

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
    /** What this server calls its Chief of Staff; the generic name stands while unknown. */
    readonly chiefOfStaffName?: string;
}) {
    const words = t().settingsAccess.teamComputers;
    const chief = props.chiefOfStaffName ?? t().common.chiefOfStaff;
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
                setError(refusal instanceof Error ? refusal.message : words.askFailed({ chief }));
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
                                  {words.ask({ chief })}
                              </Button>
                          ),
                      }
                    : {})}
                onClose={props.onClose}
                size="medium"
                title={words.title}
            >
                <div
                    className="happy-team-computers__kinds"
                    data-happy-desktop-ui="happy-team-computers"
                >
                    {kinds().map((kind) => (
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
                        {error ?? words.askNote({ chief })}
                    </p>
                ) : null}
            </Modal>
        </ModalOverlay>
    );
}
