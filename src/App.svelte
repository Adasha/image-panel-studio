<script>
    import {tick, untrack} from 'svelte';
    import {prefersReducedMotion} from 'svelte/motion';
    import AddImages from './lib/AddImages.svelte';
    import ExportPanel from './lib/ExportPanel.svelte';
    import PanelSettings from './lib/PanelSettings.svelte';
    import Preview from './lib/Preview.svelte';
    import ProjectFile from './lib/ProjectFile.svelte';
    import SiteHeader from './lib/SiteHeader.svelte';
    import SlideList from './lib/SlideList.svelte';
    import SlideSettings from './lib/SlideSettings.svelte';
    import Tabs from './lib/Tabs.svelte';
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

    const tabs = [['slide', 'Slide'], ['panel', 'Panel'], ['export', 'Export']];
    let tab = $state('slide');

    let lastSlides = [];
    $effect.pre(() => {
        const {slides} = config;
        selected = followSlide(lastSlides, slides, untrack(() => selected));
        lastSlides = slides;
    });

    function select(index)
    {
        selected = index;
        tab = 'slide';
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

<SiteHeader />
<main>
    <header>
        <h1>image-panel studio</h1>
        <ProjectFile {project} />
        <UndoRedo {store} />
        {#if project.warning}
            <p class="message" role="alert">{project.warning}</p>
        {/if}
        {#if errors.length}
            <p class="message" role="alert">The config has {errors.length} validation error(s).</p>
        {/if}
    </header>
    <section class="slides" aria-labelledby="slides-heading" data-column>
        <h2 id="slides-heading">Slides</h2>
        <AddImages {project} />
        <SlideList {project} {current} {selected} onselect={select} />
    </section>
    <section class="preview" aria-label="Preview">
        {#if config.slides.length}
            {#if prefersReducedMotion.current}
                <p class="notice">Your system is set to reduce motion, so the preview doesn’t show transitions or motion.</p>
            {/if}
            <Preview
                bind:this={preview}
                config={previewConfig}
                attributes={store.doc.editor.attributes}
                bind:shape
                onslidechange={index => { current = index; }}
            >
                <button type="button" class="visitor" onclick={() => visitorPreview.show()}>Preview as a visitor</button>
            </Preview>
            <VisitorPreview
                bind:this={visitorPreview}
                config={previewConfig}
                attributes={store.doc.editor.attributes}
                label={store.doc.editor.export?.label ?? DEFAULT_LABEL}
                {shape}
            />
        {:else}
            <div class="empty">
                <h2>Add some images to start a slideshow</h2>
                <p class="hint">Drop them anywhere on the page. They stay in this browser.</p>
                <button type="button" onclick={addSamples}>Try it with samples</button>
            </div>
        {/if}
    </section>
    <section class="settings" aria-label="Settings" data-column>
        <div class="tabs"><Tabs {tabs} label="Settings" bind:selected={tab} /></div>
        <div role="tabpanel" id="panel-slide" aria-labelledby="tab-slide" hidden={tab !== 'slide'}>
            {#if slide}
                <h2 class="title">{slideName(store.doc, slide)}</h2>
                <!-- A new form for each slide, so nothing half-typed is carried over -->
                {#key `${selected} ${slide.src}`}
                    <SlideSettings {project} index={selected} onedit={showEdit} />
                {/key}
            {:else}
                <p class="nothing hint">Each slide’s settings appear here once there are some images.</p>
            {/if}
        </div>
        <div role="tabpanel" id="panel-panel" aria-labelledby="tab-panel" hidden={tab !== 'panel'}>
            <PanelSettings {store} />
        </div>
        <div role="tabpanel" id="panel-export" aria-labelledby="tab-export" hidden={tab !== 'export'}>
            {#if config.slides.length}
                <ExportPanel {project} />
            {:else}
                <p class="nothing hint">The slideshow can be exported once there are some images.</p>
            {/if}
        </div>
    </section>
</main>

<style>
    main {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 1px;
        background: var(--line);
    }

    header {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem 1.25rem;
        padding: 0.5rem 1rem;
        background: var(--surface);
    }

    header .message {
        width: 100%;
    }

    h1 {
        font-size: 1rem;
        font-weight: 700;
        letter-spacing: -0.01em;
    }

    section {
        /* So that anything positioned scrolls with its column, rather than making the page taller */
        position: relative;
        min-width: 0;
        background: var(--surface);
    }

    .slides h2 {
        padding: 0.75rem;
    }

    .preview {
        display: flex;
        flex-direction: column;
        /* Before the slides, where the columns are stacked */
        order: -1;
    }

    header {
        order: -2;
    }

    .notice {
        padding: 0.5rem 1rem;
        background: var(--accent-soft);
    }

    .visitor {
        margin-inline-start: auto;
    }

    .empty {
        display: grid;
        flex: 1;
        place-content: center;
        justify-items: center;
        gap: 0.5rem;
        min-height: 16rem;
        padding: 1.5rem;
        background: var(--stage);
        text-align: center;
    }

    .empty .hint {
        color: var(--text);
    }

    .empty button {
        margin-top: 0.75rem;
    }

    .tabs {
        position: sticky;
        top: 0;
        z-index: 1;
    }

    .title {
        padding: 1rem 1rem 0.25rem;
        overflow-wrap: anywhere;
    }

    .nothing {
        padding: 1.5rem 1rem;
    }

    @media (width >= 64rem) {
        :global(#app) {
            display: grid;
            grid-template: auto minmax(0, 1fr) / minmax(0, 1fr);
            height: 100dvh;
        }

        main {
            grid-template: auto minmax(0, 1fr) / 18.5rem minmax(0, 1fr) 22rem;
        }

        header {
            grid-column: 1 / -1;
        }

        .preview {
            order: 0;
        }

        .slides,
        .settings {
            overflow-y: auto;
            scrollbar-gutter: stable;
        }
    }
</style>
