<script>
    import {tick} from 'svelte';
    import {attributeSettings} from './settings.js';
    import {cssRatio} from './shapes.js';

    /** Shows the slideshow as it will be on the author's site, with none of what the editing preview changes. */
    let {config, attributes = {}, label, shape} = $props();

    let dialog;
    let open = $state(false);
    // Counts the times it's been started, to start again with a new panel
    let run = $state(0);

    export async function show()
    {
        open = true;
        // Opening focuses the first button, so that has to be there
        await tick();
        dialog.showModal();
    }

    function start(panel)
    {
        attributeSettings.forEach(({name}) => panel.toggleAttribute(name, !!attributes[name]));
        panel.config = config;
    }
</script>

<dialog bind:this={dialog} aria-label="Visitor preview" onclose={() => { open = false; }} style:--ratio={cssRatio(shape)}>
    {#if open}
        <p>
            <!-- First, as focus in the panel would hold the slideshow -->
            <button type="button" onclick={() => dialog.close()}>Close</button>
            <button type="button" onclick={() => run++}>Start again</button>
        </p>
        {#key run}
            <image-panel aria-label={label} {@attach start}></image-panel>
        {/key}
    {/if}
</dialog>

<style>
    dialog {
        box-sizing: border-box;
        width: min(94vw, calc((94vh - 5rem) * var(--ratio)));
        min-width: 14rem;
        max-width: none;
        max-height: none;
        padding: 0.75rem;
        border: 0;
        border-radius: 0.5rem;
        background: var(--surface);
        color: var(--text);
    }

    dialog::backdrop {
        background: rgb(0 0 0 / 0.75);
    }

    p {
        display: flex;
        justify-content: space-between;
        margin: 0 0 0.75rem;
    }

    image-panel {
        height: auto;
        aspect-ratio: var(--ratio);
    }
</style>
