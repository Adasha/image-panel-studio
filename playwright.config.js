import {defineConfig, devices} from '@playwright/test';

const baseURL = 'http://127.0.0.1:5183';

export default defineConfig({
    testDir: 'tests/e2e',
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    use: {baseURL},
    webServer: {
        // Vite only allows one dev server per project unless told otherwise, and one may be open already
        command: 'npm run dev -- --host 127.0.0.1 --port 5183 --strictPort --bypass-lock',
        env: {NO_WATCH: '1'},
        url: baseURL,
        reuseExistingServer: !process.env.CI,
    },
    projects: [
        {name: 'chromium', use: devices['Desktop Chrome']},
        {name: 'firefox', use: devices['Desktop Firefox']},
    ],
});
