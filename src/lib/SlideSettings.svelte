<script>
    import {parseFocalRange} from 'image-panel/authoring';
    import Field from './Field.svelte';
    import FocalPointField from './FocalPointField.svelte';
    import Group from './Group.svelte';
    import SettingField from './SettingField.svelte';
    import {hasFileDetails, readFileDetails} from './file-details.js';
    import {inheritedValue, slideGroups} from './settings.js';
    import {assetId, fillSlide, isMissing} from './slides.js';

    /** The fields of the slide at `index`. `onedit` is called after each change. */
    let {project, index, onedit} = $props();

    const id = $props.id();
    const store = $derived(project.store);
    const config = $derived(store.doc.config);
    const slide = $derived(config.slides[index]);
    const url = $derived(project.urls.url(slide.src));

    const settings = Object.fromEntries(slideGroups.flatMap(group => group.settings).map(setting => [setting.name, setting]));
    const inherited = name => inheritedValue(config, settings[name]);
    const effective = name => slide[name] || inherited(name);

    const look = $derived({
        fit: effective('fit'),
        position: effective('position'),
        flip: slide.flip,
        transform: slide.transform,
    });

    function change(name, value, {merge = false} = {})
    {
        store.set(['config', 'slides', index, name], value, {merge: merge ? `slides.${index}.${name}` : null});
        onedit();
    }


    // Details from the file

    let file = $state.raw(null);
    let reading = $state(false);
    let problem = $state('');

    const fileFields = $derived(Object.keys(file ?? {}));
    const canFill = $derived(fileFields.some(name => isMissing(slide[name])));

    async function readFile()
    {
        reading = true;
        problem = '';
        try
        {
            file = await readFileDetails(url);
        }
        catch
        {
            problem = 'The file couldn’t be read. The site it’s on may not allow it.';
        }
        finally
        {
            reading = false;
        }
    }

    // Reading an image on another site could download a lot, so that waits until it's asked for
    $effect.pre(() => {
        if (hasFileDetails(url) || assetId(slide.src) !== null) readFile();
    });

    function fill()
    {
        store.change(doc => fillSlide(doc, index, file));
        onedit();
    }

    /** What visitors get for a detail that's left empty. */
    function fallback(name)
    {
        const found = field => slide[field] ?? (config.metadata ? file?.[field] : undefined);
        return found(name) ?? (name === 'alt' ? found('title') : undefined);
    }
</script>

<form aria-label="Slide settings" onsubmit={event => event.preventDefault()} onfocusout={() => store.endMerge()}>
    {#each slideGroups as group (group.name)}
        <Group id="slide {group.name}" name={group.name} open={group.name !== 'Advanced'}>
            {#each group.settings as setting (setting.name)}
                {@const {name} = setting}
                {#if name === 'focalPoint'}
                    <Field
                        id="{id}-focal"
                        label={setting.label}
                        hint={setting.hint}
                        onreset={slide[name] ? () => change(name, undefined) : undefined}
                    >
                        <FocalPointField
                            id="{id}-focal"
                            value={slide[name] ?? ''}
                            inherited={inherited(name)}
                            check={setting.check}
                            src={url}
                            {look}
                            range={parseFocalRange(effective('focalRange'))}
                            onchange={(value, options) => change(name, value || undefined, options)}
                        />
                    </Field>
                {:else}
                    <div>
                        <SettingField
                            {setting}
                            value={slide[name] ?? undefined}
                            inherited={setting.inherits && inherited(name)}
                            placeholder={setting.inherits ? inherited(name) : fallback(name)}
                            onchange={(value, options) => change(name, value, options)}
                        />
                        {#if name === 'alt'}
                            <label class="decorative">
                                <input
                                    type="checkbox"
                                    checked={slide.alt === ''}
                                    onchange={event => change('alt', event.currentTarget.checked ? '' : undefined)}
                                >
                                Decorative, so it needs no alt text
                            </label>
                        {/if}
                        {#if file?.[name] && file[name] !== slide[name]}
                            <p class="hint">In the file: {file[name]}</p>
                        {/if}
                    </div>
                {/if}
            {/each}
            {#if group.name === 'Details'}
                <p class="hint">The slideshow doesn’t show the title, description or credits, but scripts on your page can.</p>
                <div>
                    {#if !file}
                        <button type="button" disabled={reading} onclick={readFile}>Read details from the file</button>
                    {:else if fileFields.length}
                        <button type="button" disabled={!canFill} onclick={fill}>Fill empty fields from the file</button>
                    {/if}
                    <p class="hint" role="status">
                        {reading ? 'Reading…' : file && !fileFields.length ? 'The file has no details in it.' : ''}
                    </p>
                    {#if problem}
                        <p class="message" role="alert">{problem}</p>
                    {/if}
                </div>
            {/if}
        </Group>
    {/each}
</form>

<style>
    .decorative {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        margin-top: 0.5rem;
    }

    p {
        margin-top: 0.25rem;
        overflow-wrap: anywhere;
    }
</style>
