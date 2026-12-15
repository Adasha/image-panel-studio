<script>
    /** A row of tabs. `tabs` is a list of `[id, label]`, and each has a panel elsewhere with the id `panel-<id>`. */
    let {tabs, label, selected = $bindable()} = $props();

    let list;

    function onkeydown(event)
    {
        const index = tabs.findIndex(([id]) => id === selected);
        const to = {ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: tabs.length - 1}[event.key];
        if (to === undefined) return;
        event.preventDefault();
        const next = (to + tabs.length) % tabs.length;
        selected = tabs[next][0];
        list.children[next].focus();
    }
</script>

<div role="tablist" tabindex="-1" aria-label={label} bind:this={list} {onkeydown}>
    {#each tabs as [id, name] (id)}
        <button
            type="button"
            role="tab"
            id="tab-{id}"
            aria-controls="panel-{id}"
            aria-selected={id === selected}
            tabindex={id === selected ? 0 : -1}
            onclick={() => { selected = id; }}
        >{name}</button>
    {/each}
</div>

<style>
    div {
        display: flex;
        border-bottom: 1px solid var(--line);
        background: var(--surface);
    }

    button {
        flex: 1;
        min-height: 2.75rem;
        border: 0;
        border-block: 3px solid transparent;
        border-radius: 0;
        background: none;
        color: var(--muted);
    }

    button:focus-visible {
        outline-offset: -3px;
    }

    [aria-selected='true'] {
        border-bottom-color: var(--accent);
        color: var(--text);
    }
</style>
