import {
    HappyAgentSpaceFrame,
    type HappyAgentSpaceFrameProps,
} from "../../src/pages/spaces/HappyAgentSpaceFrame";
import { ComponentPage, Specimen } from "../kit";

export const componentNumber = "C-398";

const file = (mimeType: string, text: string) => ({
    bytes: new TextEncoder().encode(text),
    mimeType,
});

// Both copies open the same app, with independent answers from their hosts.
const files = new Map([
    [
        "index.html",
        file(
            "text/html",
            `<!doctype html>
        <link rel="stylesheet" href="styles/page.css">
        <main>
            <h1>Where should we have lunch?</h1>
            <section aria-label="Lunch choices"></section>
            <output aria-live="polite"></output>
        </main>
        <script type="module" src="scripts/ballot.js"></script>`,
        ),
    ],
    [
        "styles/page.css",
        file(
            "text/css",
            `
        :root { color-scheme: var(--happy-host-color-scheme); color: var(--happy-host-text); font: 16px/24px var(--happy-host-font); }
        body { margin: 0; }
        main { display: flex; flex-direction: column; gap: 16px; padding: 24px; }
        h1 { margin: 0; font-size: 20px; line-height: 28px; }
        section { display: flex; flex-direction: column; gap: 8px; }
        button { display: flex; align-items: baseline; justify-content: space-between; padding: 10px 12px;
            font: inherit; color: inherit; background: transparent; cursor: pointer; border-radius: 6px;
            border: 1px solid var(--happy-host-border); }
        button:hover { background: var(--happy-host-surface); }
        button[aria-pressed=true] { color: var(--happy-host-accent); border-color: currentColor; }
        output { color: var(--happy-host-muted); font-size: 14px; }
    `,
        ),
    ],
    [
        "scripts/choices.js",
        file(
            "text/javascript",
            `export const choices = [["Pasta", 5], ["Sushi", 3], ["Tacos", 2]];`,
        ),
    ],
    [
        "scripts/ballot.js",
        file(
            "text/javascript",
            `
        import { choices } from "./choices.js";
        const entry = "/api/v1/kv/entry?key=lunch";
        const buttons = choices.map(([name]) => {
            const button = document.createElement("button");
            button.textContent = name;
            button.append(document.createElement("strong"));
            button.onclick = async () => render(await fetch(entry, {
                method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ value: name })
            }));
            document.querySelector("section").append(button);
            return button;
        });
        async function render(response) {
            const { entry } = await response.json();
            choices.forEach(([name, votes], i) => {
                const chosen = entry?.value === name;
                buttons[i].setAttribute("aria-pressed", String(chosen));
                buttons[i].lastChild.textContent = votes + Number(chosen);
            });
            document.querySelector("output").textContent = entry ? "11 votes · Your choice is " + entry.value + "." : "10 votes · Pick one place.";
        }
        await render(await fetch(entry));
    `,
        ),
    ],
]);

function ballot(value?: string): HappyAgentSpaceFrameProps["request"] {
    return async ({ path, body }) => {
        if (path !== "/api/v1/kv/entry?key=lunch") return new Response(null, { status: 404 });
        if (body) return Response.json({ entry: JSON.parse(new TextDecoder().decode(body)) });
        return Response.json({ entry: value ? { value } : null });
    };
}

export function HappyAgentSpaceFramePage() {
    return (
        <ComponentPage
            number={componentNumber}
            title="HappyAgentSpaceFrame"
            summary="Two independent copies of a Space. Pick a place in either poll, then change the appearance while the app is running."
        >
            <Specimen
                number="01"
                label="Before voting"
                detail="560 × 296 px · panel"
                stage="surface"
            >
                <div style={{ display: "flex", width: 560, height: 296 }}>
                    <HappyAgentSpaceFrame files={files} title="Team lunch" request={ballot()} />
                </div>
            </Specimen>
            <Specimen
                number="02"
                label="After voting"
                detail="360 × 296 px · narrow panel"
                stage="surface"
            >
                <div style={{ display: "flex", width: 360, height: 296 }}>
                    <HappyAgentSpaceFrame
                        files={files}
                        title="Studio lunch"
                        request={ballot("Sushi")}
                    />
                </div>
            </Specimen>
        </ComponentPage>
    );
}
