import { translation } from "../../message.js";
import type en from "../en/settingsAccess.js";

// @ts-expect-error Untranslated: filled in below.
export default translation<"de", typeof en>()({});
