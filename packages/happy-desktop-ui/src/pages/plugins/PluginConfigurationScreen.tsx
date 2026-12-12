import type { HappyAgentPluginInstallation } from "happy-desktop-state";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { genUiRenderParse, type GenUiActionType } from "../../genUi/genUiRender";
import { GenUiRenderView } from "../../genUi/GenUiRenderView";
import { usePluginAct } from "./pluginPresentation";

export interface PluginConfigurationScreenProps {
    /** An installation that is configuring; any other draws nothing. */
    readonly installation: HappyAgentPluginInstallation;
    /** Answers the screen with the element pressed; rejects with the reason to show. */
    readonly onSubmit: (
        installationId: string,
        elementKey: string,
        values: ReadonlyMap<string, string>,
    ) => Promise<unknown>;
    /** Ends the configuration without an answer; rejects with the reason to show. */
    readonly onCancel: (installationId: string) => Promise<unknown>;
    /** Drawn inside a frame of the host's, such as a dialog or a card: the screen's own card drops its frame. */
    readonly bare?: boolean;
}

/** Only here does a `tool` action run, and only as the screen's answer. */
const ACTIONS: ReadonlySet<GenUiActionType> = new Set(["tool"]);
/* A plugin's screen names no files; a picture it did name keeps its placeholder. */
const NO_FILE = () => "data:,";

/**
 * PluginConfigurationScreen — what an installation's plugin asks before its
 * tools turn on, such as which account to connect: the plugin's Gen UI screen,
 * why the last answer did not work above it, and the way out under it.
 * Pressing an element whose action is `tool` answers the screen with its key;
 * the tool itself never runs. While an answer is carried out every control is
 * held and the element pressed draws working.
 */
export function PluginConfigurationScreen(props: PluginConfigurationScreenProps) {
    const { installation } = props;
    const submit = usePluginAct();
    const cancel = usePluginAct();
    const configuration = installation.configuration;
    const status = installation.status;
    if (
        status !== "configurationNeeded" &&
        status !== "submitting" &&
        status !== "configurationFailed"
    )
        return null;
    const submitting = status === "submitting";
    const failed = status === "configurationFailed";
    const error = submit.error ?? cancel.error ?? configuration?.error ?? null;
    const document = genUiRenderParse(configuration?.screen ?? null);
    return (
        <div
            className="happy-plugin-configuration"
            data-happy-desktop-ui="plugin-configuration-screen"
            data-status={status}
        >
            {error !== null ? (
                <Banner tone="danger" title={failed ? "Setup failed" : "That didn't work"}>
                    {error}
                </Banner>
            ) : null}
            {document.root || document.fallback !== undefined ? (
                <GenUiRenderView
                    actionsSupported={ACTIONS}
                    {...(props.bare ? { bare: true } : {})}
                    document={document}
                    fileUrl={NO_FILE}
                    onAction={async (elementKey, action) => {
                        if (action.type !== "tool") return;
                        cancel.errorClear();
                        const sent = await submit.run(() =>
                            props.onSubmit(installation.id, elementKey, new Map()),
                        );
                        // Let the control go undone when the answer was refused.
                        if (!sent) throw new Error("refused");
                    }}
                    {...(submitting
                        ? {
                              pending: {
                                  elementKey: configuration?.submission?.element ?? null,
                              },
                          }
                        : {})}
                />
            ) : (
                <p className="happy-plugin-configuration__note">Reading what it needs…</p>
            )}
            <div className="happy-plugin-configuration__foot">
                <p className="happy-plugin-configuration__note" role="status">
                    {submitting
                        ? "Connecting. This takes a moment."
                        : "Its tools turn on once this is done."}
                </p>
                <Button
                    disabled={submitting || submit.pending}
                    loading={cancel.pending}
                    onClick={() => {
                        submit.errorClear();
                        void cancel.run(() => props.onCancel(installation.id));
                    }}
                    size="small"
                    variant="secondary"
                >
                    Cancel setup
                </Button>
            </div>
        </div>
    );
}
