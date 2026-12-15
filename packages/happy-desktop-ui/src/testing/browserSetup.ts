// UI components use these icon fonts in the product stylesheet. Load their
// font faces for every isolated browser test before the renderer waits for fonts.
import "../styles/vector-icon.css";
import { themeFontPlatformSet } from "../themeFonts";

themeFontPlatformSet();
