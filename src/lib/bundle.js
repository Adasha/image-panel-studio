import {CONFIG_NAME, DEFAULT_FOLDER, exportConfig, exportPage, isRemote, nameDownload, nameFiles, toJson} from './export.js';
import {ZipWriter} from './zip.js';

async function download(url, options)
{
    const response = await fetch(url, options);
    if (!response.ok) throw new Error(`HTTP ${response.status} loading ${url}`);
    return response.blob();
}

/**
 * Make a zip of a working page, its config and its images. `urls` gives added images' data.
 * Resolves to the zip, and the URLs of any images that had to be left where they are.
 */
export async function makeBundle(doc, urls, label)
{
    const zip = new ZipWriter();
    const addImage = (name, blob) => zip.add(DEFAULT_FOLDER + name, blob);

    const files = nameFiles(doc);
    for (const [src, name] of [...files.names]) await addImage(name, await download(urls.url(src)));

    const linked = new Set();
    for (const {src, srcset} of doc.config.slides)
    {
        if (!isRemote(src) || src.startsWith('data:') || files.names.has(src) || linked.has(src)) continue;
        let blob = null;
        try
        {
            // With a srcset the browser would use that, so a copy of this one would go unused
            // The preview's cached copy may lack the headers that allow reading it, so get it again
            if (!srcset) blob = await download(src, {cache: 'reload'});
        }
        catch
        {
            // Most likely a site that doesn't let others read its images
        }
        if (blob?.type.startsWith('image/')) await addImage(nameDownload(files, src, blob.type), blob);
        else linked.add(src);
    }

    const config = exportConfig(doc, files.names, DEFAULT_FOLDER);
    await zip.add(CONFIG_NAME, toJson(config));
    await zip.add('index.html', exportPage(doc, config, label));
    return {blob: zip.finish(), linked: [...linked]};
}
