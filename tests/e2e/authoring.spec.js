import {expect, test} from '@playwright/test';

test('readMetadata reads a local file through a blob: URL', async ({page}) => {
    await page.goto('/tests/e2e/authoring.html');
    const metadata = await page.evaluate(async () => {
        const xmp = `http://ns.adobe.com/xap/1.0/\0<x:xmpmeta xmlns:x="adobe:ns:meta/">
            <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
                <rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/">
                    <dc:title><rdf:Alt><rdf:li xml:lang="x-default">Lake</rdf:li></rdf:Alt></dc:title>
                </rdf:Description>
            </rdf:RDF></x:xmpmeta>`;
        const payload = new TextEncoder().encode(xmp);
        const length = payload.length + 2;
        // Just enough of a JPEG: start of image, one APP1 segment, end of image
        const file = new File(
            [new Uint8Array([0xFF, 0xD8, 0xFF, 0xE1, length >> 8, length & 0xFF]), payload, new Uint8Array([0xFF, 0xD9])],
            'lake.jpg',
            {type: 'image/jpeg'},
        );
        const url = URL.createObjectURL(file);
        try
        {
            return await window.authoring.readMetadata(url);
        }
        finally
        {
            URL.revokeObjectURL(url);
        }
    });
    expect(metadata.title).toBe('Lake');
});
