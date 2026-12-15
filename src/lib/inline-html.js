import schema from 'image-panel/schema.json';
import {attributes, basePath, escape, exportConfig, safeJson, SCRIPT} from './export.js';
import {cssRatio, exportShape} from './shapes.js';

/** Writes the slideshow as child images, so that the first one shows even without JavaScript. */

const SETTINGS = schema.$defs.config.properties;

// The slide fields that child images have as ordinary attributes. The rest are data-*
const IMAGE_ATTRIBUTES = ['src', 'srcset', 'sizes', 'alt', 'title'];

// What the browser allows after data-. Anything else couldn't be read back as the same field
const DATA_NAME = /^[a-z][\w.]*$/i;

const isEmpty = value => value === undefined || value === null;

// As text, "false" isn't a transition or a motion
const isOff = (name, value) => value === false && ['transition', 'motion'].includes(name);

// Each of these gives null for a value that can't be written as an attribute

function slideAttribute(name, value)
{
    const text = isOff(name, value) ? 'none' : value;
    // The panel reads these back as text, so a number in a custom field would change
    if (typeof text !== 'string') return null;
    if (IMAGE_ATTRIBUTES.includes(name)) return `${name}="${escape(text)}"`;
    if (!DATA_NAME.test(name)) return null;
    return `data-${name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)}="${escape(text)}"`;
}

function panelAttribute(name, value)
{
    const attribute = SETTINGS[name]['x-attribute'];
    if (value === true) return attribute;
    if (typeof value === 'object') return null;
    return `${attribute}="${escape(isOff(name, value) ? 'none' : String(value))}"`;
}

/**
 * The HTML, and whether it needs a script for settings that can't be attributes, such as custom motion.
 * `names` and `folder` are as for `exportConfig()`.
 */
export function exportInline(doc, names, folder, label)
{
    const config = exportConfig(doc, names, folder);
    const {slides, ...settings} = config;
    delete settings.$schema;
    delete settings.basePath;
    let complete = true;
    const keep = written => {
        if (written === null) complete = false;
        return written !== null;
    };
    const write = (object, format) => Object.entries(object)
        .filter(([, value]) => !isEmpty(value))
        .map(([name, value]) => format(name, value))
        .filter(keep);

    const images = slides.map((slide, index) => {
        const src = names.has(doc.config.slides[index].src) ? basePath(folder) + slide.src : slide.src;
        // Only the first is needed before the panel takes over
        const lazy = index ? ['loading="lazy"'] : [];
        return `    <img ${[...write({...slide, src}, slideAttribute), ...lazy].join(' ')}>`;
    });
    const panel = [...write(settings, panelAttribute), attributes(doc, label)].join(' ');

    const html = `<script type="module" src="${SCRIPT}"></script>
<style>
image-panel:not(:defined) > img { display: block; width: 100%; aspect-ratio: ${cssRatio(exportShape(doc))}; object-fit: cover; }
image-panel:not(:defined) > img:not(:first-child) { display: none; }
</style>
<image-panel ${panel}>
${images.join('\n')}
</image-panel>
`;
    if (complete) return {html, scripted: false};
    return {
        html: `${html}<!-- Some settings can't be written as attributes, so this sets them all. Keep it straight after the panel -->
<script>
document.currentScript.previousElementSibling.config = ${safeJson(config)};
</script>
`,
        scripted: true,
    };
}
