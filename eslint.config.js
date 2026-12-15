import js from '@eslint/js';
import svelte from 'eslint-plugin-svelte';
import globals from 'globals';

export default [
    {ignores: ['dist/', 'test-results/', 'playwright-report/']},
    js.configs.recommended,
    ...svelte.configs.recommended,
    {
        files: ['src/**/*.{js,svelte}'],
        languageOptions: {globals: globals.browser},
    },
    {
        files: ['tests/**/*.js'],
        languageOptions: {globals: {...globals.browser, ...globals.node}},
    },
    {
        files: ['*.config.js'],
        languageOptions: {globals: globals.node},
    },
];
