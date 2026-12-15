<script>
    import {PanelPreview} from './panel-preview.js';

    /** `onslidechange` is called with the index of each slide as it's shown. */
    let {config, onslidechange} = $props();

    let panel;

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
    }
</script>

<image-panel
    bind:this={panel}
    aria-label="Slideshow preview"
    onslidechange={event => onslidechange?.(event.detail.index)}
    {@attach preview}
></image-panel>

<style>
    image-panel {
        display: block;
        width: 100%;
        aspect-ratio: 16 / 9;
    }
</style>
