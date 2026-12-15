import {defineConfig, devices} from '@playwright/test';

const baseURL = 'http://127.0.0.1:5183';

export default defineConfig({
    testDir: 'tests/e2e',
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    use: {baseURL},
    webServer: {
        command: 'npm run dev -- --host 127.0.0.1 --port 5183 --strictPort',
        url: baseURL,
        reuseExistingServer: !process.env.CI,
    },
    projects: [
        {name: 'chromium', use: devices['Desktop Chrome']},
        {name: 'firefox', use: devices['Desktop Firefox']},
    ],
});
