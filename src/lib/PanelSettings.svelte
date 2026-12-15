<script>
    import Group from './Group.svelte';
    import SettingField from './SettingField.svelte';
    import {attributeSettings, panelGroups} from './settings.js';

    let {store} = $props();

    const groups = panelGroups.toSpliced(-1, 0, {name: 'Visitor controls', settings: attributeSettings});

    const valueAt = path => path.reduce((value, key) => value?.[key], store.doc);

    function change({path}, value, {merge = false} = {})
    {
        store.set(path, value, {merge: merge ? path.join('.') : null});
    }
</script>

<!-- Leaving a field ends its run of changes, so coming back to it starts another undo step -->
<form aria-label="Panel settings" onsubmit={event => event.preventDefault()} onfocusout={() => store.endMerge()}>
    {#each groups as group (group.name)}
        <Group id="panel {group.name}" name={group.name} open={group.name !== 'Advanced'}>
            {#each group.settings as setting (setting.name)}
                <SettingField {setting} value={valueAt(setting.path)} onchange={(value, options) => change(setting, value, options)} />
            {/each}
        </Group>
    {/each}
</form>
