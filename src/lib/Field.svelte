<script>
    /**
     * A label, a control and a hint. `onreset` adds a button, for a setting that has been changed.
     * `inline` is for a checkbox, and `compact` puts a small control beside its label.
     */
    let {id, label, hint = '', onreset, inline = false, compact = false, children} = $props();

    function reset()
    {
        onreset();
        // The button goes away, so keep focus nearby
        document.getElementById(id)?.focus();
    }
</script>

<div class="field">
    <div class="row" class:inline class:compact>
        <label for={id}>{label}</label>
        {@render children()}
        {#if onreset}
            <button type="button" class="reset quiet" aria-label="Reset {label.toLowerCase()}" onclick={reset}>Reset</button>
        {/if}
    </div>
    {#if hint}
        <p id="{id}-hint" class="hint">{hint}</p>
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
        font-weight: 550;
    }

    .reset {
        grid-area: 1 / 2;
        min-height: 1.5rem;
        margin-block: -0.125rem;
        padding: 0 0.375rem;
        color: var(--accent);
        font-size: 0.8125rem;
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

    /* Under the label rather than the checkbox */
    .inline + p {
        margin-inline-start: 1.5rem;
    }

    .compact {
        grid-template-columns: minmax(0, 1fr) auto 9rem;
    }

    /* The control, which comes from the parent */
    .row:not(.inline, .compact) > :global(:is(input, select, .text)) {
        grid-column: 1 / -1;
        box-sizing: border-box;
        width: 100%;
    }

    .compact > :global(:is(select, .text)) {
        grid-area: 1 / 3;
        width: 100%;
    }

    p {
        margin-top: 0.25rem;
    }
</style>
