# FNB-UPC Marine Engineering Physics Quiz

## Run and test

Open `index.html` directly in a browser (`file://`). Keep the student quiz self-contained: styles, scripts, icons, figures and rendered math must work offline.

Run the Node tests from the project root. They exercise the authoring code against temporary copies of the real quiz.

```sh
# Full suite
node --test .github/extensions/quiz-author/quiz.test.mjs

# One test by name
node --test --test-name-pattern='^editing a built-in question' .github/extensions/quiz-author/quiz.test.mjs
```

For browser tests, `.github/mcp.json` configures Playwright MCP with isolated, headless Chrome. It blocks `file://` navigation by default. From a temporary directory containing only a copy of `index.html`, run `python3 -m http.server 8000 --bind 127.0.0.1`, visit `http://127.0.0.1:8000/` and stop the server after testing.

## Quiz and editor architecture

- `index.html` is both the student app and the source of truth for the question bank. The `quiz-catalog` JSON block defines topic names and shared constants. `quiz-questions` contains one array per topic key. Keep exactly one of each block and preserve the opening tags verbatim: `quiz.mjs` locates them by exact string match.
- The `quiz-author` Copilot canvas lives in `.github/extensions/quiz-author/`. `extension.mjs` starts a loopback server per open canvas and closes it with the panel. `server.mjs` serves the editor and routes its requests to `quiz.mjs`. Only the editor uses this server.
- Topic keys such as `water` identify bank arrays and SVG icons in both HTML files. The canvas `topic` input takes the display name (`Fluid mechanics`); editor drafts use the key.
- The editor groups questions by topic and sorts by title. The quiz shuffles the entire eligible pool for each 20-question round, regardless of topic. Restart excludes the previous round by object identity, so retain the original `questionPool` entries when sampling.
- Make all mathematical variables which appear in the LateX-formatted questions (e.g. mass $m$, velocity $v$...) systematically appear in #8ABAF9 color once in the quiz.

## Question authoring

- Use the editor or `readQuiz`, `editableQuestion` and `saveQuestion` in `quiz.mjs`. Pass the quiz file URL, keep the draft's `revision` and supply the existing `id` when editing, even across topics. A save rewrites only `quiz-questions`, escapes `<` as `\u003c` and checks for concurrent changes before atomic replacement.
- Write for first-year Marine Engineering students. Use shipboard examples where relevant, a hint that points to the principle and an explanation that works through the answer.
- IDs are positive integers unique across topics. Use a single-line title of at most 80 characters, four distinct choices and a zero-based `correct` index.
- Label numerical givens with a symbol and applicable units. Built-in plain-text prompts use `$m = 1,200 kg$` with spaces around `=`. Preserve `authored`: the editor treats this notation specially only for built-in prompts.
- For LaTeX, edit source, not generated HTML. Preview and save share `typeset` in `math.mjs`. It returns plain strings or `{tex, html}` with escaped prose and MathML from vendored KaTeX. The student page renders the stored result.
- Reference shared constants by exact catalog symbol in `use` instead of repeating values in prompts. The quiz supplies their names and symbols and lists the round's constants in **Numerical values**. Reserve `extraConstants` for the current question only.
- Embed figures as PNG, JPEG or WebP data URLs (up to 4 MiB decoded). `figure.alt` is the editable description; the editor derives `figure.caption` when it contains math.
