import {describe, expect, test} from 'vitest';
import {sampleConfig} from '../../src/lib/sample.js';
import {validateConfig} from '../../src/lib/validation.js';

describe('validateConfig', () => {
    test('accepts the sample config', () => {
        expect(validateConfig(sampleConfig)).toEqual([]);
    });

    test('accepts a bare slide array, and custom slide fields', () => {
        expect(validateConfig(['a.jpg', {src: 'b.jpg', caption: 'Kept'}])).toEqual([]);
    });

    test('rejects unknown panel settings', () => {
        expect(validateConfig({slides: ['a.jpg'], editor: {}})).not.toEqual([]);
    });
});
