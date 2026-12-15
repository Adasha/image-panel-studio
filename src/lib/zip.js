import {strFromU8, strToU8, unzipSync, Zip, ZipPassThrough} from 'fflate';

/** Builds a zip. Files aren't compressed, as images already are. */
export class ZipWriter
{
    #parts = [];
    #zip = new Zip((error, chunk) => {
        if (error) throw error;
        this.#parts.push(chunk);
    });

    /** Add a file, from a string or a blob. */
    async add(name, content)
    {
        const bytes = typeof content === 'string' ? strToU8(content) : new Uint8Array(await content.arrayBuffer());
        const file = new ZipPassThrough(name);
        this.#zip.add(file);
        file.push(bytes, true);
    }

    finish()
    {
        this.#zip.end();
        return new Blob(this.#parts, {type: 'application/zip'});
    }
}

/** The files in a zip, as a map of paths to bytes. Throws if it isn't a zip. */
export async function readZip(blob)
{
    const files = unzipSync(new Uint8Array(await blob.arrayBuffer()), {
        // Folders, and the extra files macOS adds
        filter: ({name}) => !name.endsWith('/') && !name.startsWith('__MACOSX/'),
    });
    return new Map(Object.entries(files));
}

export const bytesToText = strFromU8;
