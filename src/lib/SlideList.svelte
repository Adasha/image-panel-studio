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

    /** What scrolls the list: the column it's in, or the page where the columns are stacked. */
    function findScroller()
    {
        const column = frame.closest('[data-column]');
        return column && getComputedStyle(column).overflowY === 'auto' ? column : document.scrollingElement;
    }

    /** Scroll while dragging near the top or bottom of what's in view, faster towards the edge. */
    function autoscroll(time, last = time)
    {
        if (!drag) return;
        const edge = 60;
        const scroller = findScroller();
        const page = scroller === document.scrollingElement;
        const {top, bottom} = page ? {top: 0, bottom: innerHeight} : scroller.getBoundingClientRect();
        const past = Math.min(0, drag.clientY - top - edge) + Math.max(0, drag.clientY - bottom + edge);
        if (past)
        {
            scroller.scrollBy(0, Math.max(-1.5, Math.min(1.5, past / edge)) * (time - last));
            updateDrag(drag.clientY);
        }
        requestAnimationFrame(next => autoscroll(next, time));
    }

    /** How far to show the dragged slide from its place. Kept within the list, or it would add more to scroll to. */
    const dragOffset = $derived.by(() => {
        if (!drag) return 0;
        const {offsetTop, offsetHeight} = list.children[drag.from];
        const down = list.offsetHeight - offsetTop - offsetHeight;
        return Math.max(-offsetTop, Math.min(down, drag.y - drag.startY));
    });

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
                style:translate={dragged ? `0 ${dragOffset}px` : null}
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
                    <span class="name" title={name(slide)}>{name(slide)}</span>
                </button>
                <button class="quiet" data-move="up" aria-label="Move {name(slide)} up" disabled={index === 0} onclick={() => step(index, -1)}>↑</button>
                <button class="quiet" data-move="down" aria-label="Move {name(slide)} down" disabled={index === slides.length - 1} onclick={() => step(index, 1)}>↓</button>
                <button class="quiet" data-remove aria-label="Remove {name(slide)}" onclick={() => remove(index)}>✕</button>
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
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 0.125rem;
        margin: 0;
        padding: 0 0.5rem 0.75rem;
        list-style: none;
    }

    li {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) repeat(3, auto);
        align-items: center;
        padding: 0.25rem;
        border: 2px solid transparent;
        border-radius: 0.5rem;
        background: var(--surface);
        scroll-margin: 1rem;
    }

    /* Being edited */
    .selected {
        border-color: var(--accent);
        background: var(--accent-soft);
    }

    .dragged {
        position: relative;
        z-index: 1;
        pointer-events: none;
        box-shadow: 0 0.25rem 1rem rgb(0 0 0 / 0.3);
    }

    .handle {
        padding: 0.75rem 0.375rem 0.75rem 0.125rem;
        color: var(--muted);
        cursor: grab;
        touch-action: none;
        -webkit-user-select: none;
        user-select: none;
    }

    .handle:hover {
        color: var(--text);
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
        font-weight: inherit;
        text-align: start;
    }

    .show:hover {
        background: none;
    }

    img {
        flex: none;
        width: 3.75rem;
        aspect-ratio: 3 / 2;
        border-radius: 0.25rem;
        object-fit: cover;
        background: var(--stage);
    }

    /* On screen in the preview */
    .current img {
        outline: 2px solid var(--accent);
        outline-offset: 1px;
    }

    .name {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .selected .name {
        font-weight: 600;
    }

    .quiet {
        min-width: 1.5rem;
        min-height: 2rem;
        padding: 0;
        color: var(--muted);
    }

    .quiet:disabled {
        opacity: 0.4;
    }

    .marker {
        position: absolute;
        inset-inline: 0.5rem;
        z-index: 2;
        height: 3px;
        margin-top: -1.5px;
        border-radius: 2px;
        background: var(--accent);
        pointer-events: none;
    }

    @media (pointer: coarse) {
        .quiet {
            min-width: 2.25rem;
            min-height: 2.75rem;
        }
    }
</style>
