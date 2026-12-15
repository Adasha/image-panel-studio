/** Edits to the slide list. Each takes a document and returns a new one, for `DocumentStore.change()`. */

const ASSET = 'asset:';

/** The slide `src` for an added image, which is stored under `id`. */
export const assetSrc = id => ASSET + id;

/** The id of the added image a `src` refers to, or null if it's an ordinary URL. */
export const assetId = src => src.startsWith(ASSET) ? src.slice(ASSET.length) : null;

const withSlides = (doc, slides) => ({...doc, config: {...doc.config, slides}});

/** Add slides to the end, with the details of any new assets they use. */
export function addSlides(doc, slides, assets = {})
{
    if (!slides.length) return doc;
    return {...withSlides(doc, [...doc.config.slides, ...slides]), assets: {...doc.assets, ...assets}};
}

/** Change where slides get their images, from `[old src, new src]` pairs. */
export function replaceSources(doc, pairs)
{
    const sources = new Map(pairs);
    return withSlides(doc, doc.config.slides.map(slide => ({...slide, src: sources.get(slide.src) ?? slide.src})));
}

/** Remove a slide, and its asset if no other slide uses it. */
export function removeSlide(doc, index)
{
    const slides = doc.config.slides.toSpliced(index, 1);
    const next = withSlides(doc, slides);
    const id = assetId(doc.config.slides[index].src);
    if (id === null || slides.some(slide => assetId(slide.src) === id)) return next;

    const assets = {...doc.assets};
    delete assets[id];
    return {...next, assets};
}

/** Move a slide so that it ends up at index `to`. */
export function moveSlide(doc, from, to)
{
    const {slides} = doc.config;
    if (from === to || to < 0 || to >= slides.length) return doc;
    return withSlides(doc, slides.toSpliced(from, 1).toSpliced(to, 0, slides[from]));
}

/** A short name for a slide: its title, or its file's name. */
export function slideName(doc, {title, src})
{
    return title || doc.assets[assetId(src)]?.filename || src.split(/[?#]/)[0].split('/').at(-1) || src;
}

/** Copy details read from a slide's file into the fields it doesn't have. An empty alt text counts as having one. */
export function fillSlide(doc, index, details)
{
    const slide = doc.config.slides[index];
    const missing = Object.entries(details).filter(([field]) => isMissing(slide[field]));
    if (!missing.length) return doc;
    return withSlides(doc, doc.config.slides.with(index, {...slide, ...Object.fromEntries(missing)}));
}

export const isMissing = value => value === undefined || value === null;

/**
 * Where the slide at `index` in `previous` is in `next`. Slides that weren't edited are the same objects in both.
 * An edited slide is looked for in the same place, and a removed one gives way to the slide that followed it.
 */
export function followSlide(previous, next, index)
{
    const slide = previous[index];
    if (next[index] === slide) return index;
    const moved = next.indexOf(slide);
    return moved === -1 ? Math.max(0, Math.min(index, next.length - 1)) : moved;
}

/**
 * Gives each slide in the list a key that stays the same when it's moved or edited. Editing a slide replaces its
 * object, so that can't be the key.
 */
export class SlideKeys
{
    #slides = [];
    #keys = [];
    #last = 0;

    /** The keys for a list, following on from the last list it was given. */
    update(slides)
    {
        const current = new Set(slides);
        const used = new Set();
        const keys = slides.map((slide, index) => {
            const key = this.#keys[this.#find(slide, index, slides.length, current)];
            const next = key === undefined || used.has(key) ? ++this.#last : key;
            used.add(next);
            return next;
        });
        this.#slides = slides;
        this.#keys = keys;
        return keys;
    }

    /** Where a slide was in the last list, or -1 if it's new. */
    #find(slide, index, length, current)
    {
        const before = this.#slides[index];
        if (before === slide) return index;
        const moved = this.#slides.indexOf(slide);
        if (moved !== -1) return moved;
        // Edited, if the slide that was here has gone and the list is as long as it was
        return this.#slides.length === length && !current.has(before) ? index : -1;
    }
}
