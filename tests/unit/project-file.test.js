import {describe, expect, test} from 'vitest';
import {AssetUrls} from '../../src/lib/asset-urls.js';
import {makeBundle} from '../../src/lib/bundle.js';
import {createDocument} from '../../src/lib/document.js';
import {makeProjectFile, OpenError, readProjectFile} from '../../src/lib/project-file.js';
import {addSlides} from '../../src/lib/slides.js';
import {bytesToText, readZip, ZipWriter} from '../../src/lib/zip.js';

const json = value => new File([JSON.stringify(value)], 'config.json');
async function zip(files)
{
    const writer = new ZipWriter();
    for (const [name, content] of Object.entries(files)) await writer.add(name, typeof content === 'string' ? content : JSON.stringify(content));
    return writer.finish();
}
const project = changes => ({
    formatVersion: 1,
    config: {slides: [{src: 'asset:1'}]},
    assets: {1: {filename: 'a.svg', type: 'image/svg+xml', file: 'images/a.svg'}},
    editor: {},
    ...changes,
});
const open = changes => zip({'project.json': project(changes), 'images/a.svg': '<svg/>'}).then(readProjectFile);

const doc = {
    ...addSlides(
        createDocument({loop: false, slides: ['https://example.com/r.jpg']}),
        [{src: 'asset:1', caption: 'Mine'}, {src: 'asset:2'}],
        {1: {filename: 'a.svg', type: 'image/svg+xml'}, 2: {filename: 'A.svg', type: 'image/svg+xml'}},
    ),
    editor: {attributes: {keyboard: true}, export: {label: 'Hills', shape: '4:3'}},
};
const urls = new AssetUrls();
urls.add('1', new Blob(['one']));
urls.add('2', new Blob(['two']));

describe('project files', () => {
    test('come back as they were saved', async () => {
        const file = await makeProjectFile(doc, urls);
        expect([...(await readZip(file)).keys()]).toEqual(['images/a.svg', 'images/A-2.svg', 'project.json']);
        const opened = await readProjectFile(file);
        expect(opened.doc.config).toEqual(doc.config);
        expect(opened.doc.editor).toEqual(doc.editor);
        expect([opened.dropped, opened.missing]).toEqual([[], []]);
        const images = [...opened.images].map(async ([src, image]) => [src, image.name, image.type, await image.text()]);
        expect(await Promise.all(images)).toEqual([
            ['asset:1', 'a.svg', 'image/svg+xml', 'one'],
            ['asset:2', 'A.svg', 'image/svg+xml', 'two'],
        ]);
    });

    test('open when zipped again inside a folder', async () => {
        const file = await zip({'copy/project.json': project(), 'copy/images/a.svg': '<svg/>', '__MACOSX/project.json': 'x'});
        expect((await readProjectFile(file)).images.size).toBe(1);
    });

    test('only keep the editor settings the studio knows', async () => {
        const {doc} = await open({editor: {
            attributes: {swipe: true, keyboard: 'yes', 'onclick="alert(1)"': true, src: true},
            export: {label: 5, folder: 'a/', shape: '1:1;"><script>', other: 'x'},
            junk: 1,
        }});
        expect(doc.editor).toEqual({attributes: {swipe: true}, export: {folder: 'a/'}});
    });

    test.each([
        ['a newer version', {formatVersion: 2}, 'newer version'],
        ['no version', {formatVersion: undefined}, 'isn’t a project'],
        ['a missing image', {assets: {}}, 'missing'],
        ['no config', {config: null}, 'list of slides'],
        ['a value of the wrong type', {config: {interval: 'x', slides: []}}, 'interval'],
    ])('are refused with %s', async (name, changes, message) => {
        const error = await open(changes).catch(error => error);
        expect(error).toBeInstanceOf(OpenError);
        expect(error.message).toContain(message);
    });

    test('are refused when they are something else', async () => {
        for (const file of [new Blob(['PK nonsense']), new Blob(['Hello']), await zip({'a.txt': 'x'}), json({a: 1})])
        {
            await expect(readProjectFile(file)).rejects.toThrow(OpenError);
        }
    });
});

describe('configs', () => {
    test('lose settings image-panel does not have, but slides keep their own fields', async () => {
        const {doc, dropped} = await readProjectFile(json({
            $schema: 'x', loop: false, theme: 'dark', note: 1, slides: [{src: 'https://example.com/a.jpg', link: '/a'}],
        }));
        expect(dropped).toEqual(['theme', 'note']);
        expect(doc.config).toEqual({loop: false, slides: [{src: 'https://example.com/a.jpg', link: '/a'}]});
    });

    test('have their folder added to slide addresses', async () => {
        const {doc, missing} = await readProjectFile(json({
            basePath: 'https://example.com/photos/',
            slides: ['a.jpg', {src: '/b.jpg', srcset: 'b-1.jpg 1x, https://cdn.example/b,2.jpg 2x'}, 'https://other.example/c.jpg'],
        }));
        expect(missing).toEqual([]);
        expect(doc.config.basePath).toBeUndefined();
        expect(doc.config.slides).toEqual([
            {src: 'https://example.com/photos/a.jpg'},
            {src: 'https://example.com/b.jpg', srcset: 'https://example.com/photos/b-1.jpg 1x, https://cdn.example/b,2.jpg 2x'},
            {src: 'https://other.example/c.jpg'},
        ]);
    });

    test('can be a list, and report images that are not in the file', async () => {
        expect(await readProjectFile(json(['a.jpg', {src: 'a.jpg'}, 'asset:1']))).toMatchObject({missing: ['a.jpg', 'asset:1']});
        const {doc} = await readProjectFile(json({basePath: 'media', slides: ['a.jpg']}));
        expect(doc.editor).toEqual({export: {folder: 'media/'}});
    });

    test('open from an exported zip, with its images', async () => {
        const local = {...doc, config: {...doc.config, slides: doc.config.slides.slice(1)}};
        const {blob} = await makeBundle(local, urls, 'Hills');
        const {doc: opened, images, missing} = await readProjectFile(blob);
        expect(missing).toEqual([]);
        expect(opened.config.loop).toBe(false);
        expect(await Promise.all([...images.values()].map(image => image.text()))).toEqual(['one', 'two']);
        expect(bytesToText((await readZip(blob)).get('index.html'))).toContain('keyboard');
    });
});
