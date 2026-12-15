import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {dirname, join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {expect, test} from '@playwright/test';
import {strFromU8, unzipSync} from 'fflate';
import {openTab} from './helpers.js';

const svg = (name, color) => ({
    name,
    mimeType: 'image/svg+xml',
    buffer: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="30" height="20"><rect width="30" height="20" fill="${color}"/></svg>`),
});
const section = page => page.getByRole('region', {name: 'Export'});
const names = page => page.getByRole('list', {name: 'Slides'}).locator('.name');

async function download(page, name)
{
    await openTab(page, 'Export');
    const waiting = page.waitForEvent('download');
    await section(page).getByRole('button', {name}).click();
    const file = await waiting;
    return {name: file.suggestedFilename(), data: await readFile(await file.path())};
}

async function addUrl(page, url, count)
{
    await page.getByLabel('Image URL').fill(url);
    await page.getByLabel('Image URL').press('Enter');
    await expect(names(page)).toHaveCount(count);
}

test.beforeEach(async ({page}) => {
    await page.goto('/');
    await expect(page.getByRole('heading', {name: 'image-panel studio'})).toBeVisible();
});

test('the zip is a page that works when opened from a folder', async ({page, context}, testInfo) => {
    await expect(section(page)).toHaveCount(0);
    await page.getByRole('region', {name: 'Add images'}).locator('input[type="file"]').setInputFiles([svg('my photo.svg', 'red'), svg('My Photo.svg', 'blue')]);
    await expect(names(page)).toHaveCount(2);
    const {name, data} = await download(page, 'Download zip');
    expect(name).toBe('slideshow.zip');
    await expect(section(page).getByRole('status')).toHaveText('The zip is ready.');

    const files = unzipSync(data);
    expect(Object.keys(files).toSorted()).toEqual(['images/My Photo-2.svg', 'images/my photo.svg', 'index.html', 'slideshow.json']);
    expect(strFromU8(files['images/My Photo-2.svg'])).toContain('blue');

    for (const [path, bytes] of Object.entries(files))
    {
        const target = testInfo.outputPath('site', path);
        await mkdir(dirname(target), {recursive: true});
        await writeFile(target, bytes);
    }
    // The same build as the CDN has, without needing the network
    const script = await readFile(join(testInfo.config.rootDir, '../../node_modules/image-panel/dist/image-panel.esm.js'));
    await context.route('https://cdn.jsdelivr.net/**', route => route.fulfill({
        body: script, contentType: 'text/javascript', headers: {'access-control-allow-origin': '*'},
    }));
    const site = await context.newPage();
    await site.goto(pathToFileURL(testInfo.outputPath('site', 'index.html')).href);
    const image = site.locator('image-panel img').first();
    await expect.poll(() => image.evaluate(img => img.naturalWidth)).toBe(30);
    expect((await site.locator('image-panel').boundingBox()).height).toBeGreaterThan(100);
});

test('the zip includes images from other sites if it can, and lists the rest', async ({page, context}) => {
    const {buffer: body} = svg('', 'green');
    // Images can be shown from either site, but only read from the first
    await context.route('https://open.example/**', route => route.fulfill({
        body, contentType: 'image/svg+xml', headers: {'access-control-allow-origin': '*'},
    }));
    await context.route('https://closed.example/**', route => route.fulfill({
        // Without this header, Playwright adds one that allows everything
        body, contentType: 'image/svg+xml', headers: {'access-control-allow-origin': 'https://closed.example'},
    }));
    await addUrl(page, 'https://open.example/a.svg', 1);
    await addUrl(page, 'https://closed.example/b.svg', 2);

    const files = unzipSync((await download(page, 'Download zip')).data);
    expect(Object.keys(files)).toContain('images/a.svg');
    const {slides} = JSON.parse(strFromU8(files['slideshow.json']));
    expect(slides.map(({src}) => src)).toEqual(['a.svg', 'https://closed.example/b.svg']);
    await expect(section(page).getByRole('listitem').filter({hasText: 'closed.example'})).toBeVisible();
    await expect(section(page).getByRole('listitem').filter({hasText: 'open.example'})).toHaveCount(0);
});

test('downloads and copies the JSON and HTML', async ({page}) => {
    await page.evaluate(() => {
        navigator.clipboard.writeText = async text => { window.copied = text; };
    });
    await page.getByRole('button', {name: 'samples'}).click();
    await openTab(page, 'Panel');
    await page.getByRole('form', {name: 'Panel settings'}).getByLabel('Keyboard', {exact: true}).check();
    await openTab(page, 'Export');
    await section(page).getByLabel('Label', {exact: true}).fill('Hills');
    await section(page).getByLabel('Label', {exact: true}).press('Enter');
    await section(page).getByLabel('Image folder').fill('/media');
    await section(page).getByLabel('Image folder').press('Enter');
    await expect(section(page).getByLabel('Image folder')).toHaveValue('/media/');

    const {name, data} = await download(page, 'Download JSON');
    expect(name).toBe('slideshow.json');
    const config = JSON.parse(data);
    expect(config).toMatchObject({basePath: '/media/', autoplay: true, slides: [{src: 'dawn.svg'}, {src: 'dusk.svg'}]});

    const copied = () => page.evaluate(() => window.copied);
    await section(page).getByRole('button', {name: 'Copy JSON'}).click();
    await expect(section(page).getByRole('status')).toHaveText('JSON copied.');
    expect(JSON.parse(await copied())).toEqual(config);
    await section(page).getByRole('button', {name: 'Copy HTML'}).click();
    await expect(section(page).getByRole('status')).toHaveText('HTML copied.');
    expect(await copied()).toContain('<image-panel src="slideshow.json" keyboard aria-label="Hills"');
    await expect(page.getByRole('alert')).toHaveCount(0);
});

test('says when copying is not allowed', async ({page}) => {
    await page.evaluate(() => {
        navigator.clipboard.writeText = () => Promise.reject(new Error('Not allowed'));
    });
    await page.getByRole('button', {name: 'samples'}).click();
    await openTab(page, 'Export');
    await section(page).getByRole('button', {name: 'Copy HTML'}).click();
    await expect(section(page).getByRole('alert')).toContainText('Select the text');
});
