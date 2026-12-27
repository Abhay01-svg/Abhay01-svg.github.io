# Abhay Kumar Rudrapaul — Portfolio

A lightweight personal portfolio built with HTML, CSS, and vanilla JavaScript. No build step, backend, paid API, or runtime dependency is required.

## GitHub Pages deployment

This repository is named `Abhay01-svg.github.io`, so it is configured as a GitHub user site.

1. Open **Settings → Pages** in this repository.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Select branch **main** and folder **/(root)**, then save.
4. GitHub Pages publishes the site at [https://abhay01-svg.github.io](https://abhay01-svg.github.io).

The root `index.html` is the entry point; `404.html` provides a custom not-found page. All local styles, scripts, icons, and images use relative paths. No secrets or API keys are needed.

## Updating the site

- Add or update project cards in [`js/projects.js`](js/projects.js).
- Edit content in [`index.html`](index.html) and presentation in [`css/style.css`](css/style.css).
- Store portfolio assets in [`assets/`](assets/). The MIZU card uses an actual project screenshot; ARKA and AVYRA preview areas explicitly say when media is unavailable.
- Add verified model details to ARKA when they are available. Update the LinkedIn and email placeholders in `index.html` when the real contact details are ready.
- Maintain the Hugging Face fallback inventory in [`data/hf-models.json`](data/hf-models.json) and [`data/hf-datasets.json`](data/hf-datasets.json). These files contain repository IDs supplied for the portfolio; unverified metadata is intentionally omitted.

## Hugging Face catalog behavior

The static site loads the local model and dataset JSON first, then may request public Hugging Face metadata from the browser. The catalog remains usable if those requests fail:

- Successful live metadata is stored in browser `localStorage`; no token or backend is used.
- Fresh data is reused for 12 hours. Automatic API attempts are limited to once per 24 hours, including after a network or DNS failure.
- A manual refresh has a 15-minute cooldown. Network/DNS errors are not retried; a single delayed retry is allowed only for HTTP 429 or server-error responses.
- Empty or failed API results never replace the local inventory. Download counts, task, tags, architecture, dataset purpose, and row counts appear only when returned by public metadata.
- If live synchronization has never succeeded, the page says so rather than presenting the local data as live.

Serve the repository over HTTP while developing (for example, `python3 -m http.server 8000`) because browsers do not fetch local JSON files from `file://` pages.

## Projects documented

- **MIZU** — documented from the [project repository](https://github.com/Abhay01-svg/mizu-schedular-and-ai-comapnion); the card describes features listed in its README.
- **ARKA** — custom language-model development project. Model architecture, training, multilingual, and evaluation information is left pending verification.
- **AVYRA** — character-based desktop messaging application, marked as under development; no unfinished features are presented as operational.
