<script>
    import Field from './Field.svelte';
    import TextField from './TextField.svelte';
    import {describeMotion, formatMotion, motionPresets, parseMotion, presetName} from './motions.js';
    import {checkEasing, checkOrigin, checkTransform} from './settings.js';

    /** With `inherited`, the value used when there's none of its own, the field can also be left to inherit. */
    let {id, value, inherited, onchange} = $props();

    // Shows the fields for a preset's values, so it can be used as a starting point
    let customising = $state(false);

    const isSpec = $derived(value !== null && typeof value === 'object');
    const choice = $derived.by(() => {
        if (!isSpec) return inherited !== undefined && value === '' ? '' : value || 'none';
        return (!customising && presetName(value)) || 'custom';
    });
    const parts = $derived(isSpec ? parseMotion(value) : null);

    function choose(event)
    {
        const chosen = event.currentTarget.value;
        customising = chosen === 'custom';
        if (customising) onchange(isSpec ? value : motionPresets['Zoom in']);
        else onchange(motionPresets[chosen] ?? chosen);
    }

    const set = changes => onchange(formatMotion({...parts, ...changes}));

    function frameName(index)
    {
        if (index === 0) return 'From';
        return index === parts.frames.length - 1 ? 'To' : `Step ${index + 1}`;
    }
</script>

<select {id} aria-describedby="{id}-hint" value={choice} onchange={choose}>
    {#if inherited !== undefined}
        <option value="">Inherit ({describeMotion(inherited)})</option>
    {/if}
    <option value="none">None</option>
    <option value="random">Random</option>
    {#each Object.keys(motionPresets) as preset (preset)}
        <option value={preset}>{preset}</option>
    {/each}
    <option value="custom">Custom</option>
</select>
{#if choice === 'custom'}
    <div class="text options">
        {#each parts.frames as frame, index (index)}
            <Field id="{id}-{index}" label={frameName(index)}>
                <TextField
                    id="{id}-{index}"
                    value={frame}
                    check={checkTransform}
                    onchange={text => set({frames: parts.frames.with(index, text)})}
                />
            </Field>
        {/each}
        <Field id="{id}-easing" label="Easing">
            <TextField
                id="{id}-easing"
                value={parts.easing}
                check={checkEasing}
                onchange={text => set({easing: text || 'linear'})}
            />
        </Field>
        <Field id="{id}-origin" label="Origin" hint="Leave empty to use the focal point, or the centre.">
            <TextField id="{id}-origin" value={parts.origin} check={checkOrigin} onchange={origin => set({origin})} />
        </Field>
    </div>
{/if}

<style>
    .options {
        display: grid;
        gap: 0.75rem;
        padding: 0.25rem 0 0.25rem 0.75rem;
        border-inline-start: 2px solid var(--line);
    }
</style>
