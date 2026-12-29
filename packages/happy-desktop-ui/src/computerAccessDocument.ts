import figtree from "@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2?inline";
import logo from "./assets/brand/logo-black.png?inline";
import theme from "./theme.css?raw";
import scrollbars from "./styles/scrollbar.css?raw";
import sheet from "./styles/computerAccessSheet.css?raw";

/** A form in an isolated document. This component needs no JavaScript or preload. */
export interface ComputerAccessSheetProps {
    readonly dark: boolean;
    readonly server: string;
    readonly privateTask: boolean;
    readonly teamServer: boolean;
    readonly privateOnly: boolean;
    readonly persistent: boolean;
    readonly deadline: string;
    /** The task that asks, when the computer can approve one task alone. */
    readonly task?: { readonly name: string; readonly aiAccountSetup?: boolean };
}

/** The host cancels this navigation. No form data goes to a server. */
export const computerAccessAction = "https://computer-access.invalid/decision";

function text(value: string): string {
    return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

/** Per task: this one, or every task. Without a task: private tasks, or anywhere. */
function scopeOptions(props: ComputerAccessSheetProps): string {
    const badge = props.teamServer ? "<span class='badge'>Recommended</span>" : "";
    const option = (value: string, checked: boolean, title: string, detail: string, extra = "") =>
        `<label><input type="radio" name="scope" value="${value}" ${checked ? "checked" : ""}>
          <span><strong>${title}</strong><small>${detail}</small></span>${extra}
        </label>`;
    if (props.task) {
        const setup = props.task.aiAccountSetup;
        return (
            option(
                "task",
                true,
                setup ? "This setup only" : "This task only",
                "Other tasks ask you again.",
                badge,
            ) +
            option(
                "anywhere",
                false,
                "All tasks on this server",
                setup
                    ? "Includes bots and tasks other members can use."
                    : "Includes shared tasks and bots.",
            )
        );
    }
    return (
        option(
            "private",
            props.privateOnly,
            "Private tasks only",
            "Only in private tasks you own.",
            badge,
        ) +
        option(
            "anywhere",
            !props.privateOnly,
            "Anywhere on this server",
            "Includes shared tasks and bots.",
        )
    );
}

function scopeContext(props: ComputerAccessSheetProps): string {
    if (props.task?.aiAccountSetup) return "";
    const context = props.task
        ? props.privateTask
            ? "It is a private task: only you use its agents."
            : "It is a shared task: other members can use its agents too."
        : props.privateTask
          ? "This request comes from a private task."
          : "This request is outside a private task.";
    const warning =
        !props.task && !props.privateTask
            ? '<span class="warning"> Private-only access will keep it blocked.</span>'
            : "";
    return `<p class="context">${text(context)}${warning}</p>`;
}

export function computerAccessDocument(props: ComputerAccessSheetProps): string {
    const setup = props.task?.aiAccountSetup;
    const kind = props.privateTask ? "a private task" : "a shared task";
    // The supervisor keeps a task's approval, so Forever needs no secure storage then.
    const forever = props.persistent || props.task !== undefined;
    const who = setup
        ? `Happy wants to search this computer for AI accounts and git sign-ins and import only the ones you select to the <strong>${text(props.server)}</strong> server. This access lets Happy run commands as you, read and change your files, and open network ports.`
        : props.task
          ? `The task <strong>${text(props.task.name)}</strong>, ${kind} on <strong>${text(props.server)}</strong>, wants to run commands as you, read and change your files, and open network ports.`
          : `Agents on <strong>${text(props.server)}</strong> can run commands as you, read and change your files, and open network ports.`;
    return `<!doctype html>
<html lang="en" class="${props.dark ? "happy-theme-dark" : "happy-theme-light"}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; style-src 'unsafe-inline'; font-src data:; img-src data:; form-action ${computerAccessAction}">
<title>Computer access</title><style>
${theme}
${scrollbars}
@font-face{font-family:Sheet;src:url('${figtree}') format('woff2');font-weight:300 900;font-display:block}
header .brand{mask: url('${logo}') center / contain no-repeat}
${sheet}
</style></head><body>
<form role="dialog" aria-modal="true" aria-labelledby="title" aria-describedby="description" autocomplete="off" action="${computerAccessAction}" method="get">
  <header><span class="brand" aria-hidden="true"></span>Computer access<small>Respond by ${text(props.deadline)}</small></header>
  <main><div class="content">
    <h1 id="title">${setup ? "Allow access for AI and git setup?" : "Allow access to this computer?"}</h1>
    <p id="description">${who}</p>
    <fieldset class="scope"><legend>${setup ? "What can use this computer?" : "Where can agents use it?"}</legend>
      <div class="options">
        ${scopeOptions(props)}
      </div>
      ${scopeContext(props)}
    </fieldset>
    <fieldset class="duration"><legend>How long?</legend>
      <div class="segments">
        <label><input type="radio" name="duration" value="1">1 hour</label>
        <label><input type="radio" name="duration" value="8" checked>8 hours</label>
        <label><input type="radio" name="duration" value="24">24 hours</label>
        <label><input type="radio" name="duration" value="always" aria-describedby="duration-note" ${forever ? "" : "disabled"}>Forever</label>
      </div>
      <p class="context" id="duration-note">${forever ? "You can revoke access in Happy → Computer access." : "Forever requires secure storage, which is unavailable on this computer."}</p>
    </fieldset>
  </div></main>
  <footer>
    <button type="submit" name="action" value="later" autofocus>Not now</button>
    <button type="submit" name="action" value="allow" class="allow">
      <span data-time="1">Allow for 1 hour</span><span data-time="8">Allow for 8 hours</span>
      <span data-time="24">Allow for 24 hours</span><span data-time="always">Allow forever</span>
    </button>
    <button type="submit" name="action" value="deny" class="deny">Deny forever</button>
  </footer>
</form></body></html>`;
}
