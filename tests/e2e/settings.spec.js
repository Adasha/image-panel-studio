import {expect, test} from '@playwright/test';
import {openTab} from './helpers.js';

const panel = (page, property) => expect.poll(() => page.locator('image-panel').evaluate((element, key) => element[key], property));
const settings = page => page.getByRole('form', {name: 'Panel settings'});
const undo = page => page.getByRole('button', {name: 'Undo'}).click();

test.beforeEach(async ({page}) => {
    await page.goto('/');
    await page.getByRole('button', {name: 'samples'}).click();
    await openTab(page, 'Panel');
    await panel(page, 'currentIndex').toBe(0);
});

test('shows values and defaults, and resets a setting to its default', async ({page}) => {
    const interval = settings(page).getByLabel('Interval', {exact: true});
    const reset = settings(page).getByRole('button', {name: 'Reset interval'});
    await expect(interval).toHaveValue('4000');
    await expect(settings(page).getByLabel('Transition duration', {exact: true})).toHaveValue('1000');
    await expect(settings(page).getByLabel('Loop', {exact: true})).toBeChecked();

    await reset.click();
    await expect(interval).toHaveValue('6000');
    await expect(interval).toBeFocused();
    await expect(reset).toHaveCount(0);
    await panel(page, 'interval').toBe(6000);
});

test('waits for a number to be finished, and makes one undo step of it', async ({page}) => {
    const interval = settings(page).getByLabel('Interval', {exact: true});
    await interval.fill('');
    await interval.pressSequentially('30');
    await panel(page, 'interval').toBe(4000);
    await interval.pressSequentially('00');
    await interval.press('Enter');
    await panel(page, 'interval').toBe(3000);
    await undo(page);
    await expect(interval).toHaveValue('4000');
    await panel(page, 'interval').toBe(4000);
});

test('explains a value that is not valid, and leaves the document alone', async ({page}) => {
    const focal = settings(page).getByLabel('Focal point', {exact: true});
    await expect(focal).toHaveValue('none');
    await focal.fill('10px');
    await expect(page.getByRole('alert')).toHaveCount(0);
    await focal.press('Enter');
    await expect(page.getByRole('alert')).toContainText('percentages');
    await expect(focal).toHaveAttribute('aria-invalid', 'true');
    await panel(page, 'focalPoint').toBe('');

    await focal.fill('30% 20%');
    await expect(page.getByRole('alert')).toHaveCount(0);
    await focal.press('Enter');
    await panel(page, 'focalPoint').toBe('30% 20%');

    // Clearing it goes back to the default
    await focal.fill('');
    await focal.press('Enter');
    await expect(focal).toHaveValue('none');
    await focal.fill('');
    await focal.press('Enter');
    await expect(focal).toHaveValue('none');
});

test('builds transitions from their options', async ({page}) => {
    const transition = settings(page).getByLabel('Transition', {exact: true});
    await transition.selectOption('wipe');
    await settings(page).getByLabel('Direction').selectOption('up-left');
    await settings(page).getByLabel('Feather').fill('10%');
    await settings(page).getByLabel('Feather').press('Enter');
    await panel(page, 'transition').toBe('wipe up-left 10%');

    await transition.selectOption('dip');
    await expect(settings(page).getByLabel('Direction')).toHaveCount(0);
    await settings(page).getByLabel('Colour').fill('#336699');
    await panel(page, 'transition').toBe('dip #336699');

    await undo(page);
    await panel(page, 'transition').toBe('dip');
    await undo(page);
    await panel(page, 'transition').toBe('wipe up-left 10%');
});

test('offers motion presets, which can be customised', async ({page}) => {
    const motion = settings(page).getByLabel('Motion', {exact: true});
    await motion.selectOption('Pan left');
    await expect(settings(page).getByLabel('From')).toHaveCount(0);
    await motion.selectOption('Custom');
    await expect(settings(page).getByLabel('From')).toHaveValue('scale(1.12) translate(4%, 0)');
    await settings(page).getByLabel('To', {exact: true}).fill('scale(2)');
    await settings(page).getByLabel('To', {exact: true}).press('Enter');
    await panel(page, 'motion').toEqual({from: 'scale(1.12) translate(4%, 0)', to: 'scale(2)'});
    await expect(motion).toHaveValue('custom');

    await motion.selectOption('None');
    await panel(page, 'motion').toBe(null);
});

test('applies switches, including the ones that are only attributes', async ({page}) => {
    await settings(page).getByLabel('Loop', {exact: true}).uncheck();
    await panel(page, 'loop').toBe(false);
    await settings(page).getByLabel('Autoplay', {exact: true}).uncheck();
    await panel(page, 'playing').toBe(false);

    const keyboard = settings(page).getByLabel('Keyboard', {exact: true});
    await keyboard.check();
    await panel(page, 'keyboard').toBe(true);
    await expect(settings(page).getByRole('button', {name: 'Reset keyboard'})).toBeVisible();
    // Not part of the config, which would then be invalid
    await expect(page.getByRole('alert')).toHaveCount(0);
    await keyboard.uncheck();
    await panel(page, 'keyboard').toBe(false);
});

test('says when reduced motion hides the effect of settings', async ({page}) => {
    const notice = page.getByText('set to reduce motion');
    await expect(notice).toHaveCount(0);
    await page.emulateMedia({reducedMotion: 'reduce'});
    await expect(notice).toBeVisible();
});
