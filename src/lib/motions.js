/** Ready-made motions, and reading and writing the different ways to write one. */

export const motionPresets = {
    'Zoom in': {from: 'scale(1)', to: 'scale(1.15)', easing: 'ease-out'},
    'Zoom out': {from: 'scale(1.15)', to: 'scale(1)', easing: 'ease-out'},
    'Pan left': {from: 'scale(1.12) translate(4%, 0)', to: 'scale(1.12) translate(-4%, 0)'},
    'Pan right': {from: 'scale(1.12) translate(-4%, 0)', to: 'scale(1.12) translate(4%, 0)'},
};

/** The parts of a motion that's a list of transforms, or an object. */
export function parseMotion(motion)
{
    const {easing = 'linear', origin = '', ...rest} = Array.isArray(motion) ? {keyframes: motion} : motion;
    const frames = rest.keyframes ?? [rest.from, rest.to];
    return {frames: frames.map(frame => frame ?? ''), easing, origin};
}

export function formatMotion({frames, easing, origin})
{
    return {
        ...(frames.length === 2 ? {from: frames[0], to: frames[1]} : {keyframes: frames}),
        ...(easing !== 'linear' && {easing}),
        ...(origin && {origin}),
    };
}

/** The name of the preset a motion matches, however it's written, or undefined. */
export function presetName(motion)
{
    const key = value => JSON.stringify(formatMotion(parseMotion(value)));
    return Object.keys(motionPresets).find(name => key(motionPresets[name]) === key(motion));
}

/** A motion in a word or two. */
export function describeMotion(motion)
{
    if (motion === 'random') return 'Random';
    if (!motion || typeof motion !== 'object') return 'None';
    return presetName(motion) ?? 'Custom';
}
