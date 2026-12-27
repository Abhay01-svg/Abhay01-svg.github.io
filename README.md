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

## Projects documented

- **MIZU** — documented from the [project repository](https://github.com/Abhay01-svg/mizu-schedular-and-ai-comapnion); the card describes features listed in its README.
- **ARKA** — custom language-model development project. Model architecture, training, multilingual, and evaluation information is left pending verification.
- **AVYRA** — character-based desktop messaging application, marked as under development; no unfinished features are presented as operational.
