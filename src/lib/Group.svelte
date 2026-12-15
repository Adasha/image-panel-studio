<script module>
    // Which groups have been closed or opened, so that choosing another slide doesn't reset them
    const states = $state({});
</script>

<script>
    /** A group of fields that can be closed. `id` is different for every group in the studio. */
    let {id, name, open = true, children} = $props();
</script>

<details bind:open={() => states[id] ?? open, value => { states[id] = value; }}>
    <summary><h3>{name}</h3></summary>
    <div>{@render children()}</div>
</details>

<style>
    details {
        border-top: 1px solid var(--line);
    }

    details:first-child {
        border-top: 0;
    }

    summary {
        padding: 0.75rem 1rem;
    }

    summary:focus-visible {
        outline-offset: -2px;
    }

    h3 {
        display: inline;
        margin-inline-start: 0.25rem;
    }

    div {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 1rem;
        padding: 0.25rem 1rem 1.25rem;
    }
</style>
