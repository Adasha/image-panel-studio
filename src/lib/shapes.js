/** Aspect ratios for the panel, to preview and export it at. */
export const shapes = ['16:9', '4:3', '1:1', '9:16'];

export const DEFAULT_SHAPE = shapes[0];

/** A shape as CSS, which can also be used in a calc(). */
export const cssRatio = shape => shape.replace(':', ' / ');

/** The shape a project is exported at. */
export const exportShape = ({editor}) => editor.export?.shape ?? DEFAULT_SHAPE;
