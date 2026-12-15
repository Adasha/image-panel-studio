<script>
    import {saveFile} from './download.js';
    import {makeProjectFile} from './project-file.js';

    let {project} = $props();

    let input;
    let working = $state('');
    let status = $state('');
    let problem = $state('');
    let warnings = $state.raw([]);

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
            if (!problem) status = `Opened “${file.name}”. Undo brings back what you had.`;
        });
    }

    function startNew()
    {
        status = 'Started a new project. Undo brings back what you had.';
        problem = '';
        warnings = [];
        project.clear();
    }
</script>

<section aria-label="Project">
    <input bind:this={input} type="file" accept=".zip,.json,application/zip,application/json" hidden onchange={open}>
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
