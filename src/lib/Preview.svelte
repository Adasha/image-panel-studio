<script>
    import {PanelPreview} from './panel-preview.js';

    let {config} = $props();

    function preview(panel)
    {
        const preview = new PanelPreview(panel);
        // Nested, so that a new config updates the preview instead of attaching another
        $effect(() => preview.update(config));
    }
</script>

<image-panel aria-label="Slideshow preview" {@attach preview}></image-panel>

<style>
    image-panel {
        display: block;
        width: 100%;
        aspect-ratio: 16 / 9;
    }
</style>
