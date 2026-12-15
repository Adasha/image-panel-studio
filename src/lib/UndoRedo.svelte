<script>
    let {store} = $props();

    // Text fields have their own undo
    const isTextField = element => element.matches?.('input:not([type="checkbox"], [type="range"]), textarea, [contenteditable]');

    function onkeydown(event)
    {
        if (!(event.ctrlKey || event.metaKey) || event.altKey || isTextField(event.target)) return;
        const key = event.key.toLowerCase();
        const redo = key === 'y' || (key === 'z' && event.shiftKey);
        if (!redo && key !== 'z') return;
        event.preventDefault();
        if (redo) store.redo();
        else store.undo();
    }
</script>

<svelte:window {onkeydown} />

<div role="group" aria-label="History">
    <button disabled={!store.canUndo} onclick={() => store.undo()}>Undo</button>
    <button disabled={!store.canRedo} onclick={() => store.redo()}>Redo</button>
</div>
