<script>
    /**
     * A text or number input that only passes on values that pass `check`, once the author has finished typing.
     * Half-typed values would otherwise reach the preview, such as an interval of 3 on the way to 3000.
     */
    let {id, value, onchange, check = () => '', suggestions = [], ...rest} = $props();

    let problem = $state('');

    // A new value, from undo for example, replaces whatever was typed
    $effect(() => {
        void value;
        problem = '';
    });

    function findProblem(input)
    {
        if (input.validity.badInput) return 'Enter a number.';
        const text = input.value.trim();
        return text && check(text);
    }

    function commit({currentTarget: input})
    {
        problem = findProblem(input);
        if (problem || input.value === String(value)) return;
        onchange(input.value.trim());
        // If that made no difference, such as clearing a field that's already at its default, Svelte won't update it
        input.value = value;
    }

    // Firefox leaves out some change events once a script has set the value, as commit() does
    function onkeydown(event)
    {
        if (event.key === 'Enter') commit(event);
    }

    function recheck({currentTarget: input})
    {
        // Only to clear a problem, rather than complain while the author is typing
        if (problem) problem = findProblem(input);
    }
</script>

<div class="text">
    <input
        type="text"
        {id}
        {value}
        autocomplete="off"
        autocapitalize="none"
        spellcheck="false"
        list={suggestions.length ? `${id}-suggestions` : null}
        aria-invalid={problem ? 'true' : null}
        aria-describedby="{id}-hint {id}-problem"
        onchange={commit}
        onblur={commit}
        {onkeydown}
        oninput={recheck}
        {...rest}
    >
    {#if suggestions.length}
        <datalist id="{id}-suggestions">
            {#each suggestions as suggestion (suggestion)}
                <option value={suggestion}></option>
            {/each}
        </datalist>
    {/if}
    <p id="{id}-problem" role="alert" hidden={!problem}>{problem}</p>
</div>

<style>
    input {
        box-sizing: border-box;
        width: 100%;
    }

    [aria-invalid] {
        border-color: var(--danger);
        box-shadow: 0 0 0 1px var(--danger);
    }

    p {
        margin-top: 0.25rem;
        color: var(--danger);
        font-size: 0.8125rem;
    }
</style>
