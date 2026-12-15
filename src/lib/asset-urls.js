import {assetId} from './slides.js';

/**
 * Gives added images `blob:` URLs, so they can be shown. The URLs last until the page closes, even for
 * images that have been removed, because undo can bring those back.
 */
export class AssetUrls
{
    #urls = new Map();
    #resolved = new WeakMap();  // slide or slide list -> the same with real URLs

    add(id, blob)
    {
        this.#urls.set(id, URL.createObjectURL(blob));
    }

    /** A URL that can be loaded, for any slide's `src`. */
    url(src)
    {
        return this.#urls.get(assetId(src)) ?? src;
    }

    /** Copy a config with real URLs. Slides that haven't changed give the same objects each time, as the preview needs. */
    resolve(config)
    {
        const slides = this.#once(config.slides, () => config.slides.map(slide => {
            const src = this.url(slide.src);
            return src === slide.src ? slide : this.#once(slide, () => ({...slide, src}));
        }));
        return {...config, slides};
    }

    #once(key, make)
    {
        if (!this.#resolved.has(key)) this.#resolved.set(key, make());
        return this.#resolved.get(key);
    }
}
