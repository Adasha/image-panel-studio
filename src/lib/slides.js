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
