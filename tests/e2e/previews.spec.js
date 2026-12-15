import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {expect, test} from '@playwright/test';
import {openTab} from './helpers.js';

const editing = page => page.getByLabel('Slideshow preview');
const exporting = page => page.getByRole('region', {name: 'Export'});
const settings = page => page.getByRole('form', {name: 'Panel settings'});
const shapeOf = async locator => {
    const {width, height} = await locator.boundingBox();
    return width / height;
};

test.beforeEach(async ({page}) => {
    await page.goto('/');
    await page.getByRole('button', {name: 'samples'}).click();
    await expect(editing(page)).toBeVisible();
});

test('trying a preview shape leaves the project alone, and the export’s shape sets both', async ({page}) => {
    const preview = page.getByLabel('Preview shape');
    await openTab(page, 'Export');
    await preview.selectOption('9:16');
    await expect.poll(() => shapeOf(editing(page))).toBeCloseTo(9 / 16, 1);
    const html = exporting(page).getByRole('region', {name: 'HTML', exact: true});
    await expect(html).toContainText('aspect-ratio: 16 / 9');
    await openTab(page, 'Panel');
    await settings(page).getByLabel('Loop', {exact: true}).uncheck();
    await openTab(page, 'Export');
    await expect(preview).toHaveValue('9:16');

    await exporting(page).getByLabel('Shape').selectOption('4:3');
    await expect(html).toContainText('aspect-ratio: 4 / 3');
    await expect(preview).toHaveValue('4:3');
    await expect.poll(() => shapeOf(editing(page))).toBeCloseTo(4 / 3, 1);
    await page.getByRole('button', {name: 'Undo'}).click();
    await expect(preview).toHaveValue('16:9');
});

test('the visitor preview has the settings the editing one leaves out', async ({page}) => {
    await openTab(page, 'Panel');
    const start = settings(page).getByLabel('Start index', {exact: true});
    await start.fill('1');
    await start.press('Enter');
    await settings(page).getByLabel('Shuffle', {exact: true}).check();
    await settings(page).getByLabel('Keyboard', {exact: true}).check();

    await page.getByRole('button', {name: 'Preview as a visitor'}).click();
    const dialog = page.getByRole('dialog', {name: 'Visitor preview'});
    const panel = dialog.locator('image-panel');
    const state = () => panel.evaluate(({currentIndex, shuffle, keyboard, playing}) => ({currentIndex, shuffle, keyboard, playing}));
    await expect.poll(state).toEqual({currentIndex: 1, shuffle: true, keyboard: true, playing: true});
    await expect(dialog.getByRole('button', {name: 'Close'})).toBeFocused();

    await panel.evaluate(element => element.goTo(0));
    await expect.poll(async () => (await state()).currentIndex).toBe(0);
    await dialog.getByRole('button', {name: 'Start again'}).click();
    await expect.poll(async () => (await state()).currentIndex).toBe(1);

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(page.locator('image-panel')).toHaveCount(1);
});

for (const scripted of [false, true])
{
    test(`inline HTML works in a page${scripted ? ', with a script for custom motion' : ', and shows the first image without JavaScript'}`, async ({page, browser, baseURL}, testInfo) => {
        await openTab(page, 'Panel');
        if (scripted) await settings(page).getByLabel('Motion', {exact: true}).selectOption('Pan left');
        await settings(page).getByLabel('Interval', {exact: true}).fill('5000');
        await settings(page).getByLabel('Interval', {exact: true}).press('Enter');
        await openTab(page, 'Export');
        await exporting(page).getByLabel('Image folder').fill('/samples');
        await exporting(page).getByLabel('Image folder').press('Enter');
        await exporting(page).getByText('Show the inline HTML').click();
        const html = await exporting(page).getByRole('region', {name: 'Inline HTML'}).textContent();
        expect(html.includes('.config =')).toBe(scripted);

        const script = await readFile(join(testInfo.config.rootDir, '../../node_modules/image-panel/dist/image-panel.esm.js'));
        for (const javaScriptEnabled of [true, false])
        {
            const context = await browser.newContext({baseURL, javaScriptEnabled});
            await context.route('https://cdn.jsdelivr.net/**', route => route.fulfill({
                body: script, contentType: 'text/javascript', headers: {'access-control-allow-origin': '*'},
            }));
            await context.route('**/site.html', route => route.fulfill({body: `<!doctype html><body>${html}`, contentType: 'text/html'}));
            const site = await context.newPage();
            await site.goto('/site.html');
            if (javaScriptEnabled)
            {
                const panel = site.locator('image-panel');
                const state = () => panel.evaluate(({interval, length, currentIndex, currentSlide, motion}) => (
                    {interval, length, currentIndex, alt: currentSlide?.alt, moves: typeof motion === 'object' && motion !== null}
                ));
                await expect.poll(state).toEqual({
                    interval: 5000, length: 2, currentIndex: 0, alt: 'A pale sun above violet hills', moves: scripted,
                });
                expect(await shapeOf(panel)).toBeCloseTo(16 / 9, 1);
            }
            else
            {
                await expect(site.locator('img').first()).toBeVisible();
                await expect(site.locator('img').nth(1)).toBeHidden();
                expect(await shapeOf(site.locator('img').first())).toBeCloseTo(16 / 9, 1);
            }
            await context.close();
        }
    });
}
