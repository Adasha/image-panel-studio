<script>
    import {PanelPreview} from './panel-preview.js';
    import {attributeSettings} from './settings.js';
    import {cssRatio, DEFAULT_SHAPE, shapes} from './shapes.js';

    /**
     * `attributes` has the options that aren't part of the config, by attribute name.
     * `onslidechange` is called with the index of each slide as it's shown. `children` go with the controls.
     */
    let {config, attributes = {}, shape = $bindable(DEFAULT_SHAPE), onslidechange, children} = $props();

    const id = $props.id();
    let panel;
    let playing = $state(false);

    /** Go to a slide. */
    export function show(index)
    {
        panel.goTo(index);
    }

    function preview(element)
    {
        const preview = new PanelPreview(element);
        // Nested, so that a new config updates the preview instead of attaching another
        $effect(() => preview.update(config));
        $effect(() => attributeSettings.forEach(({name}) => element.toggleAttribute(name, !!attributes[name])));
    }
</script>

<div class="frame" style:--ratio={cssRatio(shape)}>
    <image-panel
        bind:this={panel}
        aria-label="Slideshow preview"
        onslidechange={event => onslidechange?.(event.detail.index)}
        onplay={() => { playing = true; }}
        onpause={() => { playing = false; }}
        {@attach preview}
    ></image-panel>
</div>
<p>
    <button type="button" onclick={() => playing ? panel.pause() : panel.play()}>{playing ? 'Pause' : 'Play'}</button>
    <label for="{id}-shape">Preview shape</label>
    <select id="{id}-shape" bind:value={shape}>
        {#each shapes as option (option)}
            <option>{option}</option>
        {/each}
    </select>
    {@render children?.()}
</p>

<style>
    /* Can be dragged narrower, to see the slideshow at other sizes */
    .frame {
        width: min(100%, calc(75vh * var(--ratio)));
        min-width: 6rem;
        max-width: 100%;
        margin: 0 auto;
        overflow: hidden;
        resize: horizontal;
    }

    image-panel {
        display: block;
        width: 100%;
        height: auto;
        aspect-ratio: var(--ratio);
    }

    p {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem;
        margin: 0.5rem 0 0;
    }
</style>
