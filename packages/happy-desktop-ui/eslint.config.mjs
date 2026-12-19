import js from "@eslint/js";
import css from "@eslint/css";
import babelParser from "@babel/eslint-parser";
import { defineConfig, globalIgnores } from "eslint/config";
import jsxA11y from "eslint-plugin-jsx-a11y";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import layoutPolicy from "../../eslint/layout-policy.mjs";
import reactPolicy from "../../eslint/react-policy.mjs";
import themePolicy from "../../eslint/theme-policy.mjs";
import i18nPolicy from "../../eslint/i18n-policy.mjs";

const common = {
    plugins: { "happy-layout": layoutPolicy, "happy-react": reactPolicy },
    extends: [
        js.configs.recommended,
        react.configs.flat.recommended,
        react.configs.flat["jsx-runtime"],
        reactHooks.configs.flat["recommended-latest"],
        jsxA11y.flatConfigs.recommended,
    ],
    settings: { react: { version: "detect" } },
    rules: {
        "no-restricted-imports": [
            "error",
            {
                paths: [
                    {
                        name: "react",
                        importNames: ["useEffect"],
                        message:
                            "useEffect is not allowed in happy-desktop-ui. Use event handlers, derived render state, or a documented ref callback for imperative DOM work.",
                    },
                ],
            },
        ],
        "no-undef": "off",
        "no-unused-vars": "off",
        "no-restricted-syntax": [
            "error",
            {
                selector:
                    "CallExpression[callee.type='MemberExpression'][callee.property.name='useEffect']",
                message:
                    "useEffect is not allowed in happy-desktop-ui. Use event handlers, derived render state, or a documented ref callback for imperative DOM work.",
            },
        ],
        "react/prop-types": "off",
        "react-hooks/exhaustive-deps": "error",
        "happy-react/no-layout-effect": "error",
        "happy-react/require-react-exception-reason": "error",
        "jsx-a11y/no-autofocus": "off",
        "jsx-a11y/no-noninteractive-element-interactions": "off",
        "jsx-a11y/no-static-element-interactions": "off",
        "happy-layout/require-layout-exception-reason": "error",
        "happy-layout/scrollport-no-spacing": "error",
        "happy-layout/use-flex-layout": "error",
    },
};

function languageOptions(plugins) {
    return {
        parser: babelParser,
        globals: { ...globals.browser, ...globals.node },
        parserOptions: {
            requireConfigFile: false,
            babelOptions: {
                babelrc: false,
                configFile: false,
                parserOpts: { plugins },
            },
        },
    };
}

export default defineConfig(
    globalIgnores(["dist/**", "coverage/**"]),
    { ...common, files: ["**/*.ts"], languageOptions: languageOptions(["typescript"]) },
    {
        ...common,
        files: ["**/*.tsx"],
        languageOptions: languageOptions(["typescript", "jsx"]),
    },
    {
        files: ["src/**/*.css"],
        language: "css/css",
        languageOptions: { tolerant: true },
        plugins: { css, "happy-layout": layoutPolicy, "happy-theme": themePolicy },
        rules: {
            "happy-layout/require-layout-exception-reason": "error",
            "happy-layout/scrollport-no-spacing": "error",
            "happy-layout/use-flex-layout": "error",
            "happy-theme/no-direct-color": "error",
            "happy-theme/theme-color-variables-only": "error",
            "happy-theme/theme-color-variable-references-only": "error",
        },
    },
    {
        /* The workbench is held to the same colour and layout contract as the
           components it presents: it is where they are reviewed, so a private
           palette there is exactly as wrong as one in a component. Its drafting
           ink is mixed locally from theme roles, which the reference rule cannot
           follow through a custom property, so that one rule stays off here. */
        files: ["dev/**/*.css"],
        language: "css/css",
        languageOptions: { tolerant: true },
        plugins: { css, "happy-layout": layoutPolicy, "happy-theme": themePolicy },
        rules: {
            "happy-layout/require-layout-exception-reason": "error",
            "happy-layout/scrollport-no-spacing": "error",
            "happy-layout/use-flex-layout": "error",
            "happy-theme/no-direct-color": "error",
            "happy-theme/theme-color-variables-only": "error",
        },
    },
    {
        files: ["**/*.test.tsx"],
        rules: {
            "happy-layout/use-flex-layout": "off",
            "react-hooks/globals": "off",
            "react/no-children-prop": "off",
        },
    },
    {
        files: ["dev/**/*.{ts,tsx}"],
        rules: { "happy-layout/use-flex-layout": "off" },
    },
    {
        /* Every word shown comes from the happy-desktop-i18n catalog, and every
           date and number is formatted in the language the person chose. */
        files: ["src/**/*.{ts,tsx}"],
        ignores: ["src/**/*.test.{ts,tsx}", "src/testing/**", "src/fixtures/**"],
        plugins: { "happy-i18n": i18nPolicy },
        rules: {
            "happy-i18n/no-raw-text": "error",
            "happy-i18n/no-fixed-locale": "error",
            "happy-i18n/no-module-scope-messages": "error",
            "happy-i18n/require-i18n-exception-reason": "error",
        },
    },
);
