/** Keeps the project in IndexedDB: the document in one store, and each added image's data in another. */

const NAME = 'image-panel-studio';
const CURRENT = 'current';

const result = request => new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
});

/** Resolves once a transaction's changes are stored. */
const done = transaction => new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
});

/**
 * Claim the project for this tab until it closes. Resolves to false if another tab has it.
 * Waits a moment first, because reloading can overlap with the old page letting go.
 */
export function claimProject()
{
    return new Promise((resolve, reject) => {
        navigator.locks.request(NAME, {signal: AbortSignal.timeout(1000)}, () => {
            resolve(true);
            return new Promise(() => {});
        }).catch(error => ['AbortError', 'TimeoutError'].includes(error.name) ? resolve(false) : reject(error));
    });
}

export async function openStorage()
{
    const request = indexedDB.open(NAME, 1);
    request.onupgradeneeded = () => {
        request.result.createObjectStore('projects');
        request.result.createObjectStore('assets');
    };
    return new Storage(await result(request));
}

class Storage
{
    #db;

    constructor(db)
    {
        this.#db = db;
    }

    /** The saved document, or undefined. */
    loadDocument()
    {
        return result(this.#db.transaction('projects').objectStore('projects').get(CURRENT));
    }

    saveDocument(doc)
    {
        const transaction = this.#db.transaction('projects', 'readwrite');
        transaction.objectStore('projects').put(doc, CURRENT);
        return done(transaction);
    }

    /** Every stored image, as `[id, blob]` pairs. */
    async loadAssets()
    {
        const store = this.#db.transaction('assets').objectStore('assets');
        const [ids, blobs] = await Promise.all([result(store.getAllKeys()), result(store.getAll())]);
        return ids.map((id, index) => [id, blobs[index]]);
    }

    saveAsset(id, blob)
    {
        const transaction = this.#db.transaction('assets', 'readwrite');
        transaction.objectStore('assets').put(blob, id);
        return done(transaction);
    }

    deleteAssets(ids)
    {
        const transaction = this.#db.transaction('assets', 'readwrite');
        ids.forEach(id => transaction.objectStore('assets').delete(id));
        return done(transaction);
    }
}
