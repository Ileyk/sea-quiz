# FNB-UPC Marine Engineering Physics Quiz

First-year Marine Engineering students can practice physics in randomized
20-question rounds. Each question includes a hint and an explanation, and
the **Numerical values** panel lists the constants needed for the round.

## Quiz layout and scoring

The radial gradient starts 80 pixels directly above the header’s top-right
corner and fades from warm amber to dark blue in both light and dark modes.
The question counter and progress bar show your progress through the round.
You still get feedback after each answer. Your score appears at the end of
the round, alongside a breakdown by topic and a review of missed questions.

## Run locally

Download `index.html` or clone this repository, then open `index.html` in a
modern browser. The quiz works offline, including figures and equations.
No installation, build step, or local server is required.

## GitHub Pages

In **Settings → Pages → Build and deployment**, select **GitHub Actions**
as the source. Allow deployments from `main` to the `github-pages` environment.

On each push to `main`, the [Pages workflow](.github/workflows/pages.yml)
packages only `index.html` with `contents: read`. The deployment job uses
`pages: write` and `id-token: write`. No custom secrets are needed.
