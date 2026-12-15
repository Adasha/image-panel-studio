<script>
    import Field from './Field.svelte';
    import MotionField from './MotionField.svelte';
    import TextField from './TextField.svelte';
    import TransitionField from './TransitionField.svelte';

    /**
     * The right kind of field for a setting from `settings.js`. `onchange` is called with the new value, or undefined
     * to go back to the default, and `{merge: true}` if it's one of a run of changes.
     *
     * `inherited` is what a slide field gets from the panel while it has no value. `placeholder` is for text.
     */
    let {setting, value, inherited, placeholder = inherited, onchange} = $props();

    const id = $props.id();
    const shown = $derived(value ?? setting.default ?? '');

    // Choosing the default is the same as not setting it, which keeps the config short
    const change = (next, options) => onchange(next === setting.default || next === '' ? undefined : next, options);
</script>

<Field
    {id}
    label={setting.label}
    hint={setting.hint}
    inline={setting.kind === 'boolean'}
    compact={['number', 'choice'].includes(setting.kind)}
    onreset={value === undefined ? undefined : () => onchange(undefined)}
>
    {#if setting.kind === 'boolean'}
        <input
            {id}
            type="checkbox"
            aria-describedby="{id}-hint"
            checked={shown}
            onchange={event => change(event.currentTarget.checked)}
        >
    {:else if setting.kind === 'choice'}
        <select {id} aria-describedby="{id}-hint" value={shown} onchange={event => change(event.currentTarget.value)}>
            {#if setting.default === undefined}
                <option value="">{setting.inherits ? `Inherit (${inherited})` : 'None'}</option>
            {/if}
            {#each setting.options as option (option)}
                <option>{option}</option>
            {/each}
        </select>
    {:else if setting.kind === 'transition'}
        <TransitionField {id} {inherited} value={shown} onchange={change} />
    {:else if setting.kind === 'motion'}
        <MotionField {id} {inherited} value={shown} onchange={change} />
    {:else if setting.kind === 'number'}
        <TextField
            {id}
            type="number"
            min={setting.minimum}
            step={setting.step ?? 'any'}
            {placeholder}
            value={shown}
            check={setting.check}
            onchange={text => change(text === '' ? undefined : Number(text), {merge: true})}
        />
    {:else}
        <TextField
            {id}
            value={shown}
            check={setting.check}
            suggestions={setting.suggestions}
            {placeholder}
            onchange={change}
        />
    {/if}
</Field>
