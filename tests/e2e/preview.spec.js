/* global panel, store, set, loads, flushSync -- set by preview.html */
import {expect, test} from '@playwright/test';

const showing = page => expect.poll(() => page.evaluate(() => panel.currentIndex));

test.beforeEach(async ({page}) => {
    await page.goto('/tests/e2e/preview.html');
    await page.waitForFunction(() => window.panel?.currentIndex === 0);
});

test('applies live settings without reloading, and unsets them', async ({page}) => {
    const result = await page.evaluate(() => {
        set(['interval'], 3000);
        set(['transition'], 'push left');
        set(['loop'], false);
        const changed = [panel.interval, panel.transition, panel.loop];
        set(['transition'], false);
        changed.push(panel.transition);
        set(['interval'], undefined);
        set(['transition'], undefined);
        set(['loop'], undefined);
        return {changed, unset: [panel.interval, panel.transition, panel.loop], loads};
    });
    expect(result).toEqual({changed: [3000, 'push left', false, 'none'], unset: [6000, 'fade', true], loads: 1});
});

test('reloads for other settings, keeping the slide and staying paused', async ({page}) => {
    await page.evaluate(() => { panel.pause(); panel.goTo(1); });
    await showing(page).toBe(1);
    await page.evaluate(() => set(['fit'], 'contain'));
    await showing(page).toBe(1);
    const state = () => page.evaluate(() => ({
        fit: [...panel.shadowRoot.querySelectorAll('img')].at(-1).style.objectFit,
        playing: panel.playing,
        loads,
    }));
    expect(await state()).toEqual({fit: 'contain', playing: false, loads: 2});

    await page.evaluate(() => { store.undo(); flushSync(); });
    await showing(page).toBe(1);
    expect(await state()).toEqual({fit: '', playing: false, loads: 3});
});

test('reloads without a transition, even during one', async ({page}) => {
    await page.evaluate(() => {
        set(['transitionDuration'], 60000);
        panel.next();
    });
    await showing(page).toBe(1);
    await page.evaluate(() => set(['slides', 1, 'fit'], 'contain'));
    await showing(page).toBe(1);
    const slides = page.locator('image-panel [part~="slide"]');
    await expect(slides).toHaveCount(1);
    await expect(slides.locator('img')).toHaveCSS('object-fit', 'contain');
    // and the next change of slide has its transition back
    expect(await page.evaluate(() => panel.transitionDuration)).toBe(60000);
});

test('follows the slide on screen through list changes', async ({page}) => {
    await page.evaluate(() => panel.goTo(1));
    await showing(page).toBe(1);
    await page.evaluate(() => {
        // Two in a row, so the second arrives before the first has shown its slide
        set(['slides'], store.doc.config.slides.toReversed().slice(1));
        set(['slides'], store.doc.config.slides.toReversed());
    });
    await showing(page).toBe(1);
    expect(await page.evaluate(() => panel.currentSlide.src)).toContain('dusk');
});

test('plays and pauses when autoplay is switched, without reloading', async ({page}) => {
    const result = await page.evaluate(() => {
        const states = [panel.playing];
        for (const value of [false, true])
        {
            set(['autoplay'], value);
            states.push(panel.playing);
        }
        set(['shuffle'], true);
        return {states, shuffle: panel.shuffle, loads};
    });
    expect(result).toEqual({states: [true, false, true], shuffle: false, loads: 1});
});
