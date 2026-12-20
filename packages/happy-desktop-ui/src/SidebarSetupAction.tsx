import { t } from "happy-desktop-i18n";
import { useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { Button } from "./Button";
import { Ionicon } from "./vectorIcons/VectorIcon";
import { escapeLayerRegister } from "./escapeLayers";

export interface SidebarSetupActionProps {
    /** Whose setup it is, as the rail names the server. */
    readonly location: string;
    /** How many steps are still open. */
    readonly stepsLeft: number;
    /** Returns to setup at the first step still open. */
    onResume(): void;
    /**
     * Opens the card on the first render: the reader left setup a moment ago,
     * and this is where it went.
     */
    readonly defaultOpen?: boolean;
    /** The card was closed, so a later mount need not open it by itself. */
    onClose?(): void;
}

/**
 * C-355 SidebarSetupAction — setup left for later, as a temporary footer mark
 * sharing the update card's anchor and typography. It stays until the last
 * step is finished or skipped, and its card is the way back in.
 */
export function SidebarSetupAction(props: SidebarSetupActionProps) {
    const [open, setOpen] = useState(props.defaultOpen ?? false);
    const root = useRef<HTMLDivElement>(null);
    const close = () => {
        setOpen(false);
        props.onClose?.();
    };
    const dismiss = useEffectEvent(close);
    const left = t().shell.setupAction.stepsLeft({ count: props.stepsLeft });
    // eslint-disable-next-line happy-react/no-layout-effect -- the open popover owns a document-level outside-pointer listener and an Escape layer, with complete cleanup
    useLayoutEffect(() => {
        if (!open) return;
        const outside = (event: PointerEvent) => {
            if (event.target instanceof Node && !root.current?.contains(event.target)) dismiss();
        };
        document.addEventListener("pointerdown", outside, true);
        const escapeEnd = root.current
            ? escapeLayerRegister(root.current, "menu", () => dismiss())
            : undefined;
        return () => {
            document.removeEventListener("pointerdown", outside, true);
            escapeEnd?.();
        };
    }, [open]);
    return (
        <div
            className="happy-sidebar-update happy-sidebar-setup-action"
            data-happy-desktop-ui="sidebar-setup-action"
            data-open={open ? "" : undefined}
            ref={root}
        >
            <button
                aria-expanded={open}
                aria-haspopup="dialog"
                aria-label={t().shell.setupAction.finishNamed({ location: props.location, left })}
                aria-pressed={open}
                className="happy-sidebar-update__trigger"
                onClick={() => (open ? close() : setOpen(true))}
                type="button"
            >
                <Ionicon name="flag-outline" size={20} />
            </button>
            {open ? (
                <div
                    aria-label={t().shell.setupAction.panelLabel({ location: props.location })}
                    className="happy-sidebar-update__panel happy-sidebar-setup-action__panel"
                    role="dialog"
                >
                    <div className="happy-sidebar-update__main">
                        <span className="happy-sidebar-update__eyebrow" title={props.location}>
                            {t().shell.setupAction.setupFor({ location: props.location })}
                        </span>
                        <span className="happy-sidebar-update__assurance">
                            {t().shell.setupAction.saved}
                        </span>
                        <div className="happy-sidebar-setup-action__bottom">
                            <span className="happy-sidebar-update__state">{left}</span>
                            <Button onClick={props.onResume} size="small" variant="primary">
                                {t().shell.setupAction.finish}
                            </Button>
                        </div>
                    </div>
                </div>
            ) : null}
        </div>
    );
}
