package com.slopus.happy.ui.preview

import android.graphics.Bitmap
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onRoot
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.slopus.happy.agent.AgentFeed
import com.slopus.happy.agent.AgentLinkStatus
import com.slopus.happy.agent.Wire
import com.slopus.happy.chat.markdown.parseMarkdown
import com.slopus.happy.conversation.AgentInfo
import com.slopus.happy.conversation.ConversationRow
import com.slopus.happy.conversation.ConversationState
import com.slopus.happy.conversation.Delivery
import com.slopus.happy.conversation.Presentation
import com.slopus.happy.conversation.ToolUse
import com.slopus.happy.ui.PHONE
import com.slopus.happy.ui.connection.AgentAppearanceScreen
import com.slopus.happy.ui.connection.AgentHomeActions
import com.slopus.happy.ui.connection.AgentHomeLayoutTest
import com.slopus.happy.ui.connection.AgentHomeScreen
import com.slopus.happy.ui.connection.ThemeLibraryRows
import com.slopus.happy.ui.conversation.ConversationScreen
import com.slopus.happy.ui.conversation.ConversationScreenActions
import com.slopus.happy.ui.conversation.LocalNow
import com.slopus.happy.ui.home.AccountMenu
import com.slopus.happy.ui.home.AccountMenuEntry
import com.slopus.happy.ui.theme.CustomTheme
import com.slopus.happy.ui.theme.HappyTheme
import com.slopus.happy.ui.theme.ThemeLevel
import com.slopus.happy.ui.theme.ThemePreference
import com.slopus.happy.ui.theme.ThemeSettings
import kotlinx.serialization.json.Json
import org.junit.Assume.assumeTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File
import java.util.Locale
import java.util.TimeZone

/**
 * The references happy-theme-preview's Android panel is diffed against
 * (happy-desktop `packages/happy-theme-preview/references/android/`): home,
 * a conversation and Appearance, each in Light, Dark and the library theme
 * in HAPPY_THEME_FILE (gruvbox-dark.json). Fixed names, words and times;
 * written only when HAPPY_SHOTS_DIR is set. Not part of the app's suite.
 */
@RunWith(AndroidJUnit4::class)
@Config(qualifiers = PHONE)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class ThemePreviewShots {
    @get:Rule val rule = createComposeRule()
    private val dir = System.getenv("HAPPY_SHOTS_DIR")?.let(::File)

    private val custom: CustomTheme? = System.getenv("HAPPY_THEME_FILE")?.let { path ->
        ThemeSettings.theme(Json.parseToJsonElement(File(path).readText()))
    }

    @Before fun fixed() {
        TimeZone.setDefault(TimeZone.getTimeZone("UTC"))
        Locale.setDefault(Locale.US)
    }

    private fun shot(name: String, theme: String, content: @Composable () -> Unit) {
        assumeTrue(dir != null)
        dir!!.mkdirs()
        val library = if (theme == "custom") custom ?: error("HAPPY_THEME_FILE is not set") else null
        rule.setContent {
            HappyTheme(preference = if (theme == "dark") ThemePreference.Dark else ThemePreference.Light, custom = library) {
                CompositionLocalProvider(LocalNow provides { NOW }, content = content)
            }
        }
        rule.waitForIdle()
        rule.mainClock.advanceTimeBy(1_000)
        rule.waitForIdle()
        val bitmap = rule.onRoot().captureToImage().asAndroidBitmap()
        val suffix = if (theme == "custom") library!!.id else theme
        File(dir, "$name-$suffix.png").outputStream().use { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }
        // Geometry is the same in every theme: one layout dump per screen, for the mockup's numbers.
        if (theme == "light") File(dir, "$name.layout.json").writeText(layout(rule.onRoot(useUnmergedTree = true).fetchSemanticsNode()))
    }

    /** Every semantics node's bounds in the root (px), with its words, tag and description, as JSON lines in an array. */
    private fun layout(root: SemanticsNode): String {
        val lines = ArrayList<String>()
        fun quote(value: String) = "\"" + value.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", "\\n") + "\""
        fun walk(node: SemanticsNode, depth: Int) {
            val b = node.boundsInRoot
            val config = node.config
            val parts = mutableListOf("\"d\":$depth", "\"b\":[${b.left},${b.top},${b.right},${b.bottom}]")
            for ((key, value) in config) {
                if (key.name in SKIPPED) continue
                val shown = when (value) {
                    is List<*> -> value.joinToString(" ")
                    is androidx.compose.ui.text.AnnotatedString -> value.text
                    else -> value.toString()
                }
                parts += quote(key.name) + ":" + quote(shown.take(300))
            }
            config.getOrNull(androidx.compose.ui.semantics.SemanticsActions.GetTextLayoutResult)?.action?.let { get ->
                val results = mutableListOf<androidx.compose.ui.text.TextLayoutResult>()
                if (get(results)) results.firstOrNull()?.let { r ->
                    val style = r.layoutInput.style
                    parts += "\"font\":" + quote("${style.fontSize} ${style.lineHeight} ${style.fontWeight} ${style.letterSpacing} ${style.fontFamily} ${style.color}")
                    parts += "\"lines\":[" + (0 until r.lineCount).joinToString(",") { i ->
                        "[${r.getLineLeft(i)},${r.getLineTop(i)},${r.getLineRight(i)},${r.getLineBottom(i)},${r.getLineBaseline(i)}]"
                    } + "]"
                }
            }
            lines += "{" + parts.joinToString(",") + "}"
            for (child in node.children) walk(child, depth + 1)
        }
        walk(root, 0)
        return "[\n" + lines.joinToString(",\n") + "\n]\n"
    }

    // Home: two bots and five tasks, nothing running (no shimmer), one unread.
    private val home: @Composable () -> Unit = {
        val bootstrap = Wire.bootstrap(
            bots = listOf(
                Wire.bot("b1", "Chief of Staff", Wire.agent("ab1", updatedAt = NOW - 20 * 60_000)),
                Wire.bot("b2", "Release bot", Wire.agent("ab2", updatedAt = NOW - 3 * 3_600_000), orderKey = "2"),
            ),
            tasks = listOf(
                Wire.task("t1", "Theme preview harness", Wire.agent("at1", updatedAt = NOW - 60_000)),
                Wire.task("t2", "Fix login redirect", Wire.agent("at2", updatedAt = NOW - 2 * 60_000)),
                Wire.task("t3", "Weekly notes", Wire.agent("at3", unread = true, updatedAt = NOW - 3 * 60_000)),
                Wire.task("t4", "Design review", Wire.agent("at4", updatedAt = NOW - 4 * 60_000)),
                Wire.task("t5", "Quarterly planning", Wire.agent("at5", updatedAt = NOW - 5 * 60_000)),
            ),
            memberships = (1..5).map { Wire.membership("t$it", "$it") },
        )
        AgentHomeScreen(
            "Studio",
            AgentFeed.derive(AgentHomeLayoutTest.catalog(bootstrap)),
            AgentLinkStatus.Connected,
            AccountMenu(listOf(AccountMenuEntry("agent-connection-1", "Studio", agent = true, active = true))),
            AgentHomeActions({}, {}, {}, {}, {}, {}),
        )
    }

    // A conversation: the person's bubble, the agent's answer with a link and a code block, and an edit.
    private val conversation: @Composable () -> Unit = {
        val agent = AgentInfo("a1", "w1", null, "Theme preview harness", "idle", null, null, NOW - 3_600_000, NOW, 0, 0)
        val answer = "Saved the theme and switched to it. See the [contrast report](https://example.com/report).\n\n" +
            "```ts\nconst accent = theme.colors[\"text-link\"]\n// falls back to the base\n```"
        val ask = "Make me a theme and put it on my phone."
        val edit = ToolUse(
            "apply_patch", "completed",
            Presentation.FileDiff(
                listOf(
                    Presentation.FileDiff.File(
                        "src/theme.ts", "update", 2, 1,
                        listOf(
                            Presentation.FileDiff.Hunk(
                                3, 3,
                                listOf(
                                    Presentation.FileDiff.Line("context", "  base: \"dark\","),
                                    Presentation.FileDiff.Line("delete", "  surface: \"#212121\","),
                                    Presentation.FileDiff.Line("add", "  surface: \"#282828\","),
                                    Presentation.FileDiff.Line("add", "  \"text-link\": \"#d79921\","),
                                ),
                            ),
                        ),
                        language = "typescript",
                    ),
                ),
            ),
            id = "c1",
        )
        val rows = listOf(
            ConversationRow.User("u1:user", "u1", ask, parseMarkdown(ask), emptyList(), Delivery.Sent, createdAt = NOW - 120_000),
            ConversationRow.Text("a1", answer, parseMarkdown(answer)),
            ConversationRow.Tool("c1", "c1", edit),
        ).asReversed()
        ConversationScreen(ConversationState(created = true, loaded = true, rows = rows, agent = agent), ConversationScreenActions())
    }

    // Appearance with the server's saved themes listed under Adaptive, Light and Dark.
    private fun appearance(active: String?): @Composable () -> Unit = {
        val saved = listOfNotNull(custom) + listOf(
            CustomTheme("solarized-light", "Solarized Light", dark = false, emptyMap()),
            CustomTheme("paper", "Paper", dark = false, emptyMap()),
        ).filter { it.id != custom?.id }
        AgentAppearanceScreen(
            if (active == "dark") ThemePreference.Dark else ThemePreference.Light, {},
            projectsHidden = false, onProjectsHidden = {}, onBack = {},
            library = ThemeLibraryRows(saved, active = custom?.id?.takeIf { active == "custom" }, level = ThemeLevel.Default, onPick = {}, onOnlyThisDevice = {}),
        )
    }

    @Test fun homeLight() = shot("home", "light", home)
    @Test fun homeDark() = shot("home", "dark", home)
    @Test fun homeCustom() = shot("home", "custom", home)
    @Test fun conversationLight() = shot("conversation", "light", conversation)
    @Test fun conversationDark() = shot("conversation", "dark", conversation)
    @Test fun conversationCustom() = shot("conversation", "custom", conversation)
    @Test fun appearanceLight() = shot("appearance", "light", appearance("light"))
    @Test fun appearanceDark() = shot("appearance", "dark", appearance("dark"))
    @Test fun appearanceCustom() = shot("appearance", "custom", appearance("custom"))

    companion object {
        const val NOW = 1_755_400_000_000L
        private val SKIPPED = setOf("OnClick", "OnLongClick", "GetTextLayoutResult", "SetText", "SetTextSubstitution", "ShowTextSubstitution", "ClearTextSubstitution",
            "InsertTextAtCursor", "SetSelection", "CopyText", "CutText", "PasteText", "ScrollBy", "ScrollToIndex", "RequestFocus", "OnImeAction", "IndexForKey", "CustomActions",
            "ScrollByOffset", "PageUp", "PageDown", "PageLeft", "PageRight", "Expand", "Collapse", "Dismiss", "OnAutofillText", "GetScrollViewportLength", "CollectionInfo",
            "HorizontalScrollAxisRange", "VerticalScrollAxisRange", "SetProgress")
    }
}
