/**
 * The project document: `{config, assets, editor}`.
 *
 * - `config` is the image-panel config, and must stay valid against its schema.
 * - `assets` describes the added images, by id. The image data itself is stored elsewhere.
 * - `editor` is for anything else that belongs to the project. It's never exported.
 *
 * Documents are never changed in place. An edit makes a new one that shares every part it didn't touch,
 * so comparing parts with `===` shows what changed.
 */

/** Make a document from an image-panel config: an object, or just an array of slides. */
export function createDocument(config = {})
{
    const {slides = [], ...settings} = Array.isArray(config) ? {slides: config} : config;
    return structuredClone({
        config: {
            ...settings,
            // Always objects, so that slide fields can be set by path
            slides: slides.map(slide => typeof slide === 'string' ? {src: slide} : slide),
        },
        assets: {},
        editor: {},
    });
}

/**
 * Copy `target` with the value at `path` replaced, for example `setIn(doc, ['config', 'slides', 0, 'alt'], 'A lake')`.
 * Setting `undefined` removes the key, which is how a slide field goes back to inheriting.
 * Missing objects along the path are created. Returns `target` itself if nothing changed.
 */
export function setIn(target, path, value)
{
    if (!path.length) return value;

    const [key, ...rest] = path;
    if (Array.isArray(target) && !(Number.isInteger(key) && key >= 0 && key < target.length))
    {
        throw new RangeError(`No item ${String(key)} in a list of ${target.length}`);
    }

    const current = target?.[key];
    // Nothing to remove, so don't create the objects leading to it
    if (value === undefined && current === undefined && !Array.isArray(target)) return target;

    const next = setIn(current, rest, value);
    if (Object.is(next, current)) return target;

    if (Array.isArray(target))
    {
        if (next === undefined) throw new TypeError('List items can\'t be unset. Replace the list without the item instead');
        return target.with(key, next);
    }

    const copy = {...target};
    if (next === undefined) delete copy[key];
    else copy[key] = next;
    return copy;
}
