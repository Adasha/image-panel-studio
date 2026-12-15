import {describe, expect, test} from 'vitest';
import {dependencies} from '../../package.json';
import {createDocument} from '../../src/lib/document.js';
import {basePath, exportConfig, exportPage, exportSnippet, FileNames, isRemote, nameDownload, nameFiles} from '../../src/lib/export.js';
import {addSlides} from '../../src/lib/slides.js';
import {validateConfig} from '../../src/lib/validation.js';

const REMOTE = 'https://example.com/photos/two.jpg';
const doc = addSlides(
    createDocument({loop: false, slides: [REMOTE, '/samples/dawn.svg']}),
    [{src: 'asset:1', alt: 'One', caption: 'Mine'}, {src: 'asset:2'}, {src: 'asset:1'}],
    {1: {filename: 'my photo.jpg'}, 2: {filename: 'My Photo.JPG'}},
);

test('the version is exact, as CDN links need', () => {
    expect(dependencies['image-panel']).toMatch(/^\d+\.\d+\.\d+$/);
});

test.each([
    ['https://example.com/a.jpg', true],
    ['//example.com/a.jpg', true],
    ['data:image/png;base64,AAAA', true],
    ['asset:1', false],
    ['/samples/dawn.svg', false],
    ['photos/a.jpg', false],
])('isRemote(%s) is %s', (src, expected) => {
    expect(isRemote(src)).toBe(expected);
});

describe('file names', () => {
    test('are unique even where case is ignored, and shared by slides with the same image', () => {
        expect([...nameFiles(doc).names]).toEqual([
            ['/samples/dawn.svg', 'dawn.svg'],
            ['asset:1', 'my photo.jpg'],
            ['asset:2', 'My Photo-2.JPG'],
        ]);
    });

    test.each([
        ['a/b:c?.jpg', 'a-b-c-.jpg'],
        ['100%#1.png', '100-1.png'],
        ['../../.htaccess', '-..-.htaccess'],
        ['...', 'image'],
        ['', 'image'],
    ])('"%s" becomes "%s"', (filename, expected) => {
        expect(new FileNames().add('x', filename)).toBe(expected);
    });

    test('for downloads come from the URL, with an extension from the type if needed', () => {
        const files = new FileNames();
        expect(nameDownload(files, 'https://example.com/a%20b.jpg?w=10', 'image/jpeg')).toBe('a b.jpg');
        expect(nameDownload(files, 'https://example.com/photo/123', 'image/svg+xml')).toBe('123.svg');
        expect(nameDownload(files, 'https://example.com/', 'image/webp')).toBe('image.webp');
    });
});

describe('exportConfig', () => {
    const {names} = nameFiles(doc);

    test('gives slides real paths and keeps everything else', () => {
        const config = exportConfig(doc, names, 'images');
        expect(config).toMatchObject({basePath: 'images/', loop: false});
        expect(config.$schema).toContain(`image-panel@${dependencies['image-panel']}/`);
        expect(config.slides).toEqual([
            {src: REMOTE},
            {src: 'dawn.svg'},
            {src: 'my%20photo.jpg', alt: 'One', caption: 'Mine'},
            {src: 'My%20Photo-2.JPG'},
            {src: 'my%20photo.jpg'},
        ]);
        expect(validateConfig(config)).toEqual([]);
    });

    test('leaves out the folder when there is none, or nothing to go in it', () => {
        expect(exportConfig(doc, names, '')).not.toHaveProperty('basePath');
        expect(exportConfig(createDocument([REMOTE]), new Map(), 'images/')).not.toHaveProperty('basePath');
    });

    test('basePath adds a slash only where one is missing', () => {
        expect(['', 'a', 'a/', '/'].map(basePath)).toEqual(['', 'a/', 'a/', '/']);
    });
});

describe('HTML', () => {
    const withAttributes = {...doc, editor: {attributes: {keyboard: true, swipe: false}}};

    test('has the attributes that are on, and an escaped label', () => {
        const html = exportSnippet(withAttributes, 'Me & "you"');
        expect(html).toContain('<image-panel src="slideshow.json" keyboard aria-label="Me &amp; &quot;you&quot;"');
        expect(html).not.toContain('swipe');
    });

    test('cannot be broken out of by text in the config', () => {
        const config = {slides: [{src: 'a', title: '</script><b>'}]};
        const html = exportPage(withAttributes, config, '</title>');
        expect(html).not.toContain('</script><b>');
        expect(html).not.toContain('</title></title>');
        const literal = html.match(/\.config = ([\s\S]*?);\n<\/script>/)[1];
        expect(JSON.parse(literal)).toEqual(config);
    });
});
