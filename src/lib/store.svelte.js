import {describeChange} from './describe-change.js';
import {setIn} from './document.js';

/** Freeze a value and everything in it. Parts that are already frozen came from an earlier document, so are skipped. */
function deepFreeze(value)
{
    if (value === null || typeof value !== 'object' || Object.isFrozen(value)) return value;
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
    return value;
}

/**
 * Holds the project document and its undo history. Every edit goes through `set()` or `change()`.
 * Documents are frozen, so an edit that bypasses the store throws instead of being missed by undo.
 */
export class DocumentStore
{
    // Raw, because documents are replaced rather than changed in place
    #doc = $state.raw();
    #past = $state.raw([]);
    #future = $state.raw([]);
    #mergeKey = null;

    constructor(doc)
    {
        this.#doc = deepFreeze(doc);
    }

    /** The current document. Read-only. */
    get doc() { return this.#doc; }

    get canUndo() { return this.#past.length > 0; }

    get canRedo() { return this.#future.length > 0; }

    /** What undo would undo, in a few words. */
    get undoLabel() { return this.canUndo ? describeChange(this.#past.at(-1), this.#doc) : ''; }

    get redoLabel() { return this.canRedo ? describeChange(this.#doc, this.#future.at(-1)) : ''; }

    /** Set the value at a path, or remove it with `undefined`. See `setIn()`, and `change()` for `options`. */
    set(path, value, options)
    {
        this.change(doc => setIn(doc, path, value), options);
    }

    /**
     * Replace the document with `update(doc)`, as one undo step. Returning the same document does nothing.
     *
     * For continuous edits, such as typing or dragging a slider, pass a `merge` key that identifies the control.
     * Consecutive changes with the same key share an undo step, until `endMerge()`.
     */
    change(update, {merge = null} = {})
    {
        const next = update(this.#doc);
        if (next === this.#doc) return;
        if (next === null || typeof next !== 'object') throw new TypeError('An update must return a document');

        const merging = merge !== null && merge === this.#mergeKey;
        if (!merging) this.#past = [...this.#past, this.#doc];
        this.#future = [];
        this.#mergeKey = merge;
        this.#doc = deepFreeze(next);
    }

    /** Finish a continuous edit, for example on blur or pointerup, so the next one is a separate undo step. */
    endMerge()
    {
        this.#mergeKey = null;
    }

    undo()
    {
        if (!this.canUndo) return;
        this.#future = [...this.#future, this.#doc];
        this.#doc = this.#past.at(-1);
        this.#past = this.#past.slice(0, -1);
        this.endMerge();
    }

    redo()
    {
        if (!this.canRedo) return;
        this.#past = [...this.#past, this.#doc];
        this.#doc = this.#future.at(-1);
        this.#future = this.#future.slice(0, -1);
        this.endMerge();
    }
}
