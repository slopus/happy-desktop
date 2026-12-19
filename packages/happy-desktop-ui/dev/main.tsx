import { createRoot } from "react-dom/client";
import { localeActivate, localeIs, localeLoad } from "happy-desktop-i18n";
import "./workbenchDocument.css";
import { Workbench } from "./Workbench";

// `?lang=ru` opens the Blueprint in one of the app's languages, for review and screenshots.
const language = new URLSearchParams(location.search).get("lang");
if (localeIs(language)) {
    await localeLoad(language);
    localeActivate(language, [language]);
}
createRoot(document.getElementById("root")!).render(<Workbench />);
