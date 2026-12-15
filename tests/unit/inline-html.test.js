import {describe, expect, test} from 'vitest';
import {createDocument} from '../../src/lib/document.js';
import {nameFiles} from '../../src/lib/export.js';
import {exportInline} from '../../src/lib/inline-html.js';

const inline = (config, editor = {}) => {
    const doc = {...createDocument(config), editor};
    return exportInline(doc, nameFiles(doc).names, 'media', 'Hills');
};
const images = ({html}) => html.match(/<img .*>/g);

describe('exportInline', () => {
    test('writes slides as images, loading all but the first lazily', () => {
        const result = inline([
            {src: '/samples/my dawn.svg', alt: '', title: 'A "b" & c', focalPoint: '30% 20%', caption: 'Mine'},
            {src: 'https://example.com/b.jpg', transition: false, motion: 'random', fit: null},
        ]);
        expect(result.scripted).toBe(false);
        expect(images(result)).toEqual([
            '<img src="media/my%20dawn.svg" alt="" title="A &quot;b&quot; &amp; c" data-focal-point="30% 20%" data-caption="Mine">',
            '<img src="https://example.com/b.jpg" data-transition="none" data-motion="random" loading="lazy">',
        ]);
    });

    test('writes settings as attributes', () => {
        const {html} = inline(
            {autoplay: true, loop: false, interval: 3000, transition: false, transitionEasing: 'linear', slides: ['a.jpg']},
            {attributes: {'pause-on-hover': true}, export: {shape: '9:16'}},
        );
        expect(html).toContain('<image-panel autoplay loop="false" interval="3000" transition="none" transition-easing="linear" '
            + 'pause-on-hover aria-label="Hills" style="height: auto; aspect-ratio: 9 / 16;">');
    });

    test.each([
        ['panel motion', {motion: ['scale(1)', 'scale(2)'], slides: ['a.jpg']}],
        ['slide motion', [{src: 'a.jpg', motion: {from: 'scale(1)', to: 'scale(2)'}}]],
        ['a custom field that is not text', [{src: 'a.jpg', year: 1999}]],
        ['a field that cannot be an attribute', [{src: 'a.jpg', 'my field': '</script>'}]],
    ])('adds a script for %s', (name, config) => {
        const {html, scripted} = inline(config);
        expect(scripted).toBe(true);
        const json = html.match(/\.config = ([\s\S]*?);\n<\/script>/)[1];
        const {slides, $schema, basePath, ...settings} = JSON.parse(json);
        expect($schema).toContain('image-panel');
        expect(basePath).toBe('media/');
        expect({...settings, slides}).toEqual(createDocument(config).config);
    });
});
