<script>
    import CropPreview from './CropPreview.svelte';
    import TextField from './TextField.svelte';
    import {focalPosition, formatFocalPoint} from './focal-point.js';
    import {cssRatio} from './shapes.js';

    /**
     * A slide's focal point: inherited, off, or a point picked on the image. `value` is empty to inherit.
     * `look` has what else affects the crop: `fit`, `position`, `flip` and `transform`. `range` is in fractions.
     */
    let {id, value, inherited, check, src, look, range, onchange} = $props();

    const SHAPES = ['16:9', '1:1', '9:16'];
    const KEYS = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]};

    let surface;
    // Where the point has been dragged to. Only kept on release, as each change reloads the panel
    let dragged = $state.raw(null);

    const choice = $derived(value === '' ? '' : value === 'none' ? 'none' : 'point');
    const point = $derived(dragged ?? focalPosition(value || inherited));
    const text = $derived(point ? formatFocalPoint(point) : 'none');

    function choose(event)
    {
        const chosen = event.currentTarget.value;
        onchange(chosen === 'point' ? formatFocalPoint(point ?? [0.5, 0.5]) : chosen);
    }

    function locate({clientX, clientY})
    {
        const {left, top, width, height} = surface.getBoundingClientRect();
        const within = value => Math.min(1, Math.max(0, value));
        return [within((clientX - left) / width), within((clientY - top) / height)];
    }

    function startDrag(event)
    {
        if (dragged || !event.isPrimary || event.button !== 0) return;
        surface.setPointerCapture(event.pointerId);
        dragged = locate(event);
    }

    function moveDrag(event)
    {
        if (dragged && event.isPrimary) dragged = locate(event);
    }

    function endDrag(event)
    {
        if (!dragged || !event.isPrimary) return;
        const next = formatFocalPoint(locate(event));
        dragged = null;
        if (next !== value) onchange(next);
    }

    function onkeydown(event)
    {
        const step = KEYS[event.key];
        if (!step || event.altKey || event.ctrlKey || event.metaKey) return;
        event.preventDefault();
        const size = event.shiftKey ? 0.1 : 0.01;
        const from = point ?? [0.5, 0.5];
        onchange(formatFocalPoint(from.map((part, axis) => part + step[axis] * size)), {merge: true});
    }
</script>

<svelte:window onkeydown={event => { if (event.key === 'Escape') dragged = null; }} />

<select {id} aria-describedby="{id}-hint" value={choice} onchange={choose}>
    <option value="">Inherit ({inherited})</option>
    <option value="none">None</option>
    <option value="point">Point</option>
</select>
<div class="text">
    {#if choice === 'point'}
        <label class="visually-hidden" for="{id}-point">Focal point position</label>
        <TextField id="{id}-point" {value} {check} {onchange} />
    {/if}
    <div
        class="surface"
        role="group"
        aria-label="Focal point picker"
        bind:this={surface}
        onpointerdown={startDrag}
        onpointermove={moveDrag}
        onpointerup={endDrag}
        onpointercancel={() => { dragged = null; }}
        onlostpointercapture={() => { dragged = null; }}
    >
        <img {src} alt="" draggable="false">
        <button
            type="button"
            class:unset={!point}
            class:inherited={point && choice === ''}
            style:left="{(point?.[0] ?? 0.5) * 100}%"
            style:top="{(point?.[1] ?? 0.5) * 100}%"
            aria-label="Focal point marker, {text}"
            aria-describedby="{id}-help"
            {onkeydown}
        ></button>
    </div>
    <p id="{id}-help">Click or drag on the image, or move the marker with the arrow keys.</p>
    <div class="crops">
        {#each SHAPES as shape (shape)}
            <CropPreview {src} label={shape} ratio={cssRatio(shape)} {look} {point} {range} />
        {/each}
    </div>
</div>

<style>
    .text {
        display: grid;
        gap: 0.5rem;
    }

    .surface {
        position: relative;
        justify-self: center;
        cursor: crosshair;
        touch-action: none;
        -webkit-user-select: none;
        user-select: none;
    }

    .surface img {
        display: block;
        max-width: 100%;
        max-height: 16rem;
        min-width: 2rem;
        min-height: 2rem;
    }

    button {
        position: absolute;
        width: 1.5rem;
        height: 1.5rem;
        padding: 0;
        border: 3px solid white;
        border-radius: 50%;
        background: rgb(0 0 0 / 0.25);
        box-shadow: 0 0 0 1.5px black, inset 0 0 0 1.5px black;
        cursor: inherit;
        translate: -50% -50%;
    }

    button:focus-visible {
        outline: 3px solid Highlight;
        outline-offset: 3px;
    }

    .inherited {
        border-style: dashed;
    }

    .unset:not(:focus-visible) {
        opacity: 0.4;
    }

    p {
        margin: 0;
        font-size: 0.85em;
        opacity: 0.75;
    }

    .crops {
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem;
    }
</style>
