/**
 * Every word Happy shows comes from the `happy-desktop-i18n` catalog, and every
 * date and number is formatted in the window's language. These rules hold that
 * line in UI code:
 *
 * - `happy-i18n/no-raw-text`: no English in JSX text, in string children, or in
 *   string literals given to user-visible props (`label`, `title`,
 *   `placeholder`, `alt`, `aria-*`, and props named like them such as
 *   `confirmLabel` or `emptyDescription`). Read the words from `t()` instead.
 * - `happy-i18n/no-fixed-locale`: no locale named in code (`"en-US"`), and no
 *   `Intl` formatter or `toLocale*String` call without a locale, which would
 *   follow the operating system rather than the language the person chose.
 *   Pass `formatLocale()` or use the `happy-desktop-i18n` format helpers.
 * - `happy-i18n/no-module-scope-messages`: no `t()` or formatter from
 *   `happy-desktop-i18n` evaluated at module scope, where it would keep the
 *   language the module first loaded in. Make the constant a function.
 * - `happy-i18n/require-i18n-exception-reason`: a suppression of any of these
 *   targets one line and says why after `--`, for example a fixed machine
 *   format: `// eslint-disable-next-line happy-i18n/no-fixed-locale -- ISO dates in the log file name.`
 */

const MINIMUM_REASON_LENGTH = 12;
const I18N_RULE_PREFIX = "happy-i18n/";

/** Names that stay as they are in every language. */
const UNTRANSLATED = new Set([
    "Happy",
    "Happy Agent",
    "Happy CLI",
    "Happy Cloud",
    "Claude",
    "Claude Code",
    "Codex",
    "ChatGPT",
    "OpenAI",
    "Anthropic",
    "GitHub",
    "GitLab",
    "Google",
    "macOS",
    "Windows",
    "Linux",
    "GPT-Live",
]);

const VISIBLE_PROPS = new Set([
    "alt",
    "caption",
    "description",
    "detail",
    "heading",
    "hint",
    "label",
    "message",
    "note",
    "placeholder",
    "subtitle",
    "summary",
    "title",
    "tooltip",
]);

const VISIBLE_PROP_SUFFIX =
    /(?:Label|Title|Placeholder|Description|Caption|Hint|Tooltip|Message|Heading|Subtitle|Summary|Note|Text)$/u;

function visibleProp(name) {
    if (name.startsWith("aria-")) {
        return !/^aria-(?:controls|describedby|labelledby|owns|activedescendant|details|errormessage|flowto|hidden|live|relevant|atomic|busy|current|disabled|expanded|haspopup|invalid|modal|multiline|multiselectable|orientation|pressed|readonly|required|selected|sort|checked|level|posinset|setsize|valuemax|valuemin|valuenow|colcount|colindex|colspan|rowcount|rowindex|rowspan|autocomplete|keyshortcuts)$/u.test(
            name,
        );
    }
    return VISIBLE_PROPS.has(name) || VISIBLE_PROP_SUFFIX.test(name);
}

/** Text a person reads: at least two letters in a row, and not a name kept in every language. */
function readable(text) {
    const trimmed = text.trim();
    if (trimmed.length === 0) return false;
    if (UNTRANSLATED.has(trimmed)) return false;
    return /\p{L}{2}/u.test(trimmed);
}

function jsxAttributeName(node) {
    const name = node.name;
    if (name.type === "JSXNamespacedName") return `${name.namespace.name}:${name.name.name}`;
    return name.name;
}

/** The string literals an expression can evaluate to directly, through conditionals and fallbacks. */
function stringLeaves(node, out = []) {
    if (!node) return out;
    switch (node.type) {
        case "Literal":
            if (typeof node.value === "string") out.push({ node, text: node.value });
            break;
        case "StringLiteral":
            out.push({ node, text: node.value });
            break;
        case "TemplateLiteral":
            for (const quasi of node.quasis)
                out.push({ node: quasi, text: quasi.value.cooked ?? "" });
            break;
        case "ConditionalExpression":
            stringLeaves(node.consequent, out);
            stringLeaves(node.alternate, out);
            break;
        case "LogicalExpression":
            stringLeaves(node.left, out);
            stringLeaves(node.right, out);
            break;
        case "BinaryExpression":
            if (node.operator === "+") {
                stringLeaves(node.left, out);
                stringLeaves(node.right, out);
            }
            break;
        case "TSAsExpression":
        case "TSSatisfiesExpression":
        case "TSNonNullExpression":
        case "ParenthesizedExpression":
            stringLeaves(node.expression, out);
            break;
        default:
            break;
    }
    return out;
}

const noRawText = {
    meta: {
        type: "problem",
        docs: { description: "Require user-visible words in JSX to come from the i18n catalog." },
        messages: {
            text: "User-visible text {{text}} must come from the catalog: add it to happy-desktop-i18n and read it with t().",
            prop: "The `{{prop}}` prop shows {{text}} to the person: add it to happy-desktop-i18n and read it with t().",
        },
        schema: [],
    },
    create(context) {
        const quote = (text) => JSON.stringify(text.trim().slice(0, 40));
        function reportLeaves(expression, messageId, prop) {
            for (const leaf of stringLeaves(expression)) {
                if (readable(leaf.text))
                    context.report({
                        node: leaf.node,
                        messageId,
                        data: { text: quote(leaf.text), prop },
                    });
            }
        }
        return {
            JSXText(node) {
                if (readable(node.value))
                    context.report({ node, messageId: "text", data: { text: quote(node.value) } });
            },
            JSXExpressionContainer(node) {
                if (node.parent?.type === "JSXElement" || node.parent?.type === "JSXFragment")
                    reportLeaves(node.expression, "text", "");
            },
            JSXAttribute(node) {
                const name = jsxAttributeName(node);
                if (!visibleProp(name) || !node.value) return;
                const value =
                    node.value.type === "JSXExpressionContainer"
                        ? node.value.expression
                        : node.value;
                reportLeaves(value, "prop", name);
            },
        };
    },
};

const LOCALE_TAG = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/u;
const LOCALE_METHODS = new Set([
    "toLocaleString",
    "toLocaleDateString",
    "toLocaleTimeString",
    "toLocaleUpperCase",
    "toLocaleLowerCase",
    "localeCompare",
]);
/** Methods whose first argument is the locale; `localeCompare` takes it second. */
const LOCALE_ARGUMENT_INDEX = { localeCompare: 1 };
const FORMATTING_METHODS = new Set(["toLocaleString", "toLocaleDateString", "toLocaleTimeString"]);
const INTL_FORMATTERS = new Set([
    "Collator",
    "DateTimeFormat",
    "DisplayNames",
    "DurationFormat",
    "ListFormat",
    "NumberFormat",
    "PluralRules",
    "RelativeTimeFormat",
]);

function intlConstructor(callee) {
    return (
        callee?.type === "MemberExpression" &&
        callee.object.type === "Identifier" &&
        callee.object.name === "Intl" &&
        callee.property.type === "Identifier" &&
        INTL_FORMATTERS.has(callee.property.name)
    );
}

function absent(argument) {
    return (
        argument === undefined ||
        (argument.type === "Identifier" && argument.name === "undefined") ||
        (argument.type === "UnaryExpression" && argument.operator === "void")
    );
}

function literalLocale(argument) {
    if (!argument) return false;
    if (argument.type === "Literal" || argument.type === "StringLiteral")
        return typeof argument.value === "string" && LOCALE_TAG.test(argument.value);
    if (argument.type === "ArrayExpression")
        return argument.elements.some((element) => literalLocale(element));
    return false;
}

const noFixedLocale = {
    meta: {
        type: "problem",
        docs: { description: "Format dates and numbers in the window's language only." },
        messages: {
            fixed: "Do not name a locale in UI code; pass formatLocale() or use a happy-desktop-i18n format helper.",
            enUs: 'Do not hardcode "en-US"; pass formatLocale() or use a happy-desktop-i18n format helper.',
            missing:
                "Without a locale this follows the operating system, not the language the person chose; pass formatLocale() or use a happy-desktop-i18n format helper.",
        },
        schema: [],
    },
    create(context) {
        function checkCall(node, isNew) {
            const callee = node.callee;
            if (intlConstructor(callee)) {
                const locale = node.arguments[0];
                if (literalLocale(locale)) context.report({ node: locale, messageId: "fixed" });
                else if (absent(locale)) context.report({ node, messageId: "missing" });
                return;
            }
            if (isNew) return;
            if (callee?.type !== "MemberExpression" || callee.property.type !== "Identifier")
                return;
            const method = callee.property.name;
            if (!LOCALE_METHODS.has(method)) return;
            const locale = node.arguments[LOCALE_ARGUMENT_INDEX[method] ?? 0];
            if (literalLocale(locale)) context.report({ node: locale, messageId: "fixed" });
            else if (FORMATTING_METHODS.has(method) && absent(locale))
                context.report({ node, messageId: "missing" });
        }
        return {
            CallExpression(node) {
                checkCall(node, false);
            },
            NewExpression(node) {
                checkCall(node, true);
            },
            Literal(node) {
                if (node.value === "en-US") context.report({ node, messageId: "enUs" });
            },
            StringLiteral(node) {
                if (node.value === "en-US") context.report({ node, messageId: "enUs" });
            },
        };
    },
};

const MESSAGE_FUNCTIONS = new Set([
    "t",
    "formatLocale",
    "localeCurrent",
    "numberFormat",
    "dateTimeFormat",
    "relativeTimeFormat",
    "listFormat",
    "collator",
    "formatNumber",
    "formatCompactNumber",
    "formatPercent",
    "formatCurrency",
    "formatBytes",
    "formatDate",
    "formatTime",
    "formatRelativeTime",
    "formatList",
    "compareText",
]);

const FUNCTION_TYPES = new Set([
    "FunctionDeclaration",
    "FunctionExpression",
    "ArrowFunctionExpression",
    "ClassMethod",
    "ClassPrivateMethod",
    "ObjectMethod",
    "MethodDefinition",
    "PropertyDefinition",
    "ClassProperty",
]);

const noModuleScopeMessages = {
    meta: {
        type: "problem",
        docs: { description: "Read words and formatters when they are shown, not at module load." },
        messages: {
            moduleScope:
                "{{name}}() at module scope keeps the language the module loaded in. Call it inside the function that shows the words.",
        },
        schema: [],
    },
    create(context) {
        const imported = new Map();
        return {
            ImportDeclaration(node) {
                if (node.source.value !== "happy-desktop-i18n") return;
                for (const specifier of node.specifiers) {
                    if (
                        specifier.type === "ImportSpecifier" &&
                        MESSAGE_FUNCTIONS.has(specifier.imported.name ?? specifier.imported.value)
                    )
                        imported.set(
                            specifier.local.name,
                            specifier.imported.name ?? specifier.imported.value,
                        );
                }
            },
            CallExpression(node) {
                if (node.callee.type !== "Identifier" || !imported.has(node.callee.name)) return;
                for (let parent = node.parent; parent; parent = parent.parent) {
                    if (FUNCTION_TYPES.has(parent.type)) return;
                }
                context.report({
                    node,
                    messageId: "moduleScope",
                    data: { name: node.callee.name },
                });
            },
        };
    },
};

function ruleDisables(comment) {
    if (!comment.value.includes(I18N_RULE_PREFIX)) return undefined;
    const directive = /\beslint-disable(?<scope>-next-line|-line)?\b/u.exec(comment.value);
    if (!directive) return undefined;
    const separator = comment.value.indexOf("--");
    return {
        local: Boolean(directive.groups?.scope),
        reason: separator === -1 ? "" : comment.value.slice(separator + 2).trim(),
    };
}

const requireI18nExceptionReason = {
    meta: {
        type: "problem",
        docs: { description: "Require every i18n suppression to be local and to say why." },
        messages: {
            missingReason:
                "An i18n exception must include a concrete reason after `--` (at least {{minimum}} characters).",
            nonLocalException:
                "An i18n exception must target one line with `eslint-disable-next-line` or `eslint-disable-line`; block and file disables are forbidden.",
        },
        schema: [],
    },
    create(context) {
        const { sourceCode } = context;
        return {
            Program() {
                const comments = sourceCode.comments ?? sourceCode.getAllComments?.() ?? [];
                for (const comment of comments) {
                    const disable = ruleDisables(comment);
                    if (!disable) continue;
                    if (!disable.local)
                        context.report({ loc: comment.loc, messageId: "nonLocalException" });
                    else if (disable.reason.length < MINIMUM_REASON_LENGTH)
                        context.report({
                            loc: comment.loc,
                            messageId: "missingReason",
                            data: { minimum: MINIMUM_REASON_LENGTH },
                        });
                }
            },
        };
    },
};

export default {
    meta: { name: "happy-i18n" },
    rules: {
        "no-raw-text": noRawText,
        "no-fixed-locale": noFixedLocale,
        "no-module-scope-messages": noModuleScopeMessages,
        "require-i18n-exception-reason": requireI18nExceptionReason,
    },
};
