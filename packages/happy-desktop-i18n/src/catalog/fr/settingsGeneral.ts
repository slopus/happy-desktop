import { translation } from "../../message.js";
import type en from "../en/settingsGeneral.js";

// @ts-expect-error Untranslated: filled in below.
export default translation<"fr", typeof en>()({});
