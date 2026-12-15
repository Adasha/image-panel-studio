/** Save a blob to the author's downloads. */
export function saveFile(blob, filename)
{
    const url = URL.createObjectURL(blob);
    Object.assign(document.createElement('a'), {href: url, download: filename}).click();
    // Some browsers start the download a little later
    setTimeout(() => URL.revokeObjectURL(url), 60000);
}
