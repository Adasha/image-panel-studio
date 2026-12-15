import {expect, test} from 'vitest';
import {describeChange} from '../../src/lib/describe-change.js';
import {createDocument, setIn} from '../../src/lib/document.js';
import {addSlides, fillSlide, moveSlide, removeSlide} from '../../src/lib/slides.js';

const doc = createDocument(['a', 'b', 'c']);

test.each([
    ['Interval changed', setIn(doc, ['config', 'interval'], 1)],
    ['Pause on hover changed', setIn(doc, ['editor', 'attributes', 'pause-on-hover'], true)],
    ['Folder changed', setIn(doc, ['editor', 'export', 'folder'], 'x/')],
    ['Slide added', addSlides(doc, [{src: 'd'}])],
    ['2 slides added', addSlides(doc, [{src: 'd'}, {src: 'e'}])],
    ['Slide removed', removeSlide(doc, 0)],
    ['Slide moved', moveSlide(doc, 0, 2)],
    ['Slide focal point changed', setIn(doc, ['config', 'slides', 1, 'focalPoint'], '10% 10%')],
    ['Slide details changed', fillSlide(doc, 0, {title: 'A', creator: 'B'})],
    ['Project changed', createDocument({loop: false, slides: ['x']})],
    ['Project changed', createDocument(['x', 'y'])],
])('%s', (label, after) => {
    expect(describeChange(doc, after)).toBe(label);
});
