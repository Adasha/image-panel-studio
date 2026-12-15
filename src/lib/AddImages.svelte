<script>
    let {project} = $props();

    let input;
    let url = $state('');
    let adding = $state(0);
    let problems = $state.raw([]);
    let over = $state(false);
    // Browsers offer an image dragged from within the page as a file, which would add it again
    let ownDrag = false;

    async function add(work)
    {
        adding++;
        problems = [];
        try
        {
            const found = await work;
            problems = [...problems, ...found];
            return !found.length;
        }
        finally
        {
            adding--;
        }
    }

    function pick()
    {
        // Copied, because clearing the input empties its list. Clearing lets the same file be picked again
        const files = [...input.files];
        input.value = '';
        add(project.addFiles(files));
    }

    async function submit(event)
    {
        event.preventDefault();
        const added = url;
        if (await add(project.addUrl(added)) && url === added) url = '';
    }

    const hasFiles = event => !ownDrag && event.dataTransfer?.types.includes('Files');

    function ondragover(event)
    {
        if (!hasFiles(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
        over = true;
    }

    function ondrop(event)
    {
        over = false;
        if (!hasFiles(event)) return;
        event.preventDefault();
        add(project.addFiles([...event.dataTransfer.files]));
    }
</script>

<svelte:window
    {ondragover}
    {ondrop}
    ondragleave={event => { if (!event.relatedTarget) over = false; }}
    ondragstart={() => { ownDrag = true; }}
    ondragend={() => { ownDrag = false; }}
/>

<section class:over aria-label="Add images">
    <input bind:this={input} type="file" accept="image/*" multiple hidden onchange={pick}>
    <p>
        <button type="button" onclick={() => input.click()}>Choose images…</button>
        or drop them anywhere on the page
    </p>
    <form onsubmit={submit}>
        <label for="image-url">Image URL</label>
        <input id="image-url" type="url" required placeholder="https://" bind:value={url}>
        <button>Add</button>
    </form>
    <p role="status">{adding ? 'Adding…' : ''}</p>
    {#if problems.length}
        <ul role="alert">
            {#each problems as problem, index (index)}
                <li>{problem}</li>
            {/each}
        </ul>
    {/if}
</section>

<style>
    section {
        margin-bottom: 0.75rem;
        padding: 0.75rem;
        border: 2px dashed color-mix(in srgb, CanvasText 30%, Canvas);
        border-radius: 0.5rem;
    }

    .over {
        border-color: Highlight;
        background: color-mix(in srgb, Highlight 15%, Canvas);
    }

    p {
        margin: 0 0 0.75rem;
    }

    [role='status'] {
        margin: 0;
    }

    form {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        gap: 0.25rem;
    }

    label {
        grid-column: 1 / -1;
    }

    ul {
        margin: 0.5rem 0 0;
        padding-inline-start: 1.25rem;
        overflow-wrap: anywhere;
    }
</style>
