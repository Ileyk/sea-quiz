export class InputError extends Error {}

const closing = { "$": "$", "$$": "$$", "\\(": "\\)", "\\[": "\\]" };

function escapeText(text) {
    return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

// Preview and save use the same conversion. Only escaped prose and KaTeX MathML
// enter the HTML field; the original source stays available alongside it.
export function typeset(source, katex, { symbol = false, givens = false } = {}) {
    const tex = source.trim();
    if (!tex) return "";

    function formula(expression, displayMode) {
        if (!expression.trim()) throw new InputError("Enter a formula between the math delimiters.");
        try {
            return katex.renderToString(expression, {
                output: "mathml", displayMode, throwOnError: true, strict: "error",
                maxSize: 20, maxExpand: 500,
                trust: ({ command }) => { throw new InputError(`${command} is not supported in the offline quiz.`); },
            });
        } catch (error) {
            if (error instanceof katex.ParseError) throw new InputError(error.message.replace(/^KaTeX parse error: /, ""));
            throw error;
        }
    }

    const markers = /\\\$|\$\$?|\\[()[\]]/g;
    let match = markers.exec(tex);
    if (!match) {
        if (symbol || /^\\[a-zA-Z]/.test(tex) || /^\S*[_^]\S+$/.test(tex)) {
            return { tex, html: formula(tex, false) };
        }
        if (/\\[a-zA-Z]/.test(tex)) throw new InputError("Wrap math within a sentence in $…$.");
        return tex;
    }

    let html = "";
    let start = 0;
    while (match) {
        html += escapeText(tex.slice(start, match.index));
        const open = match[0];
        if (open === "\\$") {
            html += "$";
        } else {
            const close = closing[open];
            if (!close) throw new InputError(`Unexpected ${open}. Check your math delimiters.`);
            const from = markers.lastIndex;
            let end = from;
            while (end < tex.length && !tex.startsWith(close, end)) {
                end += tex[end] === "\\" ? 2 : 1;
            }
            if (end >= tex.length) throw new InputError(`Close the formula with ${close}.`);
            const expression = tex.slice(from, end);
            // Built-in prompts use literal quantities such as $D₂/D₁ = ½$ and $η = 40%$.
            const given = givens && open === "$" && /^([^\\{}^_=]+) = ([+−\-\d½¼⅓][^\\{}^_=]*)$/.exec(expression);
            html += given
                ? `<span class="given"><var>${escapeText(given[1])}</var> = ${escapeText(given[2])}</span>`
                : formula(expression, open === "$$" || open === "\\[");
            markers.lastIndex = end + close.length;
        }
        start = markers.lastIndex;
        match = markers.exec(tex);
    }
    return { tex, html: html + escapeText(tex.slice(start)) };
}
