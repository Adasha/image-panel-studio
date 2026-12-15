<script>
    let {store} = $props();

    // What was just undone or redone, until there's another edit
    let last = $state.raw({text: '', doc: null});
    const status = $derived(last.doc === store.doc ? last.text : '');

    // Text fields have their own undo
    const isTextField = element => element.matches?.('input:not([type="checkbox"], [type="range"]), textarea, [contenteditable]');

    const mac = /Mac|iPhone|iPad/.test(navigator.platform);
    const UNDO = mac ? '⌘Z' : 'Ctrl+Z';
    const REDO = mac ? '⇧⌘Z' : 'Ctrl+Y';

    function undo()
    {
        if (!store.canUndo) return;
        const text = `Undone: ${store.undoLabel}`;
        store.undo();
        last = {text, doc: store.doc};
    }

    function redo()
    {
        if (!store.canRedo) return;
        const text = `Redone: ${store.redoLabel}`;
        store.redo();
        last = {text, doc: store.doc};
    }

    function onkeydown(event)
    {
        if (!(event.ctrlKey || event.metaKey) || event.altKey || isTextField(event.target)) return;
        const key = event.key.toLowerCase();
        const isRedo = key === 'y' || (key === 'z' && event.shiftKey);
        if (!isRedo && key !== 'z') return;
        event.preventDefault();
        if (isRedo) redo();
        else undo();
    }
</script>

<svelte:window {onkeydown} />

<!-- Not really disabled, as that would lose the focus on reaching the last step -->
<div role="group" aria-label="History">
    <span class="hint" role="status">{status}</span>
    <button
        type="button"
        aria-disabled={!store.canUndo}
        title={store.canUndo ? `${store.undoLabel} (${UNDO})` : `Nothing to undo (${UNDO})`}
        onclick={undo}
    >Undo</button>
    <button
        type="button"
        aria-disabled={!store.canRedo}
        title={store.canRedo ? `${store.redoLabel} (${REDO})` : `Nothing to redo (${REDO})`}
        onclick={redo}
    >Redo</button>
</div>

<style>
    div {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.375rem;
    }

    /* Takes up no room while there's nothing to say */
    .hint:empty {
        margin-inline-end: -0.375rem;
    }
</style>
