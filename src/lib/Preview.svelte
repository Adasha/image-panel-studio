<script>
    import {PanelPreview} from './panel-preview.js';
    import {attributeSettings} from './settings.js';
    import {cssRatio, DEFAULT_SHAPE, shapes} from './shapes.js';

    /**
     * `attributes` has the options that aren't part of the config, by attribute name.
     * `onslidechange` is called with the index of each slide as it's shown. `children` go with the controls.
     */
    let {config, attributes = {}, shape = $bindable(DEFAULT_SHAPE), onslidechange, children} = $props();

    const id = $props.id();
    let panel;
    let playing = $state(false);

    /** Go to a slide. */
    export function show(index)
    {
        panel.goTo(index);
    }

    function preview(element)
    {
        const preview = new PanelPreview(element);
        // Nested, so that a new config updates the preview instead of attaching another
        $effect(() => preview.update(config));
        $effect(() => attributeSettings.forEach(({name}) => element.toggleAttribute(name, !!attributes[name])));
    }
</script>

<div class="stage">
    <div class="fit">
        <div class="frame" style:--ratio={cssRatio(shape)}>
            <image-panel
                bind:this={panel}
                aria-label="Slideshow preview"
                onslidechange={event => onslidechange?.(event.detail.index)}
                onplay={() => { playing = true; }}
                onpause={() => { playing = false; }}
                {@attach preview}
            ></image-panel>
        </div>
    </div>
</div>
<div class="controls">
    <button type="button" class="play" onclick={() => playing ? panel.pause() : panel.play()}>{playing ? 'Pause' : 'Play'}</button>
    <label for="{id}-shape">Preview shape</label>
    <select id="{id}-shape" bind:value={shape}>
        {#each shapes as option (option)}
            <option>{option}</option>
        {/each}
    </select>
    {@render children?.()}
</div>

<style>
    /* Its container sets how tall it can be. It can be dragged narrower, to see the slideshow at other sizes */
    .frame {
        width: min(100%, calc(var(--stage-height, 60vh) * var(--ratio)));
        min-width: 6rem;
        max-width: 100%;
        margin: auto;
        overflow: hidden;
        resize: horizontal;
        box-shadow: 0 0.125rem 0.75rem rgb(0 0 0 / 0.2);
    }

    image-panel {
        display: block;
        width: 100%;
        height: auto;
        aspect-ratio: var(--ratio);
    }

    .stage {
        display: grid;
        flex: 1;
        min-height: 0;
        padding: 1.5rem;
        background: var(--stage);
    }

    .fit {
        display: grid;
        min-width: 0;
        min-height: 0;
    }

    .controls {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem;
        padding: 0.5rem 0.75rem;
        border-top: 1px solid var(--line);
        background: var(--surface);
    }

    .play {
        min-width: 4.5rem;
    }

    label {
        margin-inline-start: 0.5rem;
        color: var(--muted);
    }

    /* With the columns side by side, as tall as there's room for */
    @media (width >= 64rem) {
        .fit {
            --stage-height: 100cqh;

            container-type: size;
        }
    }
</style>
