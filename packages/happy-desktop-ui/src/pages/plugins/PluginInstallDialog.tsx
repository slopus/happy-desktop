import { use, useRef, useState, type ReactNode } from "react";
import type { HappyAgentPlugin, HappyAgentPluginOwner } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { Button } from "../../Button";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { SetupActivityContext } from "../../SetupActivity";
import {
    PluginMark,
    pluginInstallAsks,
    pluginInstallOwner,
    usePluginAct,
} from "./pluginPresentation";

/** Each choice of whose a new installation is, in the order the dialog lists them. */
function owners(): readonly {
    readonly owner: HappyAgentPluginOwner;
    readonly label: string;
    readonly summary: string;
}[] {
    const words = t().content.plugins;
    return [
        { owner: "me", label: words.justForMe, summary: words.justForMeSummary },
        { owner: "team", label: words.forTheTeam, summary: words.forTheTeamSummary },
    ];
}

/**
 * Asks whose a new installation of a plugin is, for a plugin that lets the
 * installer choose: just theirs, or the whole team's. The plugin's own default
 * is chosen first; the team's is offered only to people who manage plugins.
 */
export function PluginInstallDialog(props: {
    readonly plugin: HappyAgentPlugin;
    /** Whether the reader may install the team's. */
    readonly manage: boolean;
    readonly pending: boolean;
    /** Why the install was refused, said in the dialog. */
    readonly error: string | undefined;
    readonly onClose: () => void;
    readonly onInstall: (owner: HappyAgentPluginOwner) => void;
}) {
    const [owner, setOwner] = useState(() => pluginInstallOwner(props.plugin, props.manage));
    const activity = use(SetupActivityContext);
    const opened = useRef(false);
    const close = () => {
        activity?.plugin("closed");
        props.onClose();
    };
    const words = t().content.plugins;
    return (
        <ModalOverlay onDismiss={close}>
            <Modal
                busy={props.pending}
                className="happy-plugin-install"
                data-testid="plugin-install-dialog"
                footer={
                    <>
                        <Button onClick={close} variant="ghost">
                            {t().common.action.cancel}
                        </Button>
                        <Button
                            loading={props.pending}
                            onClick={() => props.onInstall(owner)}
                            variant="primary"
                        >
                            {words.install}
                        </Button>
                    </>
                }
                leading={<PluginMark image={props.plugin.image} size="dialog" />}
                onClose={close}
                size="medium"
                title={words.installTitle({ name: props.plugin.name })}
            >
                <div
                    aria-label={words.whoFor}
                    className="happy-plugin-configure__methods"
                    data-stacked=""
                    ref={(node) => {
                        if (!node || opened.current) return;
                        opened.current = true;
                        activity?.plugin("install_opened");
                    }}
                    role="radiogroup"
                >
                    {owners().map((entry) => {
                        const locked = entry.owner === "team" && !props.manage;
                        return (
                            <button
                                aria-checked={entry.owner === owner}
                                className="happy-plugin-configure__method"
                                data-happy-desktop-ui="plugin-install-owner"
                                disabled={locked || props.pending}
                                key={entry.owner}
                                onClick={() => setOwner(entry.owner)}
                                role="radio"
                                type="button"
                            >
                                <span
                                    aria-hidden="true"
                                    className="happy-plugin-configure__radio"
                                />
                                <span className="happy-plugin-configure__method-text">
                                    <span className="happy-plugin-configure__method-name">
                                        {entry.label}
                                    </span>
                                    <span className="happy-plugin-configure__method-summary">
                                        {locked ? words.managersInstallForTeam : entry.summary}
                                    </span>
                                </span>
                            </button>
                        );
                    })}
                </div>
                {props.error ? (
                    <p className="happy-plugin-configure__error">{props.error}</p>
                ) : null}
            </Modal>
        </ModalOverlay>
    );
}

/**
 * Install for one plugin: straight away when the plugin decides whose it is,
 * else after the dialog asks. `dialog` is drawn wherever the button is.
 */
export function usePluginInstall(props: {
    /** Undefined for one the server stopped offering, which nobody installs. */
    readonly plugin: HappyAgentPlugin | undefined;
    readonly manage: boolean;
    /** Installs it, as the reader chose when they did. */
    readonly onInstall: (owner: HappyAgentPluginOwner | undefined) => Promise<unknown>;
}): {
    readonly pending: boolean;
    readonly error: string | undefined;
    press(): void;
    readonly dialog: ReactNode;
} {
    const act = usePluginAct();
    const [asking, setAsking] = useState(false);
    return {
        pending: act.pending,
        // The dialog says its own refusal.
        error: asking ? undefined : act.error,
        press() {
            if (!props.plugin) return;
            if (pluginInstallAsks(props.plugin)) {
                act.errorClear();
                setAsking(true);
            } else void act.run(() => props.onInstall(undefined));
        },
        dialog:
            asking && props.plugin ? (
                <PluginInstallDialog
                    error={act.error}
                    manage={props.manage}
                    onClose={() => {
                        setAsking(false);
                        act.errorClear();
                    }}
                    onInstall={(owner) =>
                        void act
                            .run(() => props.onInstall(owner))
                            .then((installed) => {
                                if (installed) setAsking(false);
                            })
                    }
                    pending={act.pending}
                    plugin={props.plugin}
                />
            ) : null,
    };
}
