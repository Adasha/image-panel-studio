import {beforeEach, describe, expect, test} from 'vitest';
import {createDocument} from '../../src/lib/document.js';
import {DocumentStore} from '../../src/lib/store.svelte.js';

const INTERVAL = ['config', 'interval'];

describe('DocumentStore', () => {
    let store;
    const interval = () => store.doc.config.interval;

    beforeEach(() => {
        store = new DocumentStore(createDocument({interval: 1, slides: ['a.jpg', 'b.jpg']}));
    });

    test('undoes and redoes edits in order', () => {
        const original = store.doc;
        store.set(INTERVAL, 2);
        store.set(INTERVAL, 3);
        store.undo();
        expect(interval()).toBe(2);
        store.undo();
        expect(store.doc).toBe(original);
        store.redo();
        store.redo();
        expect(interval()).toBe(3);
    });

    test('reports what is possible, and ignores undo and redo when they are not', () => {
        const original = store.doc;
        expect([store.canUndo, store.canRedo]).toEqual([false, false]);
        store.undo();
        store.redo();
        expect(store.doc).toBe(original);

        store.set(INTERVAL, 2);
        expect([store.canUndo, store.canRedo]).toEqual([true, false]);
        store.undo();
        expect([store.canUndo, store.canRedo]).toEqual([false, true]);
    });

    test('a new edit clears redo, but an edit that changes nothing does not', () => {
        store.set(INTERVAL, 2);
        store.undo();
        store.set(INTERVAL, 1);
        expect(store.canRedo).toBe(true);
        expect(store.canUndo).toBe(false);
        store.set(INTERVAL, 5);
        expect(store.canRedo).toBe(false);
    });

    test('change() makes several edits in one step', () => {
        store.change(doc => ({...doc, config: {...doc.config, loop: false, slides: doc.config.slides.toReversed()}}));
        expect(store.doc.config.slides.map(slide => slide.src)).toEqual(['b.jpg', 'a.jpg']);
        store.undo();
        expect(store.doc.config).toEqual({interval: 1, slides: [{src: 'a.jpg'}, {src: 'b.jpg'}]});
    });

    test('leaves the document alone if an update fails', () => {
        const original = store.doc;
        expect(() => store.change(() => { throw new Error('nope'); })).toThrow('nope');
        expect(() => store.change(() => undefined)).toThrow(TypeError);
        expect(store.doc).toBe(original);
        expect(store.canUndo).toBe(false);
    });

    test('refuses edits that bypass it', () => {
        expect(() => { store.doc.config.interval = 9; }).toThrow(TypeError);
        store.set(['config', 'slides', 0, 'motion'], {to: {scale: 1.2}});
        expect(() => { store.doc.config.slides[0].motion.to.scale = 2; }).toThrow(TypeError);
    });

    describe('merging', () => {
        const drag = value => store.set(INTERVAL, value, {merge: 'interval'});

        test('makes one step from consecutive changes with the same key', () => {
            [2, 3, 4].forEach(drag);
            store.undo();
            expect(interval()).toBe(1);
            store.redo();
            expect(interval()).toBe(4);
        });

        test('stops at endMerge()', () => {
            drag(2);
            store.endMerge();
            drag(3);
            store.undo();
            expect(interval()).toBe(2);
        });

        test('stops at an edit with another key, or none', () => {
            drag(2);
            store.set(['config', 'loop'], false, {merge: 'loop'});
            store.set(['config', 'shuffle'], true);
            drag(3);
            store.undo();
            expect(store.doc.config).toMatchObject({interval: 2, loop: false, shuffle: true});
            store.undo();
            expect(store.doc.config.shuffle).toBeUndefined();
            store.undo();
            expect(store.doc.config.loop).toBeUndefined();
        });

        test('stops at undo and redo', () => {
            drag(2);
            store.undo();
            store.redo();
            drag(3);
            store.undo();
            expect(interval()).toBe(2);
        });
    });
});
