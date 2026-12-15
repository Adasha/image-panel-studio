import Ajv from 'ajv/dist/2020.js';
import schema from 'image-panel/schema.json';

// Registered by name so strict mode still catches anything unexpected in a new schema version
const ANNOTATIONS = ['x-attribute', 'x-attributeOnly', 'x-directions', 'x-inherits', 'x-types'];

const ajv = new Ajv({allErrors: true, allowUnionTypes: true});
ANNOTATIONS.forEach(keyword => ajv.addKeyword(keyword));

const validate = ajv.compile(schema);

/** Check a slideshow config against image-panel's schema. Returns Ajv's errors, or an empty array. */
export function validateConfig(config)
{
    return validate(config) ? [] : [...validate.errors];
}
