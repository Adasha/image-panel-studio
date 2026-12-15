import {describe, expect, test} from 'vitest';
import {AssetUrls} from '../../src/lib/asset-urls.js';
import {createDocument} from '../../src/lib/document.js';
import {addSlides, assetSrc, fillSlide, followSlide, moveSlide, removeSlide, SlideKeys, slideName} from '../../src/lib/slides.js';

const sources = doc => doc.config.slides.map(slide => slide.src);
const abc = createDocument({loop: false, slides: ['a', 'b', 'c']});
const withAsset = addSlides(abc, [{src: assetSrc('1')}], {1: {filename: 'one.jpg'}});

test('addSlides adds to the end, with assets', () => {
    expect(sources(withAsset)).toEqual(['a', 'b', 'c', 'asset:1']);
    expect(withAsset.assets).toEqual({1: {filename: 'one.jpg'}});
    expect(withAsset.config.loop).toBe(false);
    expect(addSlides(abc, [])).toBe(abc);
});

test.each([
    [0, 2, 'bca'],
    [2, 0, 'cab'],
    [0, 1, 'bac'],
])('moveSlide from %i to %i', (from, to, expected) => {
    expect(sources(moveSlide(abc, from, to)).join('')).toBe(expected);
});

test('moveSlide ignores moves that go nowhere', () => {
    expect(moveSlide(abc, 1, 1)).toBe(abc);
    expect(moveSlide(abc, 0, -1)).toBe(abc);
    expect(moveSlide(abc, 2, 3)).toBe(abc);
});

test('removeSlide drops an asset only when nothing else uses it', () => {
    const twice = addSlides(withAsset, [{src: assetSrc('1')}]);
    const once = removeSlide(twice, 4);
    expect(once.assets).toHaveProperty('1');
    expect(removeSlide(once, 3).assets).toEqual({});
    expect(sources(removeSlide(abc, 1))).toEqual(['a', 'c']);
});

test.each([
    [{src: 'asset:1', title: 'Lake'}, 'Lake'],
    [{src: 'asset:1'}, 'one.jpg'],
    [{src: 'https://example.com/photos/two.jpg?w=100'}, 'two.jpg'],
    [{src: 'https://example.com/'}, 'https://example.com/'],
])('slideName of %o', (slide, name) => {
    expect(slideName(withAsset, slide)).toBe(name);
});

describe('AssetUrls', () => {
    test('resolves assets, giving the same objects for unchanged slides', () => {
        const urls = new AssetUrls();
        urls.add('1', new Blob());
        const before = urls.resolve(withAsset.config);
        expect(before.slides[0]).toBe(withAsset.config.slides[0]);
        expect(before.slides[3].src).toMatch(/^blob:/);

        expect(urls.resolve({...withAsset.config, loop: true}).slides).toBe(before.slides);
        const moved = urls.resolve(moveSlide(withAsset, 3, 0).config);
        expect(moved.slides[0]).toBe(before.slides[3]);
    });
});

describe('fillSlide', () => {
    const details = {title: 'Lake', alt: 'A lake', creator: 'Ann'};

    test('only fills fields that are missing', () => {
        const doc = createDocument([{src: 'a', title: 'Mine', alt: ''}]);
        expect(fillSlide(doc, 0, details).config.slides).toEqual([{src: 'a', title: 'Mine', alt: '', creator: 'Ann'}]);
    });

    test('changes nothing when there is nothing to fill', () => {
        const doc = createDocument([{src: 'a', ...details}]);
        expect(fillSlide(doc, 0, details)).toBe(doc);
        expect(fillSlide(doc, 0, {})).toBe(doc);
    });
});

describe('following slides', () => {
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

    test('SlideKeys keeps keys through moves and edits, and never repeats one', () => {
        const slideKeys = new SlideKeys();
        const [first, second, third] = slideKeys.update([a, b, c]);
        expect(slideKeys.update([c, a, b])).toEqual([third, first, second]);
        expect(slideKeys.update([c, {...a}, b])).toEqual([third, first, second]);
        expect(slideKeys.update([c, b])).toEqual([third, second]);

        const added = slideKeys.update([c, b, a]);
        expect(added.slice(0, 2)).toEqual([third, second]);
        expect([first, second, third]).not.toContain(added[2]);
        expect(new Set(slideKeys.update([a, b, a])).size).toBe(3);
    });
});
