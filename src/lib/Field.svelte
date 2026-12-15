<script>
    /** A label, a control and a hint. `onreset` adds a button, for a setting that has been changed. */
    let {id, label, hint = '', onreset, inline = false, children} = $props();

    function reset()
    {
        onreset();
        // The button goes away, so keep focus nearby
        document.getElementById(id)?.focus();
    }
</script>

<div class="field">
    <div class="row" class:inline>
        <label for={id}>{label}</label>
        {@render children()}
        {#if onreset}
            <button type="button" class="reset" aria-label="Reset {label.toLowerCase()}" onclick={reset}>Reset</button>
        {/if}
    </div>
    {#if hint}
        <p id="{id}-hint">{hint}</p>
    {/if}
</div>

<style>
    .row {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: center;
        gap: 0.25rem 0.5rem;
    }

    label {
        grid-column: 1;
        font-weight: 600;
    }

    .reset {
        grid-area: 1 / 2;
        font-size: 0.8em;
    }

    /* A checkbox goes before its label */
    .inline {
        grid-template-columns: auto minmax(0, 1fr) auto;
    }

    .inline label {
        grid-area: 1 / 2;
    }

    .inline .reset {
        grid-column: 3;
    }

    /* The control, which comes from the parent */
    .row:not(.inline) > :global(:is(input, select, .text)) {
        grid-column: 1 / -1;
        box-sizing: border-box;
        width: 100%;
    }

    p {
        margin: 0.25rem 0 0;
        font-size: 0.85em;
        opacity: 0.75;
    }
</style>
