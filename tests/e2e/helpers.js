/** Show the Slide, Panel or Export tab. */
export const openTab = (page, name) => page.getByRole('tab', {name, exact: true}).click();

/** The document as last saved in the browser. */
export const savedDocument = page => page.evaluate(() => new Promise(resolve => {
    indexedDB.open('image-panel-studio').onsuccess = ({target: {result: db}}) => {
        db.transaction('projects').objectStore('projects').get('current').onsuccess = event => {
            db.close();
            resolve(event.target.result);
        };
    };
}));
