<script>
    import Preview from './lib/Preview.svelte';
    import {sampleConfig} from './lib/sample.js';
    import {validateConfig} from './lib/validation.js';

    const errors = validateConfig(sampleConfig);
</script>

<main>
    <h1>image-panel studio</h1>
    <Preview config={sampleConfig} />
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
