<script>
    import {tick, untrack} from 'svelte';
    import {prefersReducedMotion} from 'svelte/motion';
    import AddImages from './lib/AddImages.svelte';
    import ExportPanel from './lib/ExportPanel.svelte';
    import PanelSettings from './lib/PanelSettings.svelte';
    import Preview from './lib/Preview.svelte';
    import ProjectFile from './lib/ProjectFile.svelte';
    import SlideList from './lib/SlideList.svelte';
    import SlideSettings from './lib/SlideSettings.svelte';
    import UndoRedo from './lib/UndoRedo.svelte';
    import VisitorPreview from './lib/VisitorPreview.svelte';
    import {createDocument} from './lib/document.js';
    import {DEFAULT_LABEL} from './lib/export.js';
    import {sampleConfig} from './lib/sample.js';
    import {exportShape} from './lib/shapes.js';
    import {followSlide, slideName} from './lib/slides.js';
    import {validateConfig} from './lib/validation.js';

    let {project} = $props();

    const store = $derived(project.store);
    const config = $derived(store.doc.config);
    const previewConfig = $derived(project.urls.resolve(config));
    const errors = $derived(validateConfig(config));

    let preview = $state();
    let visitorPreview = $state();
    // The export's, until another is chosen. Trying one out doesn't change the project
    const exported = $derived(exportShape(store.doc));
    let shape = $derived(exported);
    let current = $state(0);

    // The slide being edited. The preview can play on past it, so it isn't always the one on screen
    let selected = $state(0);
    const slide = $derived(config.slides[selected]);

    let lastSlides = [];
    $effect.pre(() => {
        const {slides} = config;
        selected = followSlide(lastSlides, slides, untrack(() => selected));
        lastSlides = slides;
    });

    function select(index)
    {
        selected = index;
        preview.show(index);
    }

    /** Bring the edited slide back to the preview, once it has the edit. */
    async function showEdit()
    {
        const index = selected;
        await tick();
        if (index !== current) preview?.show(index);
    }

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
    <ProjectFile {project} />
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
                    bind:shape
                    onslidechange={index => { current = index; }}
                >
                    <button type="button" onclick={() => visitorPreview.show()}>Preview as a visitor</button>
                </Preview>
                <VisitorPreview
                    bind:this={visitorPreview}
                    config={previewConfig}
                    attributes={store.doc.editor.attributes}
                    label={store.doc.editor.export?.label ?? DEFAULT_LABEL}
                    {shape}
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
                <SlideList {project} {current} {selected} onselect={select} />
            </details>
            {#if slide}
                <details open>
                    <summary><h2>Slide settings: {slideName(store.doc, slide)}</h2></summary>
                    <!-- A new form for each slide, so nothing half-typed is carried over -->
                    {#key `${selected} ${slide.src}`}
                        <SlideSettings {project} index={selected} onedit={showEdit} />
                    {/key}
                </details>
            {/if}
            <details open>
                <summary><h2>Panel settings</h2></summary>
                <PanelSettings {store} />
            </details>
            {#if config.slides.length}
                <details open>
                    <summary><h2>Export</h2></summary>
                    <ExportPanel {project} />
                </details>
            {/if}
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
        overflow-wrap: anywhere;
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
