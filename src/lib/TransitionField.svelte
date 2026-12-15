<script>
    import Field from './Field.svelte';
    import TextField from './TextField.svelte';
    import {describeTransition, directionsFor, formatTransition, hasOption, isFeather, parseTransition, transitionTypes} from './transitions.js';

    /** With `inherited`, the value used when there's none of its own, the field can also be left to inherit. */
    let {id, value, inherited, onchange} = $props();

    const inherits = $derived(inherited !== undefined && value === '');
    const parts = $derived(parseTransition(value));

    // An empty choice goes back to inheriting
    const choose = type => type ? set({type}) : onchange('');

    const set = (changes, options) => onchange(formatTransition({...parts, ...changes}), options);

    const title = word => word[0].toUpperCase() + word.slice(1).replace('-', ' ');
    const directionName = direction => ({
        '': 'Follow navigation',
        random: 'Random',
        cardinal: 'Random, straight',
        diagonal: 'Random, diagonal',
    })[direction] ?? title(direction);

    /** A colour as the #rrggbb a colour input needs. */
    function hex(color)
    {
        const context = document.createElement('canvas').getContext('2d');
        // Black is what's left if the colour isn't valid, and also the default
        context.fillStyle = '#000000';
        context.fillStyle = color;
        return context.fillStyle.startsWith('#') ? context.fillStyle : '#000000';
    }
</script>

<select {id} aria-describedby="{id}-hint" value={inherits ? '' : parts.type} onchange={event => choose(event.currentTarget.value)}>
    {#if inherited !== undefined}
        <option value="">Inherit ({describeTransition(inherited)})</option>
    {/if}
    {#each transitionTypes as type (type)}
        <option value={type}>{title(type)}</option>
    {/each}
</select>
{#if ['direction', 'feather', 'color'].some(option => hasOption(parts.type, option))}
    <div class="text options">
        {#if hasOption(parts.type, 'direction')}
            <Field id="{id}-direction" label="Direction">
                <select
                    id="{id}-direction"
                    value={parts.direction}
                    onchange={event => set({direction: event.currentTarget.value})}
                >
                    {#each ['', ...directionsFor(parts.type)] as direction (direction)}
                        <option value={direction}>{directionName(direction)}</option>
                    {/each}
                </select>
            </Field>
        {/if}
        {#if hasOption(parts.type, 'feather')}
            <Field id="{id}-feather" label="Feather" hint="How soft the edge is, such as 10% or 24px.">
                <TextField
                    id="{id}-feather"
                    value={parts.feather}
                    check={text => isFeather(text) ? '' : 'Enter a length or percentage, such as 10%.'}
                    onchange={feather => set({feather})}
                />
            </Field>
        {/if}
        {#if hasOption(parts.type, 'color')}
            <Field id="{id}-color" label="Colour">
                <input
                    id="{id}-color"
                    type="color"
                    value={hex(parts.color)}
                    oninput={event => set({color: event.currentTarget.value}, {merge: true})}
                >
            </Field>
        {/if}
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
