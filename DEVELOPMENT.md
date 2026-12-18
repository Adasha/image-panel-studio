# Development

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

## image-panel

The studio uses only what image-panel exports: the element, `image-panel/schema.json` and `image-panel/authoring`. Its version is pinned exactly, because image-panel is pre-1.0 and a minor version may break things.

To try unreleased changes, check out image-panel next to this repo, then run `npm install --no-save ../image-panel`. Run `npm start` in image-panel to rebuild it as you work, and `npm install` here to go back to the pinned version.

## Deployment

Run `npm ci && npm run build`, then upload the contents of `dist/` to any static web host. It can go at the root of a domain or in a folder.

A few pointers for hosting your own copy:

- **Remove what's specific to adasha.com.** Before building, delete or adapt [public/.htaccess](public/.htaccess), which redirects `www` addresses to adasha.com. Also change the canonical link in [index.html](index.html) and the logo in [src/lib/SiteHeader.svelte](src/lib/SiteHeader.svelte).
- **Don't let `index.html` be cached for long**, or visitors may get a page that asks for an old build's files. The built JS and CSS can be cached indefinitely, as their names change with their contents.
- **Stick to one address.** Browsers keep saved projects per domain, so redirect any others, such as `www`, to it. Moving to another domain leaves people's projects behind.
