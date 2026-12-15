# image-panel studio

A browser-based editor for [image-panel](https://github.com/Adasha/image-panel) slideshows. The aim is to add images, set up transitions, motion, focal points and timing, preview the result live, and export something you can drop into your own site.

It's hosted at <https://adasha.com/image-panel-studio/>.

**Status:** early development. So far you can add, reorder and remove images, and change the settings of the panel and of each slide, with undo, a live preview and autosave in the browser. Slides have a focal point picker, and can take their details from the image file. Projects can be saved to a file and opened again, and a slideshow's JSON can be opened too. The preview comes in several shapes, and can be seen as visitors will see it. Slideshows export as a zip with a working page, as JSON with a snippet of HTML, or as HTML on its own.

It will run entirely in the browser, with no accounts or backend.

## Development

You need Node 24 or later.

```sh
npm install
npx playwright install chromium firefox
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Build the app to `dist/` |
| `npm run preview` | Serve the built app |
| `npm run lint` | Run ESLint |
| `npm run check` | Check the Svelte components |
| `npm test` | Run the unit tests (Vitest) and browser tests (Playwright) |

### image-panel

The studio uses only what image-panel exports: the element, `image-panel/schema.json` and `image-panel/authoring`. Its version is pinned exactly, because image-panel is pre-1.0 and a minor version may break things.

To try unreleased changes, check out image-panel next to this repo, then run `npm install --no-save ../image-panel`. Run `npm start` in image-panel to rebuild it as you work, and `npm install` here to go back to the pinned version.

## Deployment

The studio is a static site on Hostinger shared hosting, in the `public_html/image-panel-studio` folder of adasha.com.

1. Run `npm ci && npm run build`.
2. Replace the contents of that folder with the contents of `dist/`, including the hidden `.htaccess`. Don't deploy to adasha.com itself, which would replace the whole site.

[public/.htaccess](public/.htaccess) sets the caching, and sends www.adasha.com to adasha.com. Browsers keep saved projects per domain, so moving the studio to another one would leave people's projects behind.

## Licence

[MPL-2.0](LICENSE)
