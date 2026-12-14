import { useContext, type ReactNode } from "react";
import {
    WindowCoverHostContext,
    WindowOverlayHostContext,
    WindowOverlayRetainedContext,
} from "./WindowOverlay";

/**
 * C-356 SetupCover — a setup sequence that takes its connection's whole
 * surface, beside the connection rail.
 *
 * A server's setup is written where it belongs, inside that server's own
 * surface, and fills it: the rail stays visible and usable beside it, and a
 * connection kept out of sight hides its setup with it. Where the rail is
 * hidden, as for the first server, the surface is the whole window. A dialog
 * the sequence opens hangs on the shell's cover lane and dims the whole
 * window. Without a shell it fills whatever contains it.
 */
export function SetupCover(props: { readonly children: ReactNode }) {
    const lane = useContext(WindowCoverHostContext);
    const overlay = useContext(WindowOverlayHostContext);
    const retained = useContext(WindowOverlayRetainedContext);
    return (
        // What the setup opens of its own, such as a menu, hangs on the same
        // lane as its dialogs, and goes out of sight with its connection.
        <WindowOverlayHostContext value={lane ?? overlay}>
            <WindowOverlayRetainedContext value={retained || !!lane}>
                <div className="happy-setup-cover" data-happy-desktop-ui="setup-cover">
                    {props.children}
                </div>
            </WindowOverlayRetainedContext>
        </WindowOverlayHostContext>
    );
}
