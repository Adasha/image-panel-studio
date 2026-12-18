import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {expect, test} from '@playwright/test';
import {openTab, savedDocument} from './helpers.js';

const svg = (name, color) => ({
    name,
    mimeType: 'image/svg+xml',
    buffer: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="30" height="20"><rect width="30" height="20" fill="${color}"/></svg>`),
});
const section = page => page.getByRole('region', {name: 'Project', exact: true});
const names = page => page.getByRole('list', {name: 'Slides'}).locator('.name');
const history = page => page.getByRole('group', {name: 'History'});
const undo = page => page.getByRole('button', {name: 'Undo'});
const openFile = (page, name, content) => section(page).locator('input[type="file"]:not([webkitdirectory])')
    .setInputFiles({name, mimeType: 'application/octet-stream', buffer: Buffer.from(content)});

async function download(page, button)
{
    const waiting = page.waitForEvent('download');
    await button.click();
    return readFile(await (await waiting).path());
}

test.beforeEach(async ({page}) => {
    await page.goto('/');
    await page.getByRole('region', {name: 'Add images'}).locator('input[type="file"]').setInputFiles([svg('a.svg', 'red'), svg('b.svg', 'blue')]);
    await expect(names(page)).toHaveText(['a.svg', 'b.svg']);
});

test('saves a project, and opens it somewhere else', async ({page, browser, baseURL}) => {
    await openTab(page, 'Panel');
    await page.getByRole('form', {name: 'Panel settings'}).getByLabel('Loop', {exact: true}).uncheck();
    const file = await download(page, section(page).getByRole('button', {name: 'Save to a file'}));

    const context = await browser.newContext({baseURL});
    const other = await context.newPage();
    await other.goto('/');
    await openFile(other, 'mine.zip', file);
    await expect(names(other)).toHaveText(['a.svg', 'b.svg']);
    await expect(section(other).getByRole('status')).toContainText('Opened “mine.zip”');
    await openTab(other, 'Panel');
    await expect(other.getByRole('form', {name: 'Panel settings'}).getByLabel('Loop', {exact: true})).not.toBeChecked();

    // The images were stored too
    await expect.poll(async () => (await savedDocument(other))?.config.slides.length).toBe(2);
    await other.reload();
    await expect(names(other)).toHaveText(['a.svg', 'b.svg']);
    const thumbnail = other.getByRole('button', {name: 'Show a.svg'}).locator('img');
    await expect.poll(() => thumbnail.evaluate(img => img.naturalWidth)).toBe(30);
    await expect(other.getByRole('alert')).toHaveCount(0);
    await context.close();
});

test('opens an exported zip', async ({page}) => {
    await openTab(page, 'Export');
    const file = await download(page, page.getByRole('button', {name: 'Download zip'}));
    await section(page).getByRole('button', {name: 'New'}).click();
    await expect(names(page)).toHaveCount(0);
    await openFile(page, 'slideshow.zip', file);
    await expect(names(page)).toHaveText(['a.svg', 'b.svg']);
    await expect(page.getByRole('alert')).toHaveCount(0);
});

test('warns about settings it leaves out, and undo brings the old project back', async ({page, baseURL}) => {
    await openFile(page, 'config.json', JSON.stringify({theme: 'dark', slides: [`${baseURL}/samples/dawn.svg`, 'lost.jpg']}));
    await expect(names(page)).toHaveText(['dawn.svg', 'lost.jpg']);
    const alert = section(page).getByRole('alert');
    await expect(alert).toContainText('theme');
    await expect(alert).toContainText('lost.jpg');
    await undo(page).click();
    await expect(names(page)).toHaveText(['a.svg', 'b.svg']);
    const thumbnail = page.getByRole('button', {name: 'Show a.svg'}).locator('img');
    await expect.poll(() => thumbnail.evaluate(img => img.naturalWidth)).toBe(30);
});

test('finds the images beside a config in its folder, keeping edits', async ({page}, testInfo) => {
    const folder = testInfo.outputPath('site');
    const config = JSON.stringify({basePath: '../img/', slides: ['one.svg', 'two.svg', 'lost.svg']});
    await mkdir(`${folder}/data`, {recursive: true});
    await mkdir(`${folder}/img`);
    await writeFile(`${folder}/data/show.json`, config);
    await writeFile(`${folder}/img/one.svg`, svg('', 'red').buffer);
    await writeFile(`${folder}/img/two.svg`, svg('', 'blue').buffer);

    await openFile(page, 'show.json', config);
    const find = section(page).getByRole('button', {name: 'Find images in a folder…'});
    await expect(find).toBeVisible();
    await page.getByRole('button', {name: 'Move one.svg down'}).click();
    await section(page).locator('input[webkitdirectory]').setInputFiles(folder);

    await expect(section(page).getByRole('status')).toHaveText('Found 2 images.');
    await expect(section(page).getByRole('alert')).toHaveText('These images are still missing: lost.svg.');
    await expect(names(page)).toHaveText(['two.svg', 'one.svg', 'lost.svg']);
    const thumbnail = page.getByRole('button', {name: 'Show one.svg'}).locator('img');
    await expect.poll(() => thumbnail.evaluate(img => img.naturalWidth)).toBe(30);
    await section(page).getByRole('button', {name: 'New'}).click();
    await expect(find).toHaveCount(0);
});

test('explains a file it cannot open, and keeps the project', async ({page}) => {
    await openFile(page, 'notes.zip', 'Hello');
    await expect(section(page).getByRole('alert')).toContainText('“notes.zip” couldn’t be opened');
    await expect(names(page)).toHaveCount(2);
});

test('says what undo and redo did, and keeps focus at the end', async ({page}) => {
    await page.getByRole('button', {name: 'Move a.svg down'}).click();
    await expect(undo(page)).toHaveAttribute('title', /^Slide moved/);
    await undo(page).click();
    await expect(history(page).getByRole('status')).toHaveText('Undone: Slide moved');
    await undo(page).press('Enter');
    await expect(history(page).getByRole('status')).toHaveText('Undone: 2 slides added');
    await expect(undo(page)).toBeDisabled();
    await expect(undo(page)).toBeFocused();

    await page.getByRole('button', {name: 'Redo'}).click();
    await expect(history(page).getByRole('status')).toHaveText('Redone: 2 slides added');
    await page.getByRole('button', {name: 'Remove a.svg'}).click();
    await expect(history(page).getByRole('status')).toHaveText('');
});
