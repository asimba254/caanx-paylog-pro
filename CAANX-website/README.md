# CAANX — Parent Company Website

A responsive, one-page parent company website built with semantic HTML5, CSS3 and vanilla JavaScript.

## Run locally

1. Extract the project folder.
2. Open `index.html` in a browser, or open the folder in VS Code and use the Live Server extension.
3. Keep the `assets` folder beside `index.html` so the logo paths resolve.

## Logo assets

- `assets/logo.png` — full CAANX logo used in the hero.
- `assets/logo-mark.png` — compact monogram used in the navigation.

These are the approved CAANX brand assets and should remain unchanged across the parent-company website and division materials. The identity uses the metallic silver CX monogram, royal-purple sweep, black background and the motto **DREAM • BUILD • GROW**. Keep the filenames and paths unchanged when deploying.

## Contact form note

The home-page contact form is connected to **Web3Forms** (`#contact-form` → `https://api.web3forms.com/submit`). Browser-side validation runs first, then the enquiry is posted with `fetch` and a confirmation/error message is shown in `#form-feedback`. The form's `access_key` is a public Web3Forms key embedded in `index.html`; restrict it to your domain in the Web3Forms dashboard and enable spam protection before launch. Without JavaScript the form still submits natively to Web3Forms.

## CAANX PayLog Pro (`paylog/`)

PayLog Pro is the Phase 1 app under CAANX Tech. All data is stored locally in the browser (`localStorage`), with JSON backup/restore and CSV export. See `paylog/js/app.js` for the application controller and `paylog/js/storage.js` for the data schema.

## Deployment

The site is static and can be deployed to Netlify (recommended — `404.html` uses root-relative paths) or any static hosting provider. Upload the contents of this folder, including `assets` and `paylog`. When `style.css` changes, bump the `?v=` query string on the HTML pages so browsers pick up the new stylesheet.

## Logo usage

- `assets/logo.png` is the full CAANX logo used in the hero.
- `assets/logo-mark.png` is the compact mark used in the navigation bar.
- Both assets are the owner-approved CX monogram artwork. They are opaque images that blend into the charcoal site background via `mix-blend-mode: screen`; keep the dark background behind them.
