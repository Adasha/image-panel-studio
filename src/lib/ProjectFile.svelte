<script>
    import {saveFile} from './download.js';
    import {makeProjectFile} from './project-file.js';

    let {project} = $props();

    let input;
    let folderInput;
    let working = $state('');
    let status = $state('');
    let problem = $state('');
    let warnings = $state.raw([]);
    // What's needed to find the images that didn't come with the opened file, or null
    let lost = $state.raw(null);

    async function run(message, work)
    {
        working = message;
        status = '';
        problem = '';
        warnings = [];
        try
        {
            await work();
        }
        catch (error)
        {
            console.error(error);
            problem = 'Something went wrong, so that couldn’t be done.';
        }
        finally
        {
            working = '';
        }
    }

    const save = () => run('Saving…', async () => {
        const {doc} = project.store;
        saveFile(await makeProjectFile(doc, project.urls), 'slideshow-project.zip');
        status = 'Project saved to your downloads.';
    });

    function open()
    {
        const [file] = input.files;
        // Cleared so that the same file can be picked again
        input.value = '';
        if (!file) return;
        run('Opening…', async () => {
            const result = await project.openFile(file);
            problem = result.problem;
            warnings = result.warnings;
            if (problem) return;
            lost = result.lost;
            status = `Opened “${file.name}”. Undo brings back what you had.`;
        });
    }

    function findImages()
    {
        const files = [...folderInput.files];
        folderInput.value = '';
        if (!files.length || !lost) return;
        run('Finding images…', async () => {
            const result = await project.addFolder(files, lost);
            lost = result.lost;
            warnings = result.problems;
            if (lost) warnings = [...warnings, `These images are still missing: ${lost.missing.join(', ')}.`];
            status = result.added ? `Found ${result.added} ${result.added === 1 ? 'image' : 'images'}.` : 'No images found there.';
        });
    }

    function startNew()
    {
        lost = null;
        status = 'Started a new project. Undo brings back what you had.';
        problem = '';
        warnings = [];
        project.clear();
    }
</script>

<section aria-label="Project">
    <input bind:this={input} type="file" accept=".zip,.json,application/zip,application/json" hidden onchange={open}>
    <input bind:this={folderInput} type="file" webkitdirectory hidden onchange={findImages}>
    <button type="button" disabled={!!working} onclick={startNew}>New</button>
    <button type="button" disabled={!!working} onclick={() => input.click()}>Open…</button>
    <button type="button" disabled={!!working} onclick={save}>Save to a file</button>
    <span class="hint" role="status">{working || status}</span>
    {#if problem}
        <p class="message" role="alert">{problem}</p>
    {/if}
    {#if warnings.length}
        <ul class="message" role="alert">
            {#each warnings as warning, index (index)}
                <li>{warning}</li>
            {/each}
        </ul>
    {/if}
    {#if lost}
        <p>
            <button type="button" class="primary" disabled={!!working} onclick={() => folderInput.click()}>Find images in a folder…</button>
            <span class="hint">Choose the folder “{lost.name}” is in. Browsers don’t let the studio look there without asking. Nothing is uploaded.</span>
        </p>
    {/if}
</section>

<style>
    section {
        display: flex;
        flex: 1;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.375rem;
        min-width: min(100%, 16rem);
    }

    p,
    ul {
        box-sizing: border-box;
        width: 100%;
        margin: 0.25rem 0 0;
    }

    ul {
        padding-inline-start: 1.75rem;
    }
</style>
