import {dependencies} from '../../package.json';
import {cssRatio, exportShape} from './shapes.js';
import {assetId} from './slides.js';

/** Turns the project into what goes on the author's site: a config, and the HTML to show it. */

// The studio pins an exact version, so an export gets the one it was previewed with
const VERSION = dependencies['image-panel'];
export const SCRIPT = `https://cdn.jsdelivr.net/npm/image-panel@${VERSION}/dist/image-panel.esm.js`;
const SCHEMA = `https://unpkg.com/image-panel@${VERSION}/schema/image-panel.schema.json`;

export const CONFIG_NAME = 'slideshow.json';
export const DEFAULT_FOLDER = 'images/';
export const DEFAULT_LABEL = 'Slideshow';

/** Whether a slide's image is already online somewhere, rather than a file that goes with the export. */
export const isRemote = src => assetId(src) === null && /^([a-z][a-z\d+.-]*:|\/\/)/i.test(src);

/** The last part of a URL's path, decoded if it can be. */
function urlFilename(src)
{
    const name = src.split(/[?#]/)[0].split('/').at(-1);
    try
    {
        return decodeURIComponent(name);
    }
    catch
    {
        return name;
    }
}

/** Gives image files names that work on any system, and are all different. */
export class FileNames
{
    /** The names given so far, by slide `src`. */
    names = new Map();

    #used = new Set();

    add(src, filename)
    {
        if (this.names.has(src)) return this.names.get(src);

        const safe = filename.normalize()
            // eslint-disable-next-line no-control-regex
            .replace(/[\\/:*?"<>|#%\u0000-\u001f]+/g, '-')
            .replace(/^[.\s]+|[.\s]+$/g, '') || 'image';
        const dot = safe.lastIndexOf('.');
        const [stem, extension] = dot > 0 ? [safe.slice(0, dot), safe.slice(dot)] : [safe, ''];

        let name = safe;
        // Some systems don't tell upper and lower case apart
        for (let count = 2; this.#used.has(name.toLowerCase()); count++) name = `${stem}-${count}${extension}`;
        this.#used.add(name.toLowerCase());
        this.names.set(src, name);
        return name;
    }
}

/** Name the files that go with an export: added images, and any that came with the studio. */
export function nameFiles(doc)
{
    const files = new FileNames();
    for (const {src} of doc.config.slides)
    {
        if (!isRemote(src)) files.add(src, doc.assets[assetId(src)]?.filename ?? urlFilename(src));
    }
    return files;
}

/** Name a downloaded image after its URL, with an extension from its type if the URL doesn't have one. */
export function nameDownload(files, src, type)
{
    const name = urlFilename(src);
    const extension = type.split('/')[1]?.match(/^[a-z\d]+/i)?.[0] ?? '';
    return files.add(src, /\.[a-z\d]{2,5}$/i.test(name) || !extension ? name : `${name || 'image'}.${extension}`);
}

/** A folder as a config's `basePath`, which needs the slash at the end. */
export const basePath = folder => folder && !folder.endsWith('/') ? `${folder}/` : folder;

/** The config with real paths. `names` maps each `src` that's now a file in `folder` to its name. */
export function exportConfig({config}, names, folder)
{
    const {slides, ...settings} = config;
    delete settings.$schema;
    delete settings.basePath;
    const base = names.size ? basePath(folder) : '';
    return {
        $schema: SCHEMA,
        ...(base && {basePath: base}),
        ...settings,
        slides: slides.map(slide => names.has(slide.src) ? {...slide, src: encodeURIComponent(names.get(slide.src))} : slide),
    };
}

export const toJson = config => `${JSON.stringify(config, null, 2)}\n`;

const ENTITIES = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'};
export const escape = text => text.replace(/[&<>"]/g, character => ENTITIES[character]);

/** A config to go in a script, where its text mustn't be able to end the script. */
export const safeJson = config => toJson(config).trimEnd().replaceAll('<', '\\u003c');

/** The settings that only exist as attributes, and the panel's label and size. */
export function attributes(doc, label)
{
    const {editor} = doc;
    const switches = Object.entries(editor.attributes ?? {}).filter(([, on]) => on).map(([name]) => name);
    return [
        ...switches,
        `aria-label="${escape(label)}"`,
        // Without a size, the panel would have no height in most pages
        `style="height: auto; aspect-ratio: ${cssRatio(exportShape(doc))};"`,
    ].join(' ');
}

/** HTML that shows the exported JSON file. */
export const exportSnippet = (doc, label) => `<script type="module" src="${SCRIPT}"></script>
<image-panel src="${CONFIG_NAME}" ${attributes(doc, label)}></image-panel>
`;

/**
 * A whole page showing the slideshow. The config is in the page, because browsers won't load a JSON file
 * into a page that's opened from a folder instead of a server.
 */
export function exportPage(doc, config, label)
{
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>${escape(label)}</title>
<script type="module" src="${SCRIPT}"></script>
<style>
body { margin: 0; }
image-panel { max-width: calc(100vh * ${cssRatio(exportShape(doc))}); margin: auto; }
</style>
</head>
<body>
<image-panel ${attributes(doc, label)}></image-panel>
<!-- The same settings as ${CONFIG_NAME}, kept here so that this page also works without a web server -->
<script type="module">
document.querySelector('image-panel').config = ${safeJson(config)};
</script>
</body>
</html>
`;
}
