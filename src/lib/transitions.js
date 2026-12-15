import schema from 'image-panel/schema.json';

/** Reading and writing transition strings, such as `wipe left 10%`. */

const {'x-types': TYPES, 'x-directions': DIRECTIONS} = schema.$defs.transition;

export const transitionTypes = Object.keys(TYPES);

/** Whether a type of transition has an option: `direction`, `feather` or `color`. */
export const hasOption = (type, option) => TYPES[type].options.includes(option);

/** The directions a type can go in, including sets to pick from at random. */
export function directionsFor(type)
{
    if (!hasOption(type, 'direction')) return [];
    const {cardinal, diagonal, sets} = DIRECTIONS;
    return TYPES[type].directions === 'cardinal'
        ? [...cardinal, ...Object.keys(sets).filter(set => set !== 'diagonal')]
        : [...cardinal, ...diagonal, ...Object.keys(sets)];
}

/** A feather is one CSS length or percentage, or a bare number of pixels. */
export const isFeather = text => /^\d*\.?\d+$/.test(text) || (/^\S*\d\S*$/.test(text) && CSS.supports('width', text));

/** A transition's parts. Options that aren't given are empty strings. */
export function parseTransition(value)
{
    const [name, ...rest] = value === false ? ['none'] : value.trim().split(/\s+/);
    const key = name.toLowerCase();
    const type = transitionTypes.find(type => type === key || TYPES[type].aliases?.includes(key)) ?? 'fade';
    const parts = {type, direction: '', feather: '', color: ''};

    if (hasOption(type, 'color')) parts.color = rest.join(' ');
    if (hasOption(type, 'direction'))
    {
        const directions = directionsFor(type);
        for (const token of rest)
        {
            if (directions.includes(token.toLowerCase())) parts.direction = token.toLowerCase();
            else if (hasOption(type, 'feather') && /\d/.test(token)) parts.feather = token;
        }
    }
    return parts;
}

/** A transition in a few words. */
export const describeTransition = value => parseTransition(value).type === 'none' ? 'None' : value.trim();

/** The string for a transition's parts, leaving out any its type doesn't have. */
export function formatTransition({type, direction, feather, color})
{
    return [
        type,
        directionsFor(type).includes(direction) && direction,
        hasOption(type, 'feather') && feather,
        hasOption(type, 'color') && color,
    ].filter(Boolean).join(' ');
}
