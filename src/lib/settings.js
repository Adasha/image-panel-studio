import {parseFocalPoint, parseFocalRange} from 'image-panel/authoring';
import schema from 'image-panel/schema.json';

/**
 * The panel's settings, as listed in image-panel's schema. New plain settings (an on/off, a number, text or
 * a choice) get a field without any changes here. New types with a grammar of their own need a `kind`.
 */

// Slides have their own editor, and basePath depends on where the slideshow is exported to
const NOT_SETTINGS = ['$schema', 'basePath', 'slides', 'src'];

const SUPPLEMENTS = {
    interval: {step: 100},
    transitionDuration: {step: 100},
    shuffle: {note: 'The preview keeps the slides in order.'},
    startIndex: {note: 'Counts from 0. The preview only uses it when it first loads.'},
    // No default in the schema, but leaving them out means the same
    focalPoint: {default: 'none'},
    motion: {default: 'none'},
};

const supports = (property, message) => text => CSS.supports(property, text) ? '' : message;

export const checkEasing = supports('transition-timing-function', 'Enter a CSS easing, such as ease-out.');
export const checkTransform = supports('transform', 'Enter a CSS transform, such as scale(1.2).');
export const checkOrigin = supports('transform-origin', 'Enter a CSS transform origin, such as top left.');

/** For text with a grammar: returns what's wrong with it, or an empty string. */
const CHECKS = {
    position: supports('object-position', 'Enter a CSS position, such as left 20%.'),
    focalPoint: text => text === 'none' || parseFocalPoint(text) ? '' : 'Enter keywords or percentages, such as 50% 30%, or none.',
    focalRange: text => parseFocalRange(text) ? '' : 'Enter one or two percentages, such as 40% 10%.',
    easing: checkEasing,
};

const SPECIAL = ['transition', 'motion'];

/** `transitionDuration` or `pause-on-hover` as words. */
function words(name)
{
    const text = name.replace(/([A-Z])/g, ' $1').replaceAll('-', ' ').toLowerCase();
    return text[0].toUpperCase() + text.slice(1);
}

function checkNumber({type, minimum = -Infinity})
{
    const whole = type === 'integer';
    return text => {
        const number = Number(text);
        if (Number.isFinite(number) && number >= minimum && (!whole || Number.isInteger(number))) return '';
        return `Enter a ${whole ? 'whole ' : ''}number${minimum === -Infinity ? '' : `, ${minimum} or more`}.`;
    };
}

/** Everything a field needs to know about a setting. `path` is where its value is in the document. */
export function describeSetting(name, property, path)
{
    const type = property.$ref?.split('/').at(-1);
    const definition = {...schema.$defs[type], ...property};
    const {note, ...supplement} = SUPPLEMENTS[name] ?? {};
    const setting = {
        name,
        path,
        label: words(name),
        hint: [definition.description?.replaceAll('`', ''), note].filter(Boolean).join(' '),
        default: definition.default,
        ...supplement,
    };

    if (SPECIAL.includes(type)) return {...setting, kind: type};
    if (definition.enum) return {...setting, kind: 'choice', options: definition.enum};
    if (definition.type === 'boolean') return {...setting, kind: 'boolean', default: setting.default ?? false};
    if (['number', 'integer'].includes(definition.type))
    {
        return {...setting, kind: 'number', minimum: definition.minimum, check: checkNumber(definition)};
    }
    return {...setting, kind: 'text', check: CHECKS[type] ?? (() => ''), suggestions: definition.examples ?? []};
}

const list = (properties, path) => Object.entries(properties)
    .filter(([name]) => !NOT_SETTINGS.includes(name))
    .map(([name, property]) => describeSetting(name, property, [...path, name]));

/** Settings that go in the config. */
export const panelSettings = list(schema.$defs.config.properties, ['config']);

/** Options that only exist as HTML attributes, so they can't be in the config. */
export const attributeSettings = list(schema['x-attributeOnly'], ['editor', 'attributes']);
