# Schreibstudio · Deutsch B1

A German-language writing practice app for the adult Goethe-Zertifikat B1 exam. It contains five numbered simulations assembled from rehearsal prompts and four additional practice sets. Each set has an informal email, a discussion post and a formal email. Free practice offers model texts immediately. The 60-minute simulation reveals them after submission or time expiry. Self-assessment uses the four categories from the [official Goethe model test](https://bfu.goethe.de/b1_mod/schreiben.php). Model texts and checklists support self-review.

Drafts are stored in the current browser and kept separate by practice set and mode. Learners can download their texts and the corresponding prompts as a plain text file. The app runs without accounts or a backend.

## Develop

Requires Node.js 22 or newer.

```sh
npm ci
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

Serve `dist/` using a local static HTTP server to open the app manually. Edit practice prompts and model texts in `content/tests/goethe-b1-writing/sets/sets.json`.

## Publish

Commit source changes and push them to `main`. Authenticate to the repository with GitHub CLI and run `npm run publish:pages`. This builds the site and updates the `gh-pages` branch. Configure GitHub Pages to serve the root of `gh-pages`.

Live site: <https://alebo.github.io/b1-writing-practice/>
