import {parseFocalPoint} from 'image-panel/authoring';

/** A focal point as `[x, y]` fractions, or null if it's off, empty or not valid. */
export const focalPosition = value => value ? parseFocalPoint(value) : null;

const clamp = value => Math.min(1, Math.max(0, value));

/** The text for `[x, y]` fractions, kept within the image and rounded to whole percentages. */
export const formatFocalPoint = point => point.map(value => `${Math.round(clamp(value) * 100)}%`).join(' ');
