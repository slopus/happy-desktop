import { session, WebContentsView, type BrowserWindow, type Session } from "electron";
import {
    computerAccessAction,
    computerAccessDocument,
    type ComputerAccessSheetProps,
} from "happy-desktop-ui/computer-access";
import type { SupervisorDecision } from "./supervisorAccess";

const LATER = { kind: "later" } as const;
const HOUR = 60 * 60_000;
// A submission follows the input on the next navigation. Don't reuse old gestures.
const INPUT_WINDOW_MS = 1000;
let isolated: Session | undefined;

/** This partition never loads the app, shares its cookies or talks to a server. */
function sheetSession(): Session {
    if (isolated) return isolated;
    const restricted = session.fromPartition("happy-computer-access", { cache: false });
    restricted.setPermissionCheckHandler(() => false);
    restricted.setPermissionRequestHandler((_contents, _permission, answer) => answer(false));
    restricted.webRequest.onBeforeRequest((details, answer) =>
        answer({ cancel: !details.url.startsWith("data:") }),
    );
    isolated = restricted;
    return restricted;
}

/** Only accept the closed set of values the host offered, once, from this form. */
function decisionFor(address: string, persistent: boolean, hasTask: boolean): SupervisorDecision {
    const url = URL.parse(address);
    if (!url || url.href.split("?")[0] !== computerAccessAction || url.hash) return LATER;
    const fields = url.searchParams;
    if (fields.size !== 3) return LATER;
    const action = fields.get("action");
    const scope = fields.get("scope");
    const duration = fields.get("duration");
    // The form offers `task` only for a request that named one, and `private` only otherwise.
    const offered = hasTask ? scope === "task" || scope === "anywhere" : scope !== "task";
    if ((scope !== "private" && scope !== "anywhere" && scope !== "task") || !offered) return LATER;
    if (action === "deny") return { kind: "deny" };
    if (action !== "allow") return LATER;
    // The supervisor keeps a task request's approval, so it may last without secure storage.
    if ((persistent || hasTask) && duration === "always")
        return { kind: "allow", scope, expiresAt: null };
    if (duration !== "1" && duration !== "8" && duration !== "24") return LATER;
    return { kind: "allow", scope, expiresAt: Date.now() + Number(duration) * HOUR };
}

/** A native sibling above the app WebContents. It has no scripts, preload, or IPC bridge.
 * The host sees the original input and cancels form navigation before it can leave the view. */
export function supervisorAccessSheet(
    window: BrowserWindow,
    props: ComputerAccessSheetProps,
    signal: AbortSignal,
): Promise<SupervisorDecision> {
    if (window.isDestroyed() || signal.aborted) return Promise.resolve(LATER);
    const document = `data:text/html;charset=utf-8;base64,${Buffer.from(computerAccessDocument(props)).toString("base64")}`;
    const view = new WebContentsView({
        webPreferences: {
            session: sheetSession(),
            javascript: false,
            sandbox: true,
            contextIsolation: true,
            nodeIntegration: false,
            devTools: false,
            webviewTag: false,
            webSecurity: true,
            spellcheck: false,
            navigateOnDragDrop: false,
        },
    });
    const page = view.webContents;
    view.setBackgroundColor("#00000000");
    page.setWindowOpenHandler(() => ({ action: "deny" }));
    return new Promise<SupervisorDecision>((resolve) => {
        let finished = false;
        let attached = false;
        let leftDown = false;
        let activated = -Infinity;
        const fit = () => {
            const { width, height } = window.getContentBounds();
            view.setBounds({ x: 0, y: 0, width, height });
        };
        const cancel = () => finish(LATER);
        const finish = (choice: SupervisorDecision) => {
            if (finished) return;
            finished = true;
            signal.removeEventListener("abort", cancel);
            window.off("closed", cancel);
            window.off("resize", fit);
            if (attached && !window.isDestroyed()) {
                window.contentView.removeChildView(view);
                if (!window.webContents.isDestroyed()) window.webContents.focus();
            }
            if (!page.isDestroyed()) page.close();
            resolve(choice);
        };
        window.once("closed", cancel);
        signal.addEventListener("abort", cancel, { once: true });
        page.once("destroyed", cancel);
        page.once("render-process-gone", cancel);
        page.on("blur", () => {
            leftDown = false;
            activated = -Infinity;
        });
        page.on("before-mouse-event", (_event, mouse) => {
            if (mouse.type === "mouseDown") {
                activated = -Infinity;
                leftDown = mouse.button === "left";
            }
            if (mouse.type === "mouseUp") {
                if (leftDown && mouse.button === "left") activated = performance.now();
                leftDown = false;
            }
        });
        page.on("before-input-event", (event, input) => {
            if (input.key === "Escape") {
                event.preventDefault();
                cancel();
            } else if (input.key === "Enter" || input.key === " ") {
                if (input.isAutoRepeat) event.preventDefault();
                else activated = performance.now();
            }
        });
        page.on("will-navigate", (event) => {
            event.preventDefault();
            if (
                !attached ||
                finished ||
                signal.aborted ||
                !event.isMainFrame ||
                event.frame !== page.mainFrame ||
                event.initiator !== page.mainFrame ||
                page.getURL() !== document ||
                performance.now() - activated > INPUT_WINDOW_MS
            )
                return;
            finish(decisionFor(event.url, props.persistent, props.task !== undefined));
        });
        void page
            .loadURL(document)
            .then(() => {
                if (finished || window.isDestroyed() || signal.aborted || page.isDestroyed())
                    return cancel();
                window.contentView.addChildView(view);
                attached = true;
                fit();
                window.on("resize", fit);
                page.focus();
            })
            .catch(cancel);
    });
}
