<script>
    import Preview from './lib/Preview.svelte';
    import {createDocument} from './lib/document.js';
    import {sampleConfig} from './lib/sample.js';
    import {DocumentStore} from './lib/store.svelte.js';
    import {validateConfig} from './lib/validation.js';

    const store = new DocumentStore(createDocument(sampleConfig));
    const errors = $derived(validateConfig(store.doc.config));
</script>

<main>
    <h1>image-panel studio</h1>
    <Preview config={store.doc.config} />
    {#if errors.length}
        <p role="alert">The config has {errors.length} validation error(s).</p>
    {/if}
</main>

<style>
    main {
        max-width: 60rem;
        margin: 0 auto;
        padding: 1.5rem;
    }
</style>
