<script>
    import {tick} from 'svelte';
    import {flip} from 'svelte/animate';
    import {prefersReducedMotion} from 'svelte/motion';
    import {moveSlide, removeSlide, SlideKeys, slideName} from './slides.js';

    /**
     * `current` is the index of the slide in the preview, and `selected` the one being edited.
     * `onselect` is called with one to show and edit.
     */
    let {project, current, selected, onselect} = $props();

    const store = $derived(project.store);
    const slides = $derived(store.doc.config.slides);

    // Rows keep their elements while a slide is edited, or a click that ends an edit would miss
    const slideKeys = new SlideKeys();
    const keys = $derived(slideKeys.update(slides));

    let frame;
    let list;
    let status = $state('');
    let statusTimer;

    // The slide being dragged: {slide, from, to, startY, y, clientY, pointerId}. startY and y are within the list.
    // Raw, so that the slide can be compared with the ones in the document
    let drag = $state.raw(null);

    const name = slide => slideName(store.doc, slide);

    /** Tell screen readers what happened. Delayed, or the focused button being announced again would drown it out. */
    function announce(message)
    {
        clearTimeout(statusTimer);
        status = '';
        statusTimer = setTimeout(() => status = message, 500);
    }

    function move(from, to)
    {
        const slide = slides[from];
        store.change(doc => moveSlide(doc, from, to));
        announce(`${name(slide)} moved to ${to + 1} of ${slides.length}`);
    }

    async function step(index, by)
    {
        const to = index + by;
        move(index, to);
        await tick();
        // Moving the row loses focus in some browsers, and the button may now be disabled
        const row = list.children[to];
        const [same, other] = by < 0 ? ['up', 'down'] : ['down', 'up'];
        const button = row.querySelector(`[data-move="${same}"]:enabled`) ?? row.querySelector(`[data-move="${other}"]`);
        row.scrollIntoView({block: 'nearest'});
        button.focus({preventScroll: true});
    }

    async function remove(index)
    {
        const removed = name(slides[index]);
        store.change(doc => removeSlide(doc, index));
        announce(`${removed} removed`);
        await tick();
        list?.children[Math.min(index, slides.length - 1)]?.querySelector('[data-remove]').focus();
    }


    // Dragging

    /** Where in the order the dragged slide would go, from the middles of the rows. */
    function dropIndex(y)
    {
        const before = [...list.children].findIndex(row => row.offsetTop + row.offsetHeight / 2 > y);
        const spot = before === -1 ? slides.length : before;
        // Taking the slide out moves everything after it up one
        return spot > drag.from ? spot - 1 : spot;
    }

    function updateDrag(clientY)
    {
        const y = clientY - frame.getBoundingClientRect().top;
        drag = {...drag, clientY, y, to: dropIndex(y)};
    }

    function startDrag(event, index)
    {
        if (drag || !event.isPrimary || event.button !== 0) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        const y = event.clientY - frame.getBoundingClientRect().top;
        drag = {slide: slides[index], from: index, to: index, startY: y, y, clientY: event.clientY, pointerId: event.pointerId};
        requestAnimationFrame(autoscroll);
    }

    function moveDrag(event)
    {
        if (event.pointerId !== drag?.pointerId) return;
        updateDrag(event.clientY);
    }

    function endDrag(event)
    {
        if (event.pointerId !== drag?.pointerId) return;
        const {slide, from, to} = drag;
        drag = null;
        // Undo, say, could have changed the list since the drag began
        if (slides[from] === slide && to !== from) move(from, to);
    }

    function cancelDrag(event)
    {
        if (event.pointerId === drag?.pointerId) drag = null;
    }

    function onkeydown(event)
    {
        if (event.key !== 'Escape' || !drag) return;
        event.preventDefault();
        drag = null;
        announce('Move cancelled');
    }

    /** Scroll the page while dragging near its top or bottom, faster towards the edge. */
    function autoscroll(time, last = time)
    {
        if (!drag) return;
        const edge = 80;
        const past = Math.min(0, drag.clientY - edge) + Math.max(0, drag.clientY - innerHeight + edge);
        if (past)
        {
            scrollBy(0, Math.max(-1.5, Math.min(1.5, past / edge)) * (time - last));
            updateDrag(drag.clientY);
        }
        requestAnimationFrame(next => autoscroll(next, time));
    }

    /** The gap the dragged slide would drop into, or null if that's where it already is. */
    const marker = $derived.by(() => {
        if (!drag || drag.to === drag.from) return null;
        const row = list.children[drag.to];
        return drag.to < drag.from ? row.offsetTop : row.offsetTop + row.offsetHeight;
    });
</script>

<svelte:window {onkeydown} />

<div class="frame" class:dragging={drag} bind:this={frame}>
    <ol bind:this={list} aria-label="Slides">
        {#each slides as slide, index (keys[index])}
            {@const dragged = drag?.slide === slide}
            <li
                class:dragged
                class:current={index === current}
                class:selected={index === selected}
                style:translate={dragged ? `0 ${drag.y - drag.startY}px` : null}
                animate:flip={{duration: prefersReducedMotion.current ? 0 : 150}}
            >
                <span
                    class="handle"
                    aria-hidden="true"
                    title="Drag to reorder"
                    onpointerdown={event => startDrag(event, index)}
                    onpointermove={moveDrag}
                    onpointerup={endDrag}
                    onpointercancel={cancelDrag}
                    onlostpointercapture={cancelDrag}
                >⠿</span>
                <button
                    class="show"
                    aria-label="Show {name(slide)}"
                    aria-current={index === current ? 'true' : null}
                    aria-pressed={index === selected}
                    onclick={() => onselect(index)}
                >
                    <img src={project.urls.url(slide.src)} alt="" loading="lazy" decoding="async" draggable="false">
                    <span class="name">{name(slide)}</span>
                </button>
                <button data-move="up" aria-label="Move {name(slide)} up" disabled={index === 0} onclick={() => step(index, -1)}>↑</button>
                <button data-move="down" aria-label="Move {name(slide)} down" disabled={index === slides.length - 1} onclick={() => step(index, 1)}>↓</button>
                <button data-remove aria-label="Remove {name(slide)}" onclick={() => remove(index)}>✕</button>
            </li>
        {/each}
    </ol>
    {#if marker !== null}
        <div class="marker" style:top="{marker}px"></div>
    {/if}
</div>
<p class="visually-hidden" role="status">{status}</p>

<style>
    .frame {
        position: relative;
    }

    ol {
        margin: 0;
        padding: 0;
        list-style: none;
    }

    li {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) repeat(3, auto);
        align-items: center;
        gap: 0.25rem;
        padding: 0.25rem;
        border-radius: 0.5rem;
        background: Canvas;
        scroll-margin: 1rem;
    }

    .current {
        background: color-mix(in srgb, AccentColor 15%, Canvas);
    }

    .selected {
        outline: 2px solid AccentColor;
        outline-offset: -2px;
    }

    .dragged {
        position: relative;
        z-index: 1;
        pointer-events: none;
        box-shadow: 0 0.25rem 1rem rgb(0 0 0 / 0.3);
    }

    .handle {
        padding: 0.75rem 0.25rem;
        cursor: grab;
        opacity: 0.6;
        touch-action: none;
        -webkit-user-select: none;
        user-select: none;
    }

    .handle:hover {
        opacity: 1;
    }

    /* The pointer leaves the handle during a drag */
    :global(:root:has(.dragging), :root:has(.dragging) *) {
        cursor: grabbing !important;
    }

    .show {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        min-width: 0;
        padding: 0;
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
        text-align: start;
        cursor: pointer;
    }

    img {
        flex: none;
        width: 4.5rem;
        aspect-ratio: 3 / 2;
        border-radius: 0.25rem;
        object-fit: cover;
        background: color-mix(in srgb, CanvasText 10%, Canvas);
    }

    .name {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .marker {
        position: absolute;
        inset-inline: 0;
        z-index: 2;
        height: 3px;
        margin-top: -1.5px;
        border-radius: 2px;
        background: Highlight;
        pointer-events: none;
    }
</style>
