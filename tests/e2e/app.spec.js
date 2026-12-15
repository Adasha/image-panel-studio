import {expect, test} from '@playwright/test';

const svg = (name, color) => ({
    name,
    mimeType: 'image/svg+xml',
    buffer: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="30" height="20"><rect width="30" height="20" fill="${color}"/></svg>`),
});
const FILES = [svg('a.svg', 'red'), svg('b.svg', 'green'), svg('c.svg', 'blue')];

const names = page => page.getByRole('list', {name: 'Slides'}).locator('.name');
const addFiles = (page, files = FILES) => page.getByRole('region', {name: 'Add images'}).locator('input[type="file"]').setInputFiles(files);
const shown = page => page.locator('image-panel img').last();
/** The document as last saved. */
const saved = page => page.evaluate(() => new Promise(resolve => {
    indexedDB.open('image-panel-studio').onsuccess = ({target: {result: db}}) => {
        db.transaction('projects').objectStore('projects').get('current').onsuccess = event => {
            db.close();
            resolve(event.target.result);
        };
    };
}));
const savedSlides = page => expect.poll(async () => (await saved(page))?.config.slides.length);
const storedAssets = page => page.evaluate(() => new Promise(resolve => {
    indexedDB.open('image-panel-studio').onsuccess = ({target: {result: db}}) => {
        db.transaction('assets').objectStore('assets').count().onsuccess = event => {
            db.close();
            resolve(event.target.result);
        };
    };
}));

let errors;

test.beforeEach(async ({page}) => {
    errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => message.type() === 'error' && errors.push(message.text()));
    await page.goto('/');
    // The app appears once it has opened the project
    await expect(page.getByRole('heading', {name: 'image-panel studio'})).toBeVisible();
});

test('previews the sample slideshow without errors', async ({page}) => {
    await page.getByRole('button', {name: 'samples'}).click();
    const image = page.locator('image-panel img').first();
    await expect(image).toBeVisible();
    await expect.poll(() => image.evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
    await expect(page.getByRole('alert')).toHaveCount(0);
    expect(errors).toEqual([]);
});

test('adds image files in one step, and keeps them after a reload', async ({page}) => {
    await addFiles(page);
    await expect(names(page)).toHaveText(['a.svg', 'b.svg', 'c.svg']);
    await savedSlides(page).toBe(3);
    expect(Object.values((await saved(page)).assets)[0]).toEqual({filename: 'a.svg', type: 'image/svg+xml', width: 30, height: 20});

    await page.reload();
    await expect(names(page)).toHaveText(['a.svg', 'b.svg', 'c.svg']);
    await expect(shown(page)).toHaveAttribute('src', /^blob:/);
    await expect.poll(() => shown(page).evaluate(img => img.naturalWidth)).toBe(30);
    await expect(page.getByRole('alert')).toHaveCount(0);

    await addFiles(page, [svg('d.svg', 'pink'), svg('e.svg', 'teal')]);
    await expect(names(page)).toHaveCount(5);
    await page.getByRole('button', {name: 'Undo'}).click();
    await expect(names(page)).toHaveCount(3);
    expect(errors).toEqual([]);
});

test('says which files are not images, and adds the rest', async ({page}) => {
    await addFiles(page, [FILES[0], {name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('Hello')}]);
    await expect(names(page)).toHaveText(['a.svg']);
    await expect(page.getByRole('alert')).toContainText('notes.txt');
});

test('adds dropped files', async ({page}) => {
    await page.evaluate(() => {
        const dataTransfer = new DataTransfer();
        dataTransfer.items.add(new File(
            ['<svg xmlns="http://www.w3.org/2000/svg" width="30" height="20"/>'], 'dropped.svg', {type: 'image/svg+xml'},
        ));
        const fire = type => document.body.dispatchEvent(new DragEvent(type, {dataTransfer, bubbles: true, cancelable: true}));
        fire('dragover');
        fire('drop');
    });
    await expect(names(page)).toHaveText(['dropped.svg']);
});

test('adds an image by URL, and reports one that does not load', async ({page, baseURL}) => {
    const field = page.getByLabel('Image URL');
    await field.fill(`${baseURL}/samples/dawn.svg`);
    await field.press('Enter');
    await expect(names(page)).toHaveText(['dawn.svg']);
    await expect(field).toHaveValue('');

    await field.fill(`${baseURL}/samples/missing.svg`);
    await field.press('Enter');
    await expect(page.getByRole('alert')).toContainText('missing.svg');
    await expect(names(page)).toHaveCount(1);
});

test('moves slides with the buttons, keeping focus', async ({page}) => {
    await addFiles(page);
    await page.getByRole('button', {name: 'Move a.svg down'}).press('Enter');
    await expect(names(page)).toHaveText(['b.svg', 'a.svg', 'c.svg']);
    await expect(page.getByRole('button', {name: 'Move a.svg down'})).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(names(page)).toHaveText(['b.svg', 'c.svg', 'a.svg']);
    await expect(page.getByRole('button', {name: 'Move a.svg up'})).toBeFocused();
    await expect(page.getByRole('status').filter({hasText: 'a.svg moved to 3 of 3'})).toBeAttached();

    await page.keyboard.press('ControlOrMeta+z');
    await expect(names(page)).toHaveText(['b.svg', 'a.svg', 'c.svg']);
});

test('moves slides by dragging, unless cancelled', async ({page}) => {
    await addFiles(page);
    const row = index => page.getByRole('list', {name: 'Slides'}).getByRole('listitem').nth(index);
    const dragFirstToEnd = async () => {
        await row(0).locator('.handle').hover();
        await page.mouse.down();
        const {x, y, height} = await row(2).boundingBox();
        await page.mouse.move(x + 20, y + height - 2, {steps: 5});
        await expect(page.locator('.marker')).toBeVisible();
    };

    await dragFirstToEnd();
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect(names(page)).toHaveText(['a.svg', 'b.svg', 'c.svg']);

    await dragFirstToEnd();
    await page.mouse.up();
    await expect(names(page)).toHaveText(['b.svg', 'c.svg', 'a.svg']);
    await expect(page.locator('.marker')).toHaveCount(0);
});

test('shows a slide when it is chosen', async ({page}) => {
    await addFiles(page);
    const button = page.getByRole('button', {name: 'Show c.svg'});
    await button.click();
    await expect(button).toHaveAttribute('aria-current', 'true');
});

test('undo brings a removed image back, and its data is cleaned up on the next visit', async ({page}) => {
    await addFiles(page);
    const remove = page.getByRole('button', {name: 'Remove a.svg'});
    await remove.click();
    await expect(names(page)).toHaveText(['b.svg', 'c.svg']);
    await expect(page.getByRole('button', {name: 'Remove b.svg'})).toBeFocused();

    await page.getByRole('button', {name: 'Undo'}).click();
    await expect(names(page)).toHaveText(['a.svg', 'b.svg', 'c.svg']);
    const thumbnail = page.getByRole('button', {name: 'Show a.svg'}).locator('img');
    await expect.poll(() => thumbnail.evaluate(img => img.naturalWidth)).toBe(30);

    await remove.click();
    await savedSlides(page).toBe(2);
    expect(await storedAssets(page)).toBe(3);
    await page.reload();
    await expect(names(page)).toHaveCount(2);
    expect(await storedAssets(page)).toBe(2);
});

test('only saves from one tab', async ({page, context}) => {
    await addFiles(page);
    await savedSlides(page).toBe(3);

    const second = await context.newPage();
    await second.goto('/');
    await expect(second.getByRole('alert')).toContainText('another tab');
    await expect(names(second)).toHaveCount(3);
    await second.getByRole('button', {name: 'Remove a.svg'}).click();
    await expect(names(second)).toHaveCount(2);

    await second.close();
    await page.reload();
    await expect(names(page)).toHaveCount(3);
});
