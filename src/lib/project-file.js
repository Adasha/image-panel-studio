import schema from 'image-panel/schema.json';
import {createDocument} from './document.js';
import {basePath, CONFIG_NAME, FileNames} from './export.js';
import {attributeSettings} from './settings.js';
import {shapes} from './shapes.js';
import {assetId, assetSrc} from './slides.js';
import {validateConfig} from './validation.js';
import {bytesToText, readZip, ZipWriter} from './zip.js';

/**
 * Project files: a zip with `project.json` and the added images. A slideshow's config can be opened too,
 * on its own or in an exported zip. Files can come from anyone, so nothing in them is trusted.
 */

const FORMAT_VERSION = 1;
const PROJECT_NAME = 'project.json';
const FOLDER = 'images/';

const CONFIG_KEYS = Object.keys(schema.$defs.config.properties);

/** A reason a file can't be opened, in words for the author. */
export class OpenError extends Error {}

/** Make a project file. `urls` gives added images' data. */
export async function makeProjectFile({config, assets, editor}, urls)
{
    const zip = new ZipWriter();
    const names = new FileNames();
    const listed = {};
    // Only the images in use: a removed one is kept for undo, but isn't in the document
    for (const [id, asset] of Object.entries(assets))
    {
        const file = FOLDER + names.add(id, asset.filename);
        await zip.add(file, await (await fetch(urls.url(assetSrc(id)))).blob());
        listed[id] = {...asset, file};
    }
    const project = {formatVersion: FORMAT_VERSION, config, assets: listed, editor};
    await zip.add(PROJECT_NAME, `${JSON.stringify(project, null, 2)}\n`);
    return zip.finish();
}

function parseJson(text)
{
    try
    {
        return JSON.parse(text);
    }
    catch
    {
        throw new OpenError('It isn’t valid JSON.');
    }
}

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);

/** Check a config, leaving out settings image-panel doesn't have. Returns the rest, and the names left out. */
export function cleanConfig(value)
{
    if (!Array.isArray(value) && !(isObject(value) && Array.isArray(value.slides)))
    {
        throw new OpenError('It doesn’t have a list of slides.');
    }
    const config = Array.isArray(value) ? {slides: value} : value;
    const dropped = Object.keys(config).filter(key => !CONFIG_KEYS.includes(key));
    const kept = Object.fromEntries(Object.entries(config).filter(([key]) => !dropped.includes(key)));

    const [error] = validateConfig(kept);
    if (error) throw new OpenError(`It has a value image-panel doesn’t accept, at ${error.instancePath.slice(1) || 'the top level'}.`);
    return {config: kept, dropped};
}

/** The parts of `editor` the studio knows. Attributes matter most, as their names end up in exported HTML. */
function cleanEditor({attributes, export: options} = {})
{
    const on = attributeSettings.filter(({name}) => attributes?.[name] === true).map(({name}) => [name, true]);
    const texts = ['label', 'folder'].filter(name => typeof options?.[name] === 'string').map(name => [name, options[name]]);
    // This one goes into a style
    if (shapes.includes(options?.shape)) texts.push(['shape', options.shape]);
    return {
        ...(on.length && {attributes: Object.fromEntries(on)}),
        ...(texts.length && {export: Object.fromEntries(texts)}),
    };
}

const TYPES = {svg: 'image/svg+xml', jpg: 'image/jpeg', ico: 'image/x-icon'};

/** An image's bytes as a file. Browsers recognise most images without the right type, but not an SVG. */
function imageFile(path, bytes, {filename, type} = {})
{
    const extension = path.split('.').at(-1).toLowerCase();
    return new File(
        [bytes],
        typeof filename === 'string' ? filename : path.split('/').at(-1),
        {type: String(type).startsWith('image/') ? type : TYPES[extension] ?? `image/${extension}`},
    );
}

/** Open `project.json`. `files` has the rest of the zip, by path from the project. */
function readProject(project, files)
{
    if (!isObject(project) || !Number.isInteger(project.formatVersion)) throw new OpenError('It isn’t a project from the studio.');
    if (project.formatVersion > FORMAT_VERSION) throw new OpenError('It was made with a newer version of the studio.');

    const {config, dropped} = cleanConfig(project.config);
    const images = new Map();
    for (const {src} of createDocument(config).config.slides)
    {
        const id = assetId(src);
        if (id === null || images.has(src)) continue;
        const asset = Object.hasOwn(project.assets ?? {}, id) ? project.assets[id] : null;
        const bytes = files.get(asset?.file);
        if (!bytes) throw new OpenError('One of its images is missing.');
        images.set(src, imageFile(asset.file, bytes, asset));
    }
    return {doc: {...createDocument(config), editor: cleanEditor(isObject(project.editor) ? project.editor : {})}, images, dropped, missing: []};
}

// Stands in for wherever the config came from, to tell its own files from ones on other sites
const HERE = 'https://config.invalid/';

/** Open a slideshow's config. `files` has the images that came with it, by path from the config. */
function readConfig(value, files = new Map())
{
    const {config, dropped} = cleanConfig(value);
    const {basePath: folder = '', ...settings} = config;
    delete settings.$schema;
    const doc = createDocument(settings);
    const images = new Map();
    const missing = [];

    let base = HERE;
    try
    {
        base = new URL(folder, HERE).href;
    }
    catch
    {
        // Not a URL, so the images will be reported as missing
    }

    /** An address on another site in full, or null for one of the config's own files. */
    const online = path => {
        const url = new URL(path, base);
        return url.origin === new URL(HERE).origin ? null : url.href;
    };
    const locate = src => {
        try
        {
            const url = online(src);
            if (url) return url;
            const path = decodeURIComponent(new URL(src, base).pathname.slice(1));
            if (!files.has(path)) return null;
            images.set(src, imageFile(path, files.get(path)));
            return src;
        }
        catch
        {
            return null;
        }
    };

    doc.config.slides = doc.config.slides.map(slide => {
        const src = assetId(slide.src) === null ? locate(slide.src) : null;
        if (src === null) missing.push(slide.src);
        return {...slide, src: src ?? slide.src, ...(slide.srcset && {srcset: resolveSrcset(slide.srcset, online)})};
    });
    // So that exporting gives the same paths again
    if (folder && !online('')) doc.editor = {export: {folder: basePath(folder)}};
    return {doc, images, dropped, missing: [...new Set(missing)]};
}

/** Each candidate is a URL and an optional size. Commas only separate them when there's a space too. */
function resolveSrcset(srcset, online)
{
    return srcset.trim().split(/,\s+/).map(candidate => {
        const [url, ...size] = candidate.split(/\s+/);
        try
        {
            return [online(url) ?? url, ...size].join(' ');
        }
        catch
        {
            return candidate;
        }
    }).join(', ');
}

/**
 * Read a project file, an exported zip or a config. Resolves to:
 * - `doc`, the document, with no assets yet
 * - `images`, the files to add, by the slide `src` that refers to each
 * - `dropped`, the names of settings that were left out
 * - `missing`, the slide images that didn't come with a config
 *
 * Rejects with an `OpenError` if it can't be opened.
 */
export async function readProjectFile(file)
{
    const start = new Uint8Array(await file.slice(0, 2).arrayBuffer());
    if (String.fromCharCode(...start) !== 'PK') return readConfig(parseJson(await file.text()));

    let files;
    try
    {
        files = await readZip(file);
    }
    catch
    {
        throw new OpenError('The zip is damaged.');
    }
    for (const [name, read] of [[PROJECT_NAME, readProject], [CONFIG_NAME, readConfig]])
    {
        // Zipping a folder again can put everything inside another one
        const path = [...files.keys()].filter(path => path === name || path.endsWith(`/${name}`))
            .toSorted((a, b) => a.length - b.length)[0];
        if (!path) continue;
        const root = path.slice(0, -name.length);
        const inside = [...files].filter(([path]) => path.startsWith(root)).map(([path, bytes]) => [path.slice(root.length), bytes]);
        return read(parseJson(bytesToText(files.get(path))), new Map(inside));
    }
    throw new OpenError('It doesn’t have a project or a slideshow in it.');
}
