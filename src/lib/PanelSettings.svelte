<script>
    import SettingField from './SettingField.svelte';
    import {attributeSettings, panelSettings} from './settings.js';

    let {store} = $props();

    const valueAt = path => path.reduce((value, key) => value?.[key], store.doc);

    function change({path}, value, {merge = false} = {})
    {
        store.set(path, value, {merge: merge ? path.join('.') : null});
    }
</script>

<!-- Leaving a field ends its run of changes, so coming back to it starts another undo step -->
<form aria-label="Panel settings" onsubmit={event => event.preventDefault()} onfocusout={() => store.endMerge()}>
    {#each panelSettings as setting (setting.name)}
        <SettingField {setting} value={valueAt(setting.path)} onchange={(value, options) => change(setting, value, options)} />
    {/each}
    <fieldset>
        <legend>Visitor controls</legend>
        {#each attributeSettings as setting (setting.name)}
            <SettingField {setting} value={valueAt(setting.path)} onchange={(value, options) => change(setting, value, options)} />
        {/each}
    </fieldset>
</form>

<style>
    form,
    fieldset {
        display: grid;
        gap: 1rem;
    }

    fieldset {
        min-width: 0;
        margin: 0;
        padding: 0.75rem;
        border: 1px solid color-mix(in srgb, CanvasText 30%, Canvas);
        border-radius: 0.5rem;
    }

    legend {
        font-weight: 600;
    }
</style>
