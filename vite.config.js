import {svelte} from '@sveltejs/vite-plugin-svelte';
import {defineConfig} from 'vitest/config';

export default defineConfig({
    // Relative, as the built studio is in a folder of a bigger site
    base: './',
    plugins: [svelte()],
    // Off for the browser tests, as a file being touched, by a sync for example, would reload the page during one
    server: process.env.NO_WATCH ? {watch: null, hmr: false} : {},
    test: {include: ['tests/unit/**/*.test.js']},
});
