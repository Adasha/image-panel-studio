import {readMetadata} from 'image-panel/authoring';

/** What has been read from each image file, by URL, so that choosing a slide again doesn't download it again. */
const files = new Map();

export const hasFileDetails = url => files.has(url);

/** The title, alt text and so on stored in an image file, leaving out any it lacks. Rejects if it can't be fetched. */
export async function readFileDetails(url)
{
    if (!files.has(url)) files.set(url, await readMetadata(url));
    return files.get(url);
}
