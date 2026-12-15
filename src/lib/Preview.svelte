<script>
    let {config} = $props();

    // Setting config restarts playback, so live-safe edits will need a separate path
    function applyConfig(panel)
    {
        panel.config = config;
    }
</script>

<image-panel aria-label="Slideshow preview" {@attach applyConfig}></image-panel>

<style>
    image-panel {
        display: block;
        width: 100%;
        aspect-ratio: 16 / 9;
    }
</style>
