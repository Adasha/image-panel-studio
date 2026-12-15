import {AssetUrls} from './asset-urls.js';
import {createDocument} from './document.js';
import {OpenError, readProjectFile} from './project-file.js';
import {addSlides, assetSrc, replaceSources} from './slides.js';
import {claimProject, openStorage} from './storage.js';
import {DocumentStore} from './store.svelte.js';

/** Load an image to check that it works, and to find its size. */
function measure(src)
{
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve({width: img.naturalWidth, height: img.naturalHeight});
        img.onerror = () => reject(new Error('The image could not be loaded'));
        img.src = src;
    });
}

async function measureFile(file)
{
    const url = URL.createObjectURL(file);
    try
    {
        return await measure(url);
    }
    finally
    {
        URL.revokeObjectURL(url);
    }
}

/** The open project: its document, its images, and saving both as they change. */
export class Project
{
    store;
    urls = new AssetUrls();

    #storage;               // null when changes can't be saved
    #saved;                 // the last document saved, or being saved
    #saving = false;
    #warning = $state('');

    constructor(doc, {storage = null, warning = ''} = {})
    {
        this.store = new DocumentStore(doc);
        this.#storage = storage;
        this.#saved = doc;
        this.#warning = warning;
    }

    /** Open the saved project, or a new one. If it can't be saved to, it still opens, with a warning. */
    static async open()
    {
        try
        {
            const claimed = await claimProject();
            const storage = await openStorage();
            const doc = await storage.loadDocument() ?? createDocument();
            const assets = await storage.loadAssets();

            const project = new Project(doc, claimed ? {storage} : {
                warning: 'This project is open in another tab, so changes made here won’t be saved.',
            });
            const unused = [];
            for (const [id, blob] of assets)
            {
                if (id in doc.assets) project.urls.add(id, blob);
                else unused.push(id);
            }
            // Removed images are kept until now, because until the page closed, undo could bring them back.
            // Another tab's undo still could, so leave them if it has the project
            if (claimed && unused.length) await storage.deleteAssets(unused);
            return project;
        }
        catch (error)
        {
            console.error(error);
            return new Project(createDocument(), {
                warning: 'The saved project couldn’t be opened, so changes won’t be saved.',
            });
        }
    }

    /** Why changes aren't being saved, or an empty string. */
    get warning() { return this.#warning; }

    /** Save the current document, if it has changed. Changes made during a save are saved after it. */
    async save()
    {
        if (!this.#storage || this.#saving) return;
        this.#saving = true;
        try
        {
            while (this.#saved !== this.store.doc)
            {
                const {doc} = this.store;
                await this.#storage.saveDocument(doc);
                this.#saved = doc;
            }
            this.#warning = '';
        }
        catch (error)
        {
            console.error(error);
            this.#warning = 'The latest changes couldn’t be saved. The browser may be out of storage space.';
        }
        finally
        {
            this.#saving = false;
        }
    }

    /** Start again with an empty project. Undo brings the old one back. */
    clear()
    {
        this.store.change(() => createDocument());
    }

    /**
     * Replace the project with one from a file, in one undo step. Resolves to `problem`, why it couldn't be opened,
     * and `warnings` about anything that was lost.
     */
    async openFile(file)
    {
        const failed = problem => ({problem: `“${file.name}” couldn’t be opened. ${problem}`, warnings: []});
        let opened;
        try
        {
            opened = await readProjectFile(file);
        }
        catch (error)
        {
            if (error instanceof OpenError) return failed(error.message);
            throw error;
        }
        const {doc, images, dropped, missing} = opened;

        // New ids, so that these can't replace images that undo could need
        const sources = [];
        const assets = {};
        for (const [src, image] of images)
        {
            let size;
            try
            {
                size = await measureFile(image);
            }
            catch
            {
                return failed(`“${image.name}” isn’t an image this browser can show.`);
            }
            const id = crypto.randomUUID();
            try
            {
                await this.#storage?.saveAsset(id, image);
            }
            catch (error)
            {
                console.error(error);
                return failed('Its images couldn’t be stored. The browser may be out of storage space.');
            }
            this.urls.add(id, image);
            assets[id] = {filename: image.name, type: image.type, ...size};
            sources.push([src, assetSrc(id)]);
        }

        this.store.change(() => ({...replaceSources(doc, sources), assets}));

        const warnings = [];
        if (dropped.length) warnings.push(`Left out settings that image-panel doesn’t have: ${dropped.join(', ')}.`);
        if (missing.length) warnings.push(`These images aren’t in the file, so add them again: ${missing.join(', ')}.`);
        return {problem: '', warnings};
    }

    /** Add image files as slides, in one undo step. Returns a message for each that couldn't be added. */
    async addFiles(files)
    {
        const slides = [];
        const assets = {};
        const problems = [];

        // One at a time, as decoding a lot of photos at once takes a lot of memory
        for (const file of files)
        {
            let size;
            try
            {
                size = await measureFile(file);
            }
            catch
            {
                problems.push(`“${file.name}” isn’t an image this browser can show.`);
                continue;
            }
            const id = crypto.randomUUID();
            try
            {
                // Stored before the document refers to it, so a saved document never has images missing
                await this.#storage?.saveAsset(id, file);
            }
            catch (error)
            {
                console.error(error);
                problems.push(`“${file.name}” couldn’t be stored. The browser may be out of storage space.`);
                continue;
            }
            this.urls.add(id, file);
            assets[id] = {filename: file.name, type: file.type, ...size};
            slides.push({src: assetSrc(id)});
        }

        this.store.change(doc => addSlides(doc, slides, assets));
        return problems;
    }

    /** Add an image by URL. Returns messages, as `addFiles()` does. */
    async addUrl(url)
    {
        try
        {
            await measure(url);
        }
        catch
        {
            return [`No image could be loaded from ${url}`];
        }
        this.store.change(doc => addSlides(doc, [{src: url}]));
        return [];
    }
}
