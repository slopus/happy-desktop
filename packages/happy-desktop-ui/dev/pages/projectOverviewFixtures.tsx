import type { HappyAgentWidgetPage } from "happy-desktop-state";
import {
    HappyAgentProjectOverview,
    type HappyAgentProjectOverviewCard,
} from "../../src/pages/projectOverview/HappyAgentProjectOverview";

const noop = () => undefined;

const EDIT = { onPin: noop, onUnpin: noop, onResize: noop, onMove: noop } as const;

/** The words a project's coordinator keeps on its Overview. */
const TEXT =
    "Cutting checkout from five steps to three before the **14 January** release. " +
    "The new address form is being built, wallets wait for a list of countries, and the error messages are ready for review.\n\n" +
    "**Next:** Jonas and Maya agree on the order of the address and payment steps.";

const INK = "var(--text)";
const SOFT = "var(--text-secondary)";
const BLUE = "#3b82f6";

/** An app's `card.html` as its card runs it, with no server behind it. */
const face = (name: string, body: string): HappyAgentWidgetPage => {
    const text = `<!doctype html><style>
        body { display: flex; flex-direction: column; gap: 8px; margin: 0; height: 100vh;
            color: light-dark(#1b1f27, #f2f2f4); font: 12px/16px system-ui; font-variant-numeric: tabular-nums }
        .big { font-size: 28px; font-weight: 600; line-height: 36px }
        .soft { color: light-dark(#6b7280, #9a9aa2) }
        .row { display: flex; align-items: center; gap: 12px }
        .grow { flex: 1 }
        .track { display: flex; flex: 1; height: 8px; border-radius: 4px; background: light-dark(#e8e9ec, #35353b) }
        .track > i { border-radius: 4px; background: #3b82f6 }
        .tall .track { height: 32px }
        .fill { display: flex; flex: 1; flex-direction: column; justify-content: space-between }
    </style>${body}`;
    return {
        digest: name,
        ended: new AbortController().signal,
        get: () => text,
        subscribe: () => noop,
        request: () => Promise.resolve(new Response(null, { status: 404 })),
    };
};
const headline = (value: string, label: string) =>
    `<div><span class="big">${value}</span> <span class="soft">${label}</span></div>`;

const STEPS = [
    ["Basket", 100],
    ["Address", 62],
    ["Delivery", 57],
    ["Payment", 49],
    ["Done", 44],
] as const;

/** What an app would draw on its card: its numbers, not its controls. */
const funnel = (rows: number) =>
    `${headline("44%", "of baskets are paid")}<div class="fill${rows > 3 ? " tall" : ""}">${STEPS.slice(
        0,
        rows,
    )
        .map(
            ([name, share]) =>
                `<div class="row"><span class="soft" style="width:56px">${name}</span><span class="track"><i style="width:${String(share)}%"></i></span><span style="width:36px;text-align:right">${String(share)}%</span></div>`,
        )
        .join("")}</div>`;

const FACES: Readonly<Record<string, HappyAgentWidgetPage>> = {
    funnel: face("funnel", funnel(5)),
    page: face("page", funnel(3)),
    orders: face(
        "orders",
        `${headline("38", "test orders, 3 failed")}
        <div class="row"><span class="grow">Apple Pay, Berlin</span><span class="soft">Passed</span></div>
        <div class="row"><span class="grow">Card declined, Oslo</span><span style="color:#dc2626">Failed</span></div>`,
    ),
    launch: face(
        "launch",
        `${headline("7 of 11", "ready")}<div class="track" style="flex:none"><i style="width:64%;background:#22a06b"></i></div><span class="soft">Next: load test, refund flow</span>`,
    ),
};

const picture = (svg: string) => ({ url: `data:image/svg+xml,${encodeURIComponent(svg)}` });

const PROTOTYPE = picture(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 620 280"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#dbe7ff"/><stop offset="1" stop-color="#f3e4ff"/></linearGradient></defs><rect width="620" height="280" fill="url(#g)"/><g font-family="sans-serif"><rect x="70" y="36" width="300" height="300" rx="14" fill="#fff"/><text x="94" y="78" font-size="17" font-weight="600" fill="#1b1f27">Where should we send it?</text><rect x="94" y="96" width="252" height="40" rx="8" fill="#fff" stroke="#3b82f6" stroke-width="2"/><text x="108" y="121" font-size="14" fill="#1b1f27">12 Harbour</text><rect x="94" y="144" width="252" height="112" rx="8" fill="#f6f7f9"/><text x="108" y="171" font-size="13" fill="#1b1f27">12 Harbour Street, Cork</text><text x="108" y="203" font-size="13" fill="#5b6472">12 Harbour View, Galway</text><text x="108" y="235" font-size="13" fill="#5b6472">12 Harbour Road, Leith</text><rect x="410" y="70" width="150" height="96" rx="12" fill="#fff"/><text x="430" y="104" font-size="13" fill="#5b6472">Fields</text><text x="430" y="138" font-size="26" font-weight="600" fill="#1b1f27">9 to 1</text></g></svg>`,
);

const PHOTO = picture(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 140"><rect width="300" height="140" fill="#1f3a8a"/><g fill="#93b4ff"><rect x="28" y="28" width="26" height="112"/><rect x="74" y="62" width="26" height="78"/><rect x="120" y="70" width="26" height="70"/><rect x="166" y="82" width="26" height="58"/><rect x="212" y="90" width="26" height="50"/></g><path d="M41 22 87 56l46 8 46 12 46 8" fill="none" stroke="#fff" stroke-width="4"/></svg>`,
);

type ProjectOverviewShownCard = Extract<HappyAgentProjectOverviewCard, { state: "shown" }>;
const app = (
    id: string,
    size: HappyAgentProjectOverviewCard["size"],
    title: string,
    rest: Partial<ProjectOverviewShownCard> = {},
): HappyAgentProjectOverviewCard => ({
    id,
    size,
    state: "shown",
    title,
    type: "html",
    ...rest,
});

const overview = (
    text: string,
    cards: readonly HappyAgentProjectOverviewCard[],
    facts = { threads: 14, working: 2, people: 3 },
) => (
    <HappyAgentProjectOverview
        cards={cards}
        edit={EDIT}
        face={(id) => FACES[id]}
        facts={facts}
        onOpen={noop}
        text={text}
    />
);

/** A dashboard, a tool people enter data in, a checklist and a prototype. */
export const overviewWithApps = () =>
    overview(TEXT, [
        app("funnel", "large", "Checkout funnel"),
        app("orders", "small", "Test orders"),
        app("launch", "small", "Launch checklist", { type: "space" }),
        app("prototype", "wide", "Address form prototype", { cover: PROTOTYPE }),
        app("calls", "small", "Customer calls", {
            type: "space",
            summary:
                "Notes from nine calls about checkout, with what each person bought and where they hesitated.",
        }),
    ]);

/** Just made: what the project is, and nothing pinned. */
export const overviewWithoutApps = () => overview(TEXT, [], { threads: 4, working: 1, people: 3 });

/** One the reader may not open, one that is gone. */
export const overviewWithClosedCards = () =>
    overview(TEXT, [
        app("orders", "small", "Test orders"),
        { id: "private", size: "small", state: "no_access" },
        { id: "gone", size: "small", state: "deleted" },
        app("launch", "small", "Launch checklist", { type: "space" }),
    ]);

/** The three faces a card may have, best first. */
export const overviewFaces = () =>
    overview("One dashboard, three faces: its own small page, a picture, and its words.", [
        app("page", "small", "1. Its own small page"),
        app("cover", "small", "2. A picture", { cover: PHOTO }),
        app("words", "small", "3. Its words", {
            summary: "How many baskets get through each checkout step, day by day.",
        }),
    ]);

const FIELD = {
    display: "flex",
    alignItems: "center",
    height: 36,
    padding: "0 12px",
    border: "1px solid var(--divider)",
    borderRadius: 8,
    background: "var(--surface)",
} as const;

const ROWS = [
    ["Apple Pay", "Berlin", "Passed", "Maya"],
    ["Card declined", "Oslo", "Failed", "Jonas"],
    ["Two addresses", "Lyon", "Passed", "Jonas"],
    ["Guest checkout", "Porto", "Passed", "Priya"],
    ["Expired card", "Cork", "Failed", "Priya"],
    ["Gift message", "Graz", "Passed", "Maya"],
] as const;

/** The app "Test orders" at its full size: what people enter, then what they entered. */
export const overviewAppOpen = () => (
    <div
        style={{
            display: "flex",
            flex: "1 1 0",
            flexDirection: "column",
            gap: 24,
            padding: "72px 32px 32px",
            overflow: "auto",
            background: "var(--surface)",
            color: INK,
            fontSize: 13,
            lineHeight: "20px",
        }}
    >
        <span style={{ fontSize: 20, fontWeight: 600, lineHeight: "28px" }}>Test orders</span>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 12 }}>
            {[
                ["What was tried", "Refund after delivery", 2],
                ["City", "Turin", 1],
                ["Result", "Passed", 1],
            ].map(([label, value, grow]) => (
                <div
                    key={label}
                    style={{
                        display: "flex",
                        flex: `${String(grow)} 1 0`,
                        flexDirection: "column",
                        gap: 4,
                    }}
                >
                    <span style={{ color: SOFT, fontSize: 12 }}>{label}</span>
                    <span style={FIELD}>{value}</span>
                </div>
            ))}
            <span style={{ ...FIELD, border: 0, background: BLUE, color: "#fff", fontWeight: 600 }}>
                Add order
            </span>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
            {ROWS.map(([name, city, result, person]) => (
                <div
                    key={name}
                    style={{
                        display: "flex",
                        padding: "12px 0",
                        borderTop: "1px solid var(--divider)",
                    }}
                >
                    <span style={{ flex: "2 1 0" }}>{name}</span>
                    <span style={{ flex: "1 1 0", color: SOFT }}>{city}</span>
                    <span
                        style={{
                            flex: "1 1 0",
                            color: result === "Failed" ? "var(--status-error)" : SOFT,
                        }}
                    >
                        {result}
                    </span>
                    <span style={{ flex: "1 1 0", color: SOFT }}>{person}</span>
                </div>
            ))}
        </div>
    </div>
);
