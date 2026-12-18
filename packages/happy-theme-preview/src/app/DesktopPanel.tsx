import { AppShell } from "happy-desktop-ui/src/AppShell";
import { Button } from "happy-desktop-ui/src/Button";
import { CodeEditor } from "happy-desktop-ui/src/CodeEditor";
import { Composer } from "happy-desktop-ui/src/Composer";
import { DiffSnippet, type DiffLine } from "happy-desktop-ui/src/DiffSnippet";
import { FormRow } from "happy-desktop-ui/src/FormRow";
import { Message } from "happy-desktop-ui/src/Message";
import { PanelHeader } from "happy-desktop-ui/src/PanelHeader";
import { Sidebar } from "happy-desktop-ui/src/Sidebar";
import { Switch } from "happy-desktop-ui/src/Switch";
import { ThemeScope } from "happy-desktop-ui/src/ThemeScope";
import type { CSSProperties } from "react";
import type { Theme } from "../core/themeValidate";

const noop = () => {};

const agentReply = (
    name: string,
) => `Saved **${name}** to your library and switched Desktop to it. The [contrast report](#) is next to the preview.

\`\`\`ts
export const accent = theme.colors["text-link"] ?? "#2baccc";
\`\`\``;

const editorText = `// Code wears the code-* roles.
import { load } from "./theme";

export function accent(t: Theme) {
    const fallback = 0x2baccc;
    // A role the theme leaves out
    return t.colors.link ?? fallback;
}
`;

const diffLines: DiffLine[] = [
    { kind: "meta", text: "@@ -12,4 +12,5 @@ export const theme = {" },
    { kind: "context", number: 12, text: '  base: "dark",' },
    { kind: "del", number: 13, text: '  surface: "#212121",' },
    { kind: "add", number: 13, text: '  surface: "#282828",' },
    { kind: "add", number: 14, text: '  "text-link": "#d79921",' },
    { kind: "context", number: 15, text: '  text: "#ebdbb2",' },
];

/**
 * Desktop as it renders: the real `happy-desktop-ui` components inside a
 * `ThemeScope` of the theme's base with its colours declared as `--<role>`,
 * exactly as the app's Custom appearance does.
 */
export function DesktopPanel(props: { theme: Theme }) {
    return (
        <ThemeScope
            customTheme={{ base: props.theme.base, colors: props.theme.colors }}
            mode="custom"
        >
            <div
                className="desktop-window"
                data-panel="desktop"
                style={ownBubbleStyle(props.theme)}
            >
                <div className="desktop-window__shell">
                    <AppShell
                        sidebar={
                            <Sidebar
                                actions={[
                                    {
                                        id: "search",
                                        kind: "action",
                                        label: "Search",
                                        icon: "search",
                                    },
                                    {
                                        id: "inbox",
                                        kind: "action",
                                        label: "Inbox",
                                        icon: "inbox",
                                        badge: 3,
                                    },
                                ]}
                                activeItemId="harness"
                                onItemSelect={noop}
                                sections={[
                                    {
                                        id: "bots",
                                        label: "Bots",
                                        items: [
                                            {
                                                id: "chief",
                                                kind: "agent",
                                                label: "Chief of Staff",
                                                icon: "chat",
                                            },
                                            {
                                                id: "release",
                                                kind: "agent",
                                                label: "Release bot",
                                                icon: "package",
                                                status: "working",
                                            },
                                        ],
                                    },
                                    {
                                        id: "work",
                                        label: "Conversations",
                                        items: [
                                            {
                                                id: "harness",
                                                kind: "channel",
                                                label: "Theme preview harness",
                                                icon: "chat",
                                            },
                                            {
                                                id: "login",
                                                kind: "channel",
                                                label: "Fix login redirect",
                                                icon: "branch",
                                                changeStats: { added: 42, deleted: 7 },
                                            },
                                            {
                                                id: "notes",
                                                kind: "channel",
                                                label: "Weekly notes",
                                                icon: "doc",
                                                unread: true,
                                            },
                                            {
                                                id: "design",
                                                kind: "channel",
                                                label: "Design review",
                                                icon: "image",
                                            },
                                        ],
                                    },
                                ]}
                                title="Happy"
                            />
                        }
                    >
                        <div className="desktop-conversation">
                            <PanelHeader title="Theme preview harness" />
                            <div className="desktop-conversation__messages">
                                <Message
                                    author="You"
                                    body="Make me a theme and put it on Desktop."
                                    bodyFormat="plain"
                                    own
                                    time="9:41"
                                />
                                <Message
                                    agent
                                    author="Happy"
                                    body={agentReply(props.theme.name)}
                                    initials="H"
                                    time="9:42"
                                    tone="mint"
                                />
                            </div>
                            <div className="desktop-conversation__composer">
                                <Composer
                                    mentions={[]}
                                    onSend={noop}
                                    onValueChange={noop}
                                    placeholder="Message Happy…"
                                    value="Make the sidebar a little warmer"
                                />
                            </div>
                        </div>
                    </AppShell>
                </div>
                <div className="desktop-window__strip">
                    <div className="desktop-card">
                        <FormRow
                            control={
                                <Button size="small" variant="secondary">
                                    Change
                                </Button>
                            }
                            description={`${props.theme.name}, from your library`}
                            label="Theme"
                        />
                        <FormRow
                            control={<Switch checked onChange={noop} />}
                            label="Notifications"
                        />
                        <FormRow
                            control={<Switch checked={false} onChange={noop} />}
                            label="Compact sidebar"
                        />
                        <div className="desktop-card__actions">
                            <Button variant="secondary">Cancel</Button>
                            <Button variant="primary">Save theme</Button>
                        </div>
                    </div>
                    <div className="desktop-card desktop-card--code">
                        <CodeEditor name="src/accent.ts" readOnly value={editorText} />
                    </div>
                    <div className="desktop-card desktop-card--code">
                        <DiffSnippet
                            file="src/theme.ts"
                            lines={diffLines}
                            stats={{ added: 2, removed: 1 }}
                        />
                    </div>
                </div>
            </div>
        </ThemeScope>
    );
}

/**
 * Desktop's rule for the reader's own bubble (happy-desktop-ui `ThemeScope` on
 * the custom-themes-desktop branch): it paints from the messaging colours, and
 * a theme that sets `user-message-background` or `user-message-text` recolours
 * those too. Applied here until that ThemeScope reaches this branch.
 */
function ownBubbleStyle(theme: Theme): CSSProperties {
    const style: Record<string, string> = {};
    const background = theme.colors["user-message-background"];
    const text = theme.colors["user-message-text"];
    if (background) style["--happy-messaging-own-background"] = background;
    if (text) style["--happy-messaging-own-text"] = text;
    return style as CSSProperties;
}
