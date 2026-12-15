<script module>
    const FLIPS = {horizontal: 'scaleX(-1)', vertical: 'scaleY(-1)', both: 'scale(-1, -1)'};
    const MIRRORS = {horizontal: [true, false], vertical: [false, true], both: [true, true]};
</script>

<script>
    import {placeFocalPoint} from 'image-panel/authoring';

    /**
     * How an image is cropped in a panel with the given aspect ratio. `point` and `range` are fractions, or null.
     * The range is drawn as the area of the panel that random motion can take the point to.
     */
    let {src, label, ratio, look, point, range} = $props();

    let img;
    let loaded = $state(false);

    $effect(() => {
        img.style.objectFit = look.fit;
        img.style.objectPosition = look.position;
        img.style.transform = [look.transform, FLIPS[look.flip]].filter(Boolean).join(' ');
        if (loaded && point) placeFocalPoint(img, point, MIRRORS[look.flip]);
    });
</script>

<figure style:--ratio={ratio}>
    <div class="box">
        <img bind:this={img} {src} alt="" draggable="false" onload={() => { loaded = true; }}>
        {#if point && range?.some(Boolean)}
            <div class="range" style:width="{range[0] * 100}%" style:height="{range[1] * 100}%"></div>
        {/if}
    </div>
    <figcaption>{label}</figcaption>
</figure>

<style>
    figure {
        margin: 0;
        color: var(--muted);
        font-size: 0.75rem;
        text-align: center;
    }

    .box {
        position: relative;
        height: 4.5rem;
        aspect-ratio: var(--ratio);
        overflow: hidden;
        border-radius: 0.25rem;
        background: var(--stage);
    }

    img {
        display: block;
        width: 100%;
        height: 100%;
    }

    .range {
        position: absolute;
        top: 50%;
        left: 50%;
        box-sizing: border-box;
        min-width: 2px;
        min-height: 2px;
        border: 1px dashed white;
        outline: 1px dashed black;
        translate: -50% -50%;
    }
</style>
