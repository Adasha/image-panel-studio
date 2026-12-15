<script>
    import {prefersReducedMotion} from 'svelte/motion';
    import AddImages from './lib/AddImages.svelte';
    import PanelSettings from './lib/PanelSettings.svelte';
    import Preview from './lib/Preview.svelte';
    import SlideList from './lib/SlideList.svelte';
    import UndoRedo from './lib/UndoRedo.svelte';
    import {createDocument} from './lib/document.js';
    import {sampleConfig} from './lib/sample.js';
    import {validateConfig} from './lib/validation.js';

    let {project} = $props();

    const store = $derived(project.store);
    const config = $derived(store.doc.config);
    const previewConfig = $derived(project.urls.resolve(config));
    const errors = $derived(validateConfig(config));

    let preview = $state();
    let current = $state(0);

    $effect(() => {
        // Read here, because save() doesn't always get as far as reading it
        void store.doc;
        project.save();
    });

    function addSamples()
    {
        store.change(doc => ({...doc, config: createDocument(sampleConfig).config}));
    }
</script>

<main>
    <header>
        <h1>image-panel studio</h1>
        <UndoRedo {store} />
    </header>
    {#if project.warning}
        <p role="alert">{project.warning}</p>
    {/if}
    {#if errors.length}
        <p role="alert">The config has {errors.length} validation error(s).</p>
    {/if}
    <div class="columns">
        <div class="preview">
            {#if config.slides.length}
                <Preview
                    bind:this={preview}
                    config={previewConfig}
                    attributes={store.doc.editor.attributes}
                    onslidechange={index => { current = index; }}
                />
                {#if prefersReducedMotion.current}
                    <p>Your system is set to reduce motion, so the preview doesn’t show transitions or motion.</p>
                {/if}
            {:else}
                <div class="empty">
                    <p>Add some images to start a slideshow.</p>
                    <button onclick={addSamples}>Try it with samples</button>
                </div>
            {/if}
        </div>
        <div class="editor">
            <details open>
                <summary><h2>Slides</h2></summary>
                <AddImages {project} />
                <SlideList {project} {current} onselect={index => preview.show(index)} />
            </details>
            <details open>
                <summary><h2>Panel settings</h2></summary>
                <PanelSettings {store} />
            </details>
        </div>
    </div>
</main>

<style>
    main {
        max-width: 80rem;
        margin: 0 auto;
        padding: 1.5rem;
    }

    header {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        margin-bottom: 1.5rem;
    }

    h1,
    h2 {
        margin: 0;
    }

    summary {
        margin-bottom: 0.75rem;
        cursor: pointer;
    }

    summary h2 {
        display: inline;
    }

    .columns {
        display: grid;
        gap: 1.5rem;
    }

    .editor {
        display: grid;
        align-content: start;
        gap: 1.5rem;
        min-width: 0;
    }

    .empty {
        display: grid;
        place-content: center;
        justify-items: center;
        aspect-ratio: 16 / 9;
        border-radius: 0.5rem;
        background: color-mix(in srgb, CanvasText 8%, Canvas);
    }

    @media (width >= 56rem) {
        .columns {
            grid-template-columns: minmax(0, 1fr) 24rem;
        }

        /* Stays in view beside a long list */
        .preview {
            position: sticky;
            top: 1.5rem;
            align-self: start;
        }
    }
</style>
