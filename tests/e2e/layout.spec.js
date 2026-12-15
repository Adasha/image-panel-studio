import {expect, test} from '@playwright/test';
import {openTab} from './helpers.js';

const svg = index => ({
    name: `${index}.svg`,
    mimeType: 'image/svg+xml',
    buffer: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="30" height="20"><text>${index}</text></svg>`),
});
const names = page => page.getByRole('list', {name: 'Slides'}).locator('.name');
const addFiles = (page, files) => page.getByRole('region', {name: 'Add images'}).locator('input[type="file"]').setInputFiles(files);

test.beforeEach(async ({page}) => {
    await page.goto('/');
    await expect(page.getByRole('heading', {name: 'image-panel studio'})).toBeVisible();
});

test('the logo at the top links to the lab', async ({page}) => {
    const link = page.getByRole('banner').getByRole('link', {name: 'adasha lab'});
    await expect(link).toHaveAttribute('href', 'https://lab.adasha.com/');
    expect((await link.boundingBox()).y).toBeLessThan((await page.getByRole('heading', {level: 1}).boundingBox()).y);
});

test('tabs work with the keyboard, and say what is missing before there are images', async ({page}) => {
    const tab = name => page.getByRole('tab', {name, exact: true});
    await expect(page.getByText('settings appear here')).toBeVisible();
    await tab('Slide').press('ArrowRight');
    await expect(tab('Panel')).toBeFocused();
    await expect(page.getByRole('tabpanel', {name: 'Panel'})).toBeVisible();
    await page.keyboard.press('End');
    await expect(page.getByText('can be exported once')).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect(tab('Slide')).toHaveAttribute('aria-selected', 'true');
});

test('choosing a slide shows its settings, with the same groups open', async ({page}) => {
    await addFiles(page, [svg(1), svg(2)]);
    const form = page.getByRole('form', {name: 'Slide settings'});
    await expect(form.getByLabel('Srcset')).toBeHidden();
    await form.getByText('Advanced').click();
    await form.getByText('Details', {exact: true}).click();
    await openTab(page, 'Panel');
    await page.getByRole('button', {name: 'Show 2.svg'}).click();
    await expect(page.getByRole('heading', {level: 2, name: '2.svg'})).toBeVisible();
    await expect(form.getByLabel('Srcset')).toBeVisible();
    await expect(form.getByLabel('Alt text', {exact: true})).toBeHidden();
});

test('columns scroll on their own, and follow a dragged slide', async ({page}) => {
    await addFiles(page, Array.from({length: 20}, (_, index) => svg(index + 1)));
    await expect(names(page)).toHaveCount(20);
    const column = page.getByRole('region', {name: 'Slides'});
    const pageScrolls = () => page.evaluate(() => document.scrollingElement.scrollHeight > innerHeight);
    expect(await pageScrolls()).toBe(false);
    expect(await column.evaluate(element => element.scrollHeight > element.clientHeight)).toBe(true);

    await page.locator('.handle').first().hover();
    await page.mouse.down();
    const {x, y, height} = await column.boundingBox();
    await page.mouse.move(x + 20, y + height - 5, {steps: 5});
    await expect.poll(() => column.evaluate(element => Math.ceil(element.scrollTop + element.clientHeight) >= element.scrollHeight)).toBe(true);
    await page.mouse.up();
    await expect(names(page).last()).toHaveText('1.svg');
});

test('stacks on a narrow screen without scrolling sideways', async ({page}) => {
    await page.setViewportSize({width: 340, height: 700});
    await page.getByRole('button', {name: 'samples'}).click();
    for (const name of ['Slide', 'Panel', 'Export'])
    {
        await openTab(page, name);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(340);
    }
    const top = async name => (await page.getByRole('region', {name, exact: true}).boundingBox()).y;
    expect(await top('Preview')).toBeLessThan(await top('Slides'));
});
