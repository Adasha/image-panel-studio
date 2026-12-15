<script>
    import Field from './Field.svelte';
    import TextField from './TextField.svelte';
    import {makeBundle} from './bundle.js';
    import {saveFile} from './download.js';
    import {basePath, CONFIG_NAME, DEFAULT_FOLDER, DEFAULT_LABEL, exportConfig, exportSnippet, nameFiles, toJson} from './export.js';
    import {exportInline} from './inline-html.js';
    import {DEFAULT_SHAPE, exportShape, shapes} from './shapes.js';
    import {validateConfig} from './validation.js';

    let {project} = $props();

    const id = $props.id();
    const store = $derived(project.store);
    const doc = $derived(store.doc);
    const label = $derived(doc.editor.export?.label ?? DEFAULT_LABEL);
    const folder = $derived(doc.editor.export?.folder ?? DEFAULT_FOLDER);

    const names = $derived(nameFiles(doc).names);
    const config = $derived(exportConfig(doc, names, folder));
    const json = $derived(toJson(config));
    const snippet = $derived(exportSnippet(doc, label));
    const inline = $derived(exportInline(doc, names, folder, label));
    const invalid = $derived(validateConfig(config).length > 0);

    let working = $state(false);
    let status = $state('');
    let problem = $state('');
    let linked = $state.raw([]);

    const set = (name, value) => store.set(['editor', 'export', name], value);

    function setFolder(text)
    {
        const path = basePath(text);
        set('folder', path === DEFAULT_FOLDER ? undefined : path);
    }

    function begin()
    {
        status = '';
        problem = '';
        linked = [];
    }

    function saveJson()
    {
        begin();
        saveFile(new Blob([json], {type: 'application/json'}), CONFIG_NAME);
    }

    async function saveZip()
    {
        begin();
        working = true;
        try
        {
            const bundle = await makeBundle(doc, project.urls, label);
            saveFile(bundle.blob, 'slideshow.zip');
            linked = bundle.linked;
            status = 'The zip is ready.';
        }
        catch (error)
        {
            console.error(error);
            problem = 'The zip couldn’t be made, because one of the images couldn’t be read.';
        }
        finally
        {
            working = false;
        }
    }

    async function copy(text, name)
    {
        begin();
        try
        {
            await navigator.clipboard.writeText(text);
            status = `${name} copied.`;
        }
        catch
        {
            problem = 'The browser didn’t allow copying. Select the text and copy it instead.';
        }
    }
</script>

<section aria-label="Export">
    {#if invalid}
        <p class="message" role="alert">The config isn’t valid, so it can’t be exported yet.</p>
    {/if}
    <Field id="{id}-label" label="Label" hint="What screen readers call the slideshow.">
        <TextField id="{id}-label" value={label} onchange={text => set('label', text || undefined)} />
    </Field>
    <Field compact id="{id}-shape" label="Shape" hint="For the panel on your page. It can be changed there with CSS.">
        <select
            id="{id}-shape"
            aria-describedby="{id}-shape-hint"
            value={exportShape(doc)}
            onchange={({currentTarget: {value}}) => set('shape', value === DEFAULT_SHAPE ? undefined : value)}
        >
            {#each shapes as shape (shape)}
                <option>{shape}</option>
            {/each}
        </select>
    </Field>

    <h3>Zip</h3>
    <p>A page you can open straight away, with the images and the config.</p>
    <p><button type="button" class="primary" disabled={invalid || working} onclick={saveZip}>Download zip</button></p>

    <h3>For a site you already have</h3>
    {#if names.size}
        <Field id="{id}-folder" label="Image folder" hint="Where the images will be: a path from the JSON file or your page, or a URL.">
            <TextField
                id="{id}-folder"
                value={folder}
                placeholder="The same folder"
                onchange={setFolder}
            />
        </Field>
        <details>
            <summary>Images to upload ({names.size})</summary>
            <ul>
                {#each names as [src, name] (src)}
                    <li>{name}</li>
                {/each}
            </ul>
            <p>The zip has them all, with these names.</p>
        </details>
    {/if}
    <h4>JSON and HTML</h4>
    <p>Upload the JSON file, then paste the HTML into your page. The slideshow can be updated without changing the page.</p>
    <p class="buttons">
        <button type="button" disabled={invalid} onclick={saveJson}>Download JSON</button>
        <button type="button" disabled={invalid} onclick={() => copy(json, 'JSON')}>Copy JSON</button>
        <button type="button" onclick={() => copy(snippet, 'HTML')}>Copy HTML</button>
    </p>
    <!-- Focusable, so they can be scrolled with the keyboard -->
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <pre tabindex="0" role="region" aria-label="HTML">{snippet}</pre>
    <details>
        <summary>Show the JSON</summary>
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <pre tabindex="0" role="region" aria-label="JSON">{json}</pre>
    </details>

    <h4>HTML on its own</h4>
    <p>Everything goes in your page, and the first image shows even without JavaScript.</p>
    {#if inline.scripted}
        <p>Some settings, such as custom motion, can’t be written as HTML, so a script is included to set them.</p>
    {/if}
    <p><button type="button" disabled={invalid} onclick={() => copy(inline.html, 'Inline HTML')}>Copy inline HTML</button></p>
    <details>
        <summary>Show the inline HTML</summary>
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <pre tabindex="0" role="region" aria-label="Inline HTML">{inline.html}</pre>
    </details>

    <p role="status">{working ? 'Making the zip…' : status}</p>
    {#if linked.length}
        <p>These images aren’t in the zip, so the slideshow loads them from their own sites:</p>
        <ul>
            {#each linked as src (src)}
                <li>{src}</li>
            {/each}
        </ul>
    {/if}
    {#if problem}
        <p class="message" role="alert">{problem}</p>
    {/if}
</section>

<style>
    section {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 0.75rem;
        padding: 1rem;
    }

    h3 {
        margin-top: 0.5rem;
        padding-top: 1rem;
        border-top: 1px solid var(--line);
    }

    h4 {
        margin-top: 0.5rem;
    }

    .buttons {
        display: flex;
        flex-wrap: wrap;
        gap: 0.375rem;
    }

    ul {
        margin: 0.5rem 0;
        padding-inline-start: 1.25rem;
        overflow-wrap: anywhere;
    }

    pre {
        max-height: 16rem;
        margin: 0;
        padding: 0.625rem;
        overflow: auto;
        border: 1px solid var(--line);
        border-radius: var(--radius);
        background: var(--sunken);
        font: 0.75rem/1.5 var(--mono);
    }

    details pre {
        margin-top: 0.5rem;
    }

    /* Takes up no room, but isn't hidden, or screen readers could miss the next message */
    [role='status']:empty {
        margin-top: -0.75rem;
    }
</style>
