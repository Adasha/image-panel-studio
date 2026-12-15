import {words} from './settings.js';

/** The keys whose values differ between two objects. */
const changedKeys = (before = {}, after = {}) =>
    Object.keys({...before, ...after}).filter(key => before[key] !== after[key]);

const count = (number, noun) => number === 1 ? noun : `${number} ${noun.toLowerCase()}s`;

function describeSlides(before, after)
{
    const added = after.filter(slide => !before.includes(slide)).length;
    const removed = before.filter(slide => !after.includes(slide)).length;
    if (!added && !removed) return 'Slide moved';
    if (!removed) return `${count(added, 'Slide')} added`;
    if (!added) return `${count(removed, 'Slide')} removed`;
    if (added > 1 || removed > 1) return '';

    const index = after.findIndex(slide => !before.includes(slide));
    const keys = changedKeys(before[index], after[index]);
    return keys.length === 1 ? `Slide ${words(keys[0]).toLowerCase()} changed` : 'Slide details changed';
}

/** What an edit did, in a few words, worked out from the documents before and after it. */
export function describeChange(before, after)
{
    const settings = changedKeys(before.config, after.config);
    const editor = ['attributes', 'export'].flatMap(part => changedKeys(before.editor[part], after.editor[part]));
    const keys = [...settings, ...editor];
    if (keys.length === 1)
    {
        const text = keys[0] === 'slides' ? describeSlides(before.config.slides, after.config.slides) : `${words(keys[0])} changed`;
        if (text) return text;
    }
    return 'Project changed';
}
