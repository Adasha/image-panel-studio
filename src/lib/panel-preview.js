import schema from 'image-panel/schema.json';

const SETTINGS = schema.$defs.config.properties;

// Applied without interrupting playback: they only matter to the countdown or the next change of slide.
// They're set as attributes and kept out of the panel's config, because an attribute beats the config.
// With a setting in both, unsetting it would bring back whatever the config last had.
const LIVE = ['interval', 'transition', 'transitionDuration', 'transitionEasing', 'loop'];

// Handled separately, or of no use while editing. Shuffling would stop the slide on screen matching the document
const NOT_LOADED = ['$schema', 'autoplay', 'startIndex', 'shuffle'];

// Anything else reloads the panel, including settings added to image-panel later
const loads = key => !LIVE.includes(key) && !NOT_LOADED.includes(key);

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

/** Keeps an `<image-panel>` showing a config as it's edited, reloading the panel only when it has to. */
export class PanelPreview
{
    #panel;
    #config = null;
    #index = 0;             // the slide last loaded at, for when the panel isn't showing one yet
    #instant = false;       // a reload is waiting to show its slide, without a transition

    constructor(panel)
    {
        this.#panel = panel;
        panel.addEventListener('slidechange', () => {
            if (!this.#instant) return;
            // The panel reads the duration straight after this event
            queueMicrotask(() => {
                this.#instant = false;
                this.#setAttribute('transitionDuration');
            });
        });
    }

    /** Show a config, which must not be changed in place afterwards: what to update is worked out with `===`. */
    update(config)
    {
        const previous = this.#config;
        if (config === previous) return;
        this.#config = config;

        const keys = Object.keys({...previous, ...config});
        const changed = keys.filter(key => config[key] !== previous?.[key]);

        if (!previous)
        {
            this.#load(config.startIndex ?? 0);
        }
        else if (changed.some(loads))
        {
            const {currentIndex} = this.#panel;
            const index = currentIndex < 0 ? this.#index : currentIndex;
            this.#instant = true;
            this.#setAttribute('transitionDuration');
            this.#load(followSlide(previous.slides, config.slides, index));
        }

        changed.filter(key => LIVE.includes(key)).forEach(key => this.#setAttribute(key));

        // Only when the setting itself changes, so other edits leave a paused preview paused
        if (!!config.autoplay !== !!previous?.autoplay)
        {
            if (config.autoplay) this.#panel.play();
            else this.#panel.pause();
        }
    }

    #load(index)
    {
        this.#index = index;
        const settings = Object.entries(this.#config).filter(([key]) => loads(key));
        this.#panel.config = {...Object.fromEntries(settings), startIndex: index};
    }

    #setAttribute(key)
    {
        const name = SETTINGS[key]['x-attribute'];
        const value = key === 'transitionDuration' && this.#instant ? 0 : this.#config[key];
        if (value === undefined) this.#panel.removeAttribute(name);
        // As an attribute, "false" isn't a transition, so the panel would fall back to a fade
        else if (key === 'transition' && value === false) this.#panel.setAttribute(name, 'none');
        else this.#panel.setAttribute(name, value);
    }
}
