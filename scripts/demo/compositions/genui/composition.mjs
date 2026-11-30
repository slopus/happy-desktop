/*
 * The Gen UI take: Kirill's desktop window is the stage, centred over a
 * narration band, on the README's photographic backdrop. His teammate's
 * phone rises beside it just before Kirill sends, sees the task arrive, and
 * tucks aside while the agent investigates. When the agent answers with its
 * native card and asks Steve by name, the phone comes forward: Steve opens
 * the task, sees the same card drawn natively, and taps a choice. The phone
 * tucks aside while the fix is made, and comes forward again as the second
 * card, the verified fix, lands on both screens. The cut eases back into its
 * first frame, so the homepage can loop it.
 *
 * Geometry is for the homepage player's 1618×1000 frame: the window is a
 * golden 1456×900 CSS-pixel take, tall enough for the diagnosis card whole
 * (the chat's column stops widening well before 1456, so the card does not
 * grow with it), drawn 1343×830 at rest. Forward, the window and the phone
 * stand where they stood in the team take.
 */
export default {
    id: "genui",
    title: "Gen UI: Kirill's desktop, and Steve's phone once the agent asks him",
    output: { width: 1618, height: 1000, fps: 60 },
    backdrop: { source: "../readme/backdrop.jpg", blur: 1.2 },
    captionBand: { centerY: 928 },
    desktop: {
        x: 138,
        y: 44,
        width: 1343,
        height: 830,
        cssWidth: 1456,
        cssRadius: 12,
        trafficLights: true,
        forward: { x: 34, y: 91, width: 1150 },
    },
    phone: {
        frame: "../../demos/core/assets/device/iphone-16-pro-black.png",
        alpha: "../../demos/core/assets/device/screen-alpha.png",
        screen: { x: 102, y: 100, width: 1206, height: 2622 },
        width: 360,
        left: 1222,
        bottom: 861,
        // Tucked: 24 px right of the window at rest, partly past the frame's edge.
        tucked: { width: 260, left: 1505, bottom: 861 },
        focusScale: 1,
        clearOfDesktop: false,
        label: "Your *teammate’s* phone",
        transition: { seconds: 0.7, easing: [0.22, 0.8, 0.24, 1] },
    },
    // Forward as the task reaches Steve, tucked while the agent investigates,
    // forward while he answers its card, tucked while the fix is made, and
    // forward again for the verified card on both screens.
    phoneStates: [
        { from: "phone-enter", state: "forward" },
        { from: "phone-tuck", state: "tucked" },
        { from: "phone-forward", state: "forward" },
        { from: "phone-tuck#2", state: "tucked" },
        { from: "verified", state: "forward" },
    ],
    staging: [
        "Steve's tap: his phone's UI-test driver taps the card's choice on the native app, which sends its message as Steve.",
        "Fix checkout N+1's worktree: the desktop asks Happy Core to watch a new worktree's Git state while it is still initializing, and the daemon refuses that request. Once the worktree is ready, the director sends the same watch request the desktop's renewal sends, through Kirill's own client. The subtask's edits are real Edit calls, and every count on its row is the daemon's own Git scan.",
        "The benchmark and test scripts are fixtures in the storefront repository: their numbers are written for the story and change with the shape of the code, not measured live.",
        "Kirill's and Steve's feeds, and the new subtask, are marked read as they update, so no unread badge interrupts the take.",
    ],
    cutFreezes: true,
    cutFreezesLongest: 0.5,
    pictures: {},
    split: { phonePart: ["phone-enter", "phone-tuck#2"] },
    loop: { seconds: 0.6 },
    captions: [
        { from: 0, text: "Pick any model, on the subscriptions you already have." },
        { from: "typing-started", text: "Describe the work and send." },
        { from: "sent", text: "Your teammate sees the new task right away." },
        { from: "working", text: "The agent works with real tools in your workspace." },
        { from: "card", text: "It answers in native UI, not a wall of text." },
        { from: "phone-forward", text: "Your teammate answers with one tap." },
        { from: "subtask", text: "The agent takes it from there." },
        { from: "verified", to: "settled", text: "Fixed and verified, on every screen." },
    ],
    poster: { seconds: 0 },
    hints: [],
    encode: { crf: 18, preset: "veryslow", audioBitrate: "96k", maximumBytes: 20_000_000 },
};
