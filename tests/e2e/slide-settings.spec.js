import {expect, test} from '@playwright/test';
import {openTab} from './helpers.js';

const form = page => page.getByRole('form', {name: 'Slide settings'});
const field = (page, label) => form(page).getByLabel(label, {exact: true});
const panelField = (page, label) => page.getByRole('form', {name: 'Panel settings'}).getByLabel(label, {exact: true});
/** A field of a slide, as the preview has it. */
const slide = (page, index, key) => expect.poll(
    () => page.locator('image-panel').evaluate((panel, [index, key]) => panel.config.slides[index]?.[key], [index, key]),
);
const showing = page => expect.poll(() => page.locator('image-panel').evaluate(panel => panel.currentIndex));
const undo = page => page.getByRole('button', {name: 'Undo'}).click();

/** Just enough of a JPEG to read, but with its header in front of an image that browsers can show. */
async function photo(page, fields)
{
    const bytes = await page.evaluate(async fields => {
        const canvas = Object.assign(document.createElement('canvas'), {width: 300, height: 200});
        canvas.getContext('2d').fillRect(0, 0, 150, 200);
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg'));
        const jpeg = new Uint8Array(await blob.arrayBuffer());
        const items = Object.entries(fields)
            .map(([name, value]) => `<dc:${name}><rdf:Alt><rdf:li xml:lang="x-default">${value}</rdf:li></rdf:Alt></dc:${name}>`);
        const xmp = new TextEncoder().encode(`http://ns.adobe.com/xap/1.0/\0<x:xmpmeta xmlns:x="adobe:ns:meta/">
            <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
            <rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/">${items.join('')}</rdf:Description></rdf:RDF></x:xmpmeta>`);
        const length = xmp.length + 2;
        return [...jpeg.slice(0, 2), 0xFF, 0xE1, length >> 8, length & 0xFF, ...xmp, ...jpeg.slice(2)];
    }, fields);
    return {name: 'lake.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(bytes)};
}

let errors;

test.beforeEach(async ({page}) => {
    errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/');
    await page.getByRole('button', {name: 'samples'}).click();
    await showing(page).toBe(0);
    // So that the preview only moves when it's told to
    await page.getByRole('button', {name: 'Pause', exact: true}).click();
});

test.afterEach(() => expect(errors).toEqual([]));

test('inherits from the panel, with a value of its own or off instead', async ({page}) => {
    const fit = field(page, 'Fit');
    await expect(fit).toHaveValue('');
    await expect(fit.locator('option:checked')).toHaveText('Inherit (cover)');
    await openTab(page, 'Panel');
    await panelField(page, 'Fit').selectOption('contain');
    await openTab(page, 'Slide');
    await expect(fit.locator('option:checked')).toHaveText('Inherit (contain)');

    // The panel's default is still a value for a slide
    await fit.selectOption('cover');
    await slide(page, 0, 'fit').toBe('cover');
    await form(page).getByRole('button', {name: 'Reset fit'}).click();
    await slide(page, 0, 'fit').toBeUndefined();

    const transition = field(page, 'Transition');
    await transition.selectOption('none');
    await slide(page, 0, 'transition').toBe('none');
    await transition.selectOption({label: 'Inherit (fade)'});
    await slide(page, 0, 'transition').toBeUndefined();

    const motion = field(page, 'Motion');
    await motion.selectOption('Zoom in');
    await slide(page, 0, 'motion').toEqual({from: 'scale(1)', to: 'scale(1.15)', easing: 'ease-out'});
    await motion.selectOption('none');
    await slide(page, 0, 'motion').toBe('none');
    await motion.selectOption('');
    await slide(page, 0, 'motion').toBeUndefined();
    await expect(page.getByRole('alert')).toHaveCount(0);
});

test('edits the chosen slide, and brings the preview back to it', async ({page}) => {
    await page.getByRole('button', {name: 'Show dusk.svg'}).click();
    await showing(page).toBe(1);
    await expect(page.getByRole('heading', {level: 2, name: 'dusk.svg'})).toBeVisible();
    await expect(field(page, 'Transition')).toHaveValue('wipe');

    await page.locator('image-panel').evaluate(panel => panel.goTo(0));
    await showing(page).toBe(0);
    await expect(field(page, 'Transition')).toHaveValue('wipe');
    await field(page, 'Flip').selectOption('horizontal');
    await slide(page, 1, 'flip').toBe('horizontal');
    await showing(page).toBe(1);

    // It's still the slide being edited after it moves
    await page.getByRole('button', {name: 'Move dusk.svg up'}).click();
    await expect(page.getByRole('heading', {level: 2, name: 'dusk.svg'})).toBeVisible();
    await page.getByRole('button', {name: 'Remove dusk.svg'}).click();
    await expect(page.getByRole('heading', {level: 2, name: 'dawn.svg'})).toBeVisible();
    await page.getByRole('button', {name: 'Remove dawn.svg'}).click();
    await expect(form(page)).toHaveCount(0);
});

test('choosing another slide straight from a text field saves it and still counts', async ({page}) => {
    await field(page, 'Title').fill('Sunrise');
    await page.getByRole('button', {name: 'Show dusk.svg'}).click();
    await expect(page.getByRole('heading', {level: 2, name: 'dusk.svg'})).toBeVisible();
    await slide(page, 0, 'title').toBe('Sunrise');
    await slide(page, 1, 'title').toBeUndefined();
    await expect(field(page, 'Title')).toHaveValue('');
});

test('tells decorative images from ones with no alt text yet', async ({page}) => {
    const alt = field(page, 'Alt text');
    const decorative = form(page).getByLabel('Decorative');
    await expect(decorative).not.toBeChecked();
    await decorative.check();
    await expect(alt).toHaveValue('');
    await slide(page, 0, 'alt').toBe('');
    await decorative.uncheck();
    await slide(page, 0, 'alt').toBeUndefined();

    await field(page, 'Title').fill('Sunrise');
    await field(page, 'Title').press('Enter');
    await expect(alt).toHaveAttribute('placeholder', 'Sunrise');
});

test('picks a focal point by pointer, in one undo step', async ({page}) => {
    const choice = field(page, 'Focal point');
    const picker = form(page).getByRole('group', {name: 'Focal point picker'});
    await expect(choice).toHaveValue('');
    await picker.scrollIntoViewIfNeeded();
    const {x, y, width, height} = await picker.boundingBox();
    await page.mouse.move(x + width * 0.5, y + height * 0.5);
    await page.mouse.down();
    await page.mouse.move(x + width * 0.25, y + height * 0.75, {steps: 4});
    await expect(picker.getByRole('button')).toHaveAccessibleName('Focal point marker, 25% 75%');
    await slide(page, 0, 'focalPoint').toBeUndefined();
    await page.mouse.up();
    await slide(page, 0, 'focalPoint').toBe('25% 75%');
    await expect(choice).toHaveValue('point');
    await expect(field(page, 'Focal point position')).toHaveValue('25% 75%');

    await undo(page);
    await slide(page, 0, 'focalPoint').toBeUndefined();
    await expect(choice).toHaveValue('');
});

test('moves the focal point with the arrow keys, and can turn off the panel’s', async ({page}) => {
    await openTab(page, 'Panel');
    await panelField(page, 'Focal point').fill('30% 20%');
    await panelField(page, 'Focal point').press('Enter');
    await openTab(page, 'Slide');
    const choice = field(page, 'Focal point');
    await expect(choice.locator('option:checked')).toHaveText('Inherit (30% 20%)');

    const marker = form(page).getByRole('button', {name: 'Focal point marker'});
    await marker.press('ArrowRight');
    await marker.press('Shift+ArrowDown');
    await slide(page, 0, 'focalPoint').toBe('31% 30%');
    await undo(page);
    await slide(page, 0, 'focalPoint').toBeUndefined();

    await choice.selectOption('None');
    await slide(page, 0, 'focalPoint').toBe('none');
    await expect(marker).toHaveAccessibleName('Focal point marker, none');
});

test('shows how the focal point is cropped in other shapes', async ({page}) => {
    await page.getByRole('region', {name: 'Add images'}).locator('input[type="file"]').setInputFiles(await photo(page, {}));
    await page.getByRole('button', {name: 'Show lake.jpg'}).click();
    const tall = form(page).getByRole('figure').filter({hasText: '9:16'}).locator('img');
    const position = () => tall.evaluate(img => parseFloat(img.style.objectPosition));
    await field(page, 'Focal point').selectOption('Point');
    await field(page, 'Focal point position').fill('0% 50%');
    await field(page, 'Focal point position').press('Enter');
    await expect.poll(position).toBe(0);
    await field(page, 'Focal point position').fill('100% 50%');
    await field(page, 'Focal point position').press('Enter');
    // As far left as the image goes: the width of the box less the width of the image
    await expect.poll(position).toBeLessThan(-60);
});

test('reads details from an added file, and fills in the empty fields', async ({page}) => {
    await page.getByRole('region', {name: 'Add images'}).locator('input[type="file"]').setInputFiles(await photo(page, {title: 'Lake', description: 'A lake at dawn'}));
    await page.getByRole('button', {name: 'Show lake.jpg'}).click();
    await expect(form(page).getByText('In the file: A lake at dawn')).toBeVisible();

    // Visitors only get them with the panel's metadata setting on
    await expect(field(page, 'Title')).not.toHaveAttribute('placeholder');
    await openTab(page, 'Panel');
    await panelField(page, 'Metadata').check();
    await openTab(page, 'Slide');
    await expect(field(page, 'Title')).toHaveAttribute('placeholder', 'Lake');
    await expect(field(page, 'Alt text')).toHaveAttribute('placeholder', 'Lake');

    await field(page, 'Title').fill('My lake');
    await field(page, 'Title').press('Enter');
    const fill = form(page).getByRole('button', {name: 'Fill empty fields'});
    await fill.click();
    await slide(page, 2, 'description').toBe('A lake at dawn');
    await slide(page, 2, 'title').toBe('My lake');
    await expect(fill).toBeDisabled();
    await undo(page);
    await slide(page, 2, 'description').toBeUndefined();
});

test('reads a file from a URL only when asked', async ({page}) => {
    const read = form(page).getByRole('button', {name: 'Read details from the file'});
    await read.click();
    await expect(form(page).getByText('The file has no details in it.')).toBeVisible();
    await expect(read).toHaveCount(0);
});
