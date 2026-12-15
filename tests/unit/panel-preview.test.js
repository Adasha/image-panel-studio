import {expect, test} from 'vitest';
import {followSlide} from '../../src/lib/panel-preview.js';

const [a, b, c] = ['a', 'b', 'c'].map(src => ({src}));

test.each([
    ['stays put when another slide is edited', [{...a}, b, c], 1, 1],
    ['stays put when edited itself', [a, {...b}, c], 1, 1],
    ['follows a slide that moved', [b, c, a], 0, 2],
    ['follows when one is added before it', [{src: 'new'}, a, b, c], 1, 2],
    ['moves on to the next slide when removed', [a, c], 1, 1],
    ['falls back to the last slide when the end is removed', [a, b], 2, 1],
    ['copes with no slides', [], 1, 0],
    ['keeps its place among repeats of one slide', [a, b, a], 2, 2],
])('followSlide %s', (name, next, index, expected) => {
    const previous = name.includes('repeats') ? [a, b, a] : [a, b, c];
    expect(followSlide(previous, next, index)).toBe(expected);
});
