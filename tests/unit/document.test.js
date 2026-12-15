import {describe, expect, test} from 'vitest';
import {createDocument, setIn} from '../../src/lib/document.js';
import {validateConfig} from '../../src/lib/validation.js';

describe('createDocument', () => {
    test('starts empty and valid', () => {
        const doc = createDocument();
        expect(doc).toEqual({config: {slides: []}, assets: {}, editor: {}});
        expect(validateConfig(doc.config)).toEqual([]);
    });

    test('turns a slide array and URL slides into objects', () => {
        const slide = {src: 'b.jpg', caption: 'Kept'};
        expect(createDocument(['a.jpg', slide]).config).toEqual({slides: [{src: 'a.jpg'}, slide]});
    });

    test('keeps panel settings, and copies the config it was given', () => {
        const config = {interval: 2000, slides: [{src: 'a.jpg'}]};
        const doc = createDocument(config);
        expect(doc.config).toEqual(config);
        expect(doc.config.slides[0]).not.toBe(config.slides[0]);
    });
});

describe('setIn', () => {
    const doc = createDocument({interval: 2000, slides: [{src: 'a.jpg', alt: 'A'}, {src: 'b.jpg'}]});

    test('replaces a value, sharing everything it did not touch', () => {
        const next = setIn(doc, ['config', 'slides', 0, 'alt'], 'Changed');
        expect(next.config.slides[0]).toEqual({src: 'a.jpg', alt: 'Changed'});
        expect(doc.config.slides[0].alt).toBe('A');
        expect(next.config.slides[1]).toBe(doc.config.slides[1]);
        expect(next.assets).toBe(doc.assets);
    });

    test('removes a key when set to undefined', () => {
        expect(setIn(doc, ['config', 'slides', 0, 'alt'], undefined).config.slides[0]).toEqual({src: 'a.jpg'});
    });

    test('keeps "off" values distinct from removed ones', () => {
        expect(setIn(doc, ['config', 'slides', 0, 'motion'], false).config.slides[0].motion).toBe(false);
    });

    test('creates missing objects', () => {
        expect(setIn(doc, ['assets', 'x', 'width'], 10).assets).toEqual({x: {width: 10}});
    });

    test('returns the same document when nothing changes', () => {
        expect(setIn(doc, ['config', 'interval'], 2000)).toBe(doc);
        expect(setIn(doc, ['assets', 'x', 'width'], undefined)).toBe(doc);
    });

    test('refuses list items that do not exist, and holes in lists', () => {
        expect(() => setIn(doc, ['config', 'slides', 2, 'alt'], 'C')).toThrow(RangeError);
        expect(() => setIn(doc, ['config', 'slides', 2, 'alt'], undefined)).toThrow(RangeError);
        expect(() => setIn(doc, ['config', 'slides', 0], undefined)).toThrow(TypeError);
    });
});
