import {describe, expect, test} from 'vitest';
import {formatMotion, motionPresets, parseMotion, presetName} from '../../src/lib/motions.js';
import {attributeSettings, describeSetting, panelSettings} from '../../src/lib/settings.js';
import {directionsFor, formatTransition, parseTransition} from '../../src/lib/transitions.js';
import {validateConfig} from '../../src/lib/validation.js';

const find = name => [...panelSettings, ...attributeSettings].find(setting => setting.name === name);

describe('settings', () => {
    test('come from the schema, with a kind for each type', () => {
        const kinds = ['autoplay', 'interval', 'fit', 'position', 'transition', 'motion', 'keyboard'].map(name => find(name).kind);
        expect(kinds).toEqual(['boolean', 'number', 'choice', 'text', 'transition', 'motion', 'boolean']);
        expect(find('slides')).toBeUndefined();
        expect(find('src')).toBeUndefined();
    });

    test('have readable labels, defaults and paths', () => {
        expect(find('transitionDuration')).toMatchObject({label: 'Transition duration', default: 1000, path: ['config', 'transitionDuration']});
        expect(find('pause-on-hover')).toMatchObject({label: 'Pause on hover', path: ['editor', 'attributes', 'pause-on-hover']});
    });

    test('check numbers against the schema', () => {
        expect(find('interval').check('0')).toBe('');
        expect(find('interval').check('-1')).toBe('Enter a number, 0 or more.');
        expect(find('startIndex').check('1.5')).toBe('Enter a whole number, 0 or more.');
    });

    test('check focal points with image-panel', () => {
        expect(find('focalPoint').check('left 30% top 20%')).toBe('');
        expect(find('focalPoint').check('none')).toBe('');
        expect(find('focalPoint').check('10px 20px')).not.toBe('');
    });

    test('give plain settings added later a field', () => {
        expect(describeSetting('newThing', {type: 'string'}, [])).toMatchObject({kind: 'text', label: 'New thing', hint: ''});
    });
});

describe('transitions', () => {
    test.each(['fade', 'none', 'dip', 'dip #1a1a1a', 'dip rgb(0 0 0 / 50%)', 'wipe left 10%', 'wipe 24', 'slide up-left', 'push cardinal'])(
        '"%s" survives being read and written',
        value => {
            expect(formatTransition(parseTransition(value))).toBe(value);
            expect(validateConfig({slides: [], transition: value})).toEqual([]);
        },
    );

    test('understands aliases, false, and options in any order', () => {
        expect(parseTransition('dissolve').type).toBe('fade');
        expect(parseTransition(false).type).toBe('none');
        expect(formatTransition(parseTransition(' Wipe 10%  LEFT '))).toBe('wipe left 10%');
    });

    test('drops options the type does not have', () => {
        expect(formatTransition({type: 'push', direction: 'up-left', feather: '10%', color: 'red'})).toBe('push');
        expect(directionsFor('push')).not.toContain('diagonal');
    });
});

describe('motions', () => {
    test('presets are valid, and recognised however they are written', () => {
        for (const [name, motion] of Object.entries(motionPresets))
        {
            expect(validateConfig({slides: [], motion})).toEqual([]);
            expect(presetName(motion)).toBe(name);
        }
        expect(presetName(['scale(1.12) translate(4%, 0)', 'scale(1.12) translate(-4%, 0)'])).toBe('Pan left');
        expect(presetName(['scale(1)', 'scale(3)'])).toBeUndefined();
    });

    test('keeps every keyframe, the easing and the origin', () => {
        const motion = {keyframes: ['scale(1)', null, 'scale(2)'], easing: 'ease-in', origin: 'top left'};
        expect(formatMotion(parseMotion(motion))).toEqual({...motion, keyframes: ['scale(1)', '', 'scale(2)']});
    });
});
