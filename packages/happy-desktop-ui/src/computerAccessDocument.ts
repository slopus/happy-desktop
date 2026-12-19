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
}

/** The host cancels this navigation. No form data goes to a server. */
export const computerAccessAction = "https://computer-access.invalid/decision";

function text(value: string): string {
    return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export function computerAccessDocument(props: ComputerAccessSheetProps): string {
    const context = props.privateTask
        ? "This request comes from a private task."
        : "This request is outside a private task.";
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
    <h1 id="title">Allow access to this computer?</h1>
    <p id="description">Agents on <strong>${text(props.server)}</strong> can run commands as you, read and change your files, and open network ports.</p>
    <fieldset class="scope"><legend>Where can agents use it?</legend>
      <div class="options">
        <label><input type="radio" name="scope" value="private" ${props.privateOnly ? "checked" : ""}>
          <span><strong>Private tasks only</strong><small>Only in private tasks you own.</small></span>
          ${props.teamServer ? "<span class='badge'>Recommended</span>" : ""}
        </label>
        <label><input type="radio" name="scope" value="anywhere" ${props.privateOnly ? "" : "checked"}>
          <span><strong>Anywhere on this server</strong><small>Includes shared tasks and bots.</small></span>
        </label>
      </div>
      <p class="context">${text(context)}${props.privateTask ? "" : '<span class="warning"> Private-only access will keep it blocked.</span>'}</p>
    </fieldset>
    <fieldset class="duration"><legend>How long?</legend>
      <div class="segments">
        <label><input type="radio" name="duration" value="1">1 hour</label>
        <label><input type="radio" name="duration" value="8" checked>8 hours</label>
        <label><input type="radio" name="duration" value="24">24 hours</label>
        <label><input type="radio" name="duration" value="always" aria-describedby="duration-note" ${props.persistent ? "" : "disabled"}>Forever</label>
      </div>
      <p class="context" id="duration-note">${props.persistent ? "You can revoke access in Happy → Computer access." : "Forever requires secure storage, which is unavailable on this computer."}</p>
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
