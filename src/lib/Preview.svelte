<script>
    import {PanelPreview} from './panel-preview.js';
    import {attributeSettings} from './settings.js';

    /**
     * `attributes` has the options that aren't part of the config, by attribute name.
     * `onslidechange` is called with the index of each slide as it's shown.
     */
    let {config, attributes = {}, onslidechange} = $props();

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

<image-panel
    bind:this={panel}
    aria-label="Slideshow preview"
    onslidechange={event => onslidechange?.(event.detail.index)}
    onplay={() => { playing = true; }}
    onpause={() => { playing = false; }}
    {@attach preview}
></image-panel>
<p>
    <button type="button" onclick={() => playing ? panel.pause() : panel.play()}>{playing ? 'Pause' : 'Play'}</button>
</p>

<style>
    image-panel {
        display: block;
        width: 100%;
        aspect-ratio: 16 / 9;
    }

    p {
        margin: 0.5rem 0 0;
    }
</style>
