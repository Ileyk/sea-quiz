# FNB-UPC Marine Engineering Physics Quiz

First-year Marine Engineering students can practice physics in randomized
20-question rounds. Each new round shuffles the four answers for every
question. Switching languages preserves their order. Each question includes
a hint and an explanation, and
the **Numerical values** panel lists the constants needed for the round.

## Quiz layout and scoring

The radial gradient starts 80 pixels directly above the header’s top-right
corner and fades from warm amber to dark blue in both light and dark modes.
The question counter and progress bar show your progress through the round.
You still get feedback after each answer. Your score appears at the end of
the round, alongside a breakdown by topic and a review of missed questions.

## Scoring

Each round starts with the scoring rules. A correct answer earns 1 point,
an incorrect answer costs 0.5 points, and **Skip** leaves the question
unanswered for 0 points. Skipping the last question ends the round.
The results show the total score (which can be negative), answer counts,
and correct answers with explanations for incorrect and skipped questions.

## Keyboard shortcuts

Press **A** for the first answer, **B** for the second, **C** for the third
and **D** for the fourth, counting from the top. After answering, press
**Enter** to advance to the next question
or view the results after the last question.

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

## Languages

Use EN, CA or SP in the footer on the start page, during a round or on the results screen.
All 307 questions are available in English, Catalan and Spanish (Spain).
The selection lasts until the page reloads. Newly authored questions without
a translation stay in English, with a notice in the selected language.

The inline `quiz-translations` block maps `ca` and `es-ES` to question IDs.
Provide `title`, `prompt`, `hint` and `explanation`. Supply `choices` in the
original order for text answers. Numeric choices can be shared. Keep answer
keys, figures and constants in the English bank. For illustrated questions,
add localized `alt` and, where needed, `caption`. Use `names` for extra
constant names in their original order. Check translations when editing
the source question.

Run `node --test tests/translations.test.mjs` to check coverage and compare
numbers and formulas with the English bank. The browser test
`translations.browser.js` plays the full bank in all three languages.

Run each script in `tests/*.browser.js` in the browser console on a freshly
opened quiz. The scripts play test rounds and replace the current progress.
