import { useState } from "react";
import { previewBuild, type PreviewInput } from "../core/previewInput";

/**
 * The standalone page's input: paste a theme, or a settings snapshot with
 * `ui.themes`, `ui.theme` and `ui.theme.overrides`, and render it.
 */
export function PastePanel(props: {
    maps: PreviewInput["maps"];
    onInput: (input: PreviewInput) => void;
}) {
    const [text, setText] = useState("");
    const [problems, setProblems] = useState<readonly string[]>([]);
    const render = () => {
        let document: unknown;
        try {
            document = JSON.parse(text);
        } catch (error) {
            setProblems([`Not JSON: ${(error as Error).message}`]);
            return;
        }
        // Pasted text is outside the owned stack: a snapshot is told apart by its setting keys.
        const isSettings =
            typeof document === "object" &&
            document !== null &&
            ("ui.themes" in document || "ui.theme" in document || "ui.theme.overrides" in document);
        const source = { document, source: "pasted" };
        const build = previewBuild(
            isSettings
                ? { settings: source, maps: props.maps }
                : { theme: source, maps: props.maps },
        );
        if (!build.ok) {
            setProblems(build.problems);
            return;
        }
        setProblems([]);
        props.onInput(build.input);
    };
    return (
        <div className="paste">
            <textarea
                aria-label="Theme or settings JSON"
                className="paste__text"
                onChange={(event) => setText(event.target.value)}
                placeholder='Paste a theme ({"id", "name", "base", "colors"}) or a settings snapshot ({"ui.themes", "ui.theme", "ui.theme.overrides"})'
                spellCheck={false}
                value={text}
            />
            <div className="paste__side">
                <button className="paste__button" onClick={render} type="button">
                    Render
                </button>
                {problems.map((problem) => (
                    <div className="paste__problem" key={problem}>
                        {problem}
                    </div>
                ))}
            </div>
        </div>
    );
}
