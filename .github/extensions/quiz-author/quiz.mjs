import { createHash } from "node:crypto";
import { open, readFile, rename, rm } from "node:fs/promises";
import katex from "./vendor/katex/dist/katex.min.js";
import { InputError, typeset } from "./math.mjs";

function block(html, id) {
    const tag = `<script type="application/json" id="${id}">`;
    const offset = html.indexOf(tag);
    const start = offset + tag.length;
    const end = html.indexOf("</script>", start);
    if (offset < 0 || end < 0 || html.lastIndexOf(tag) !== offset) {
        throw new Error(`Expected one ${id} block in index.html.`);
    }
    return { start, end, data: JSON.parse(html.slice(start, end)) };
}

export async function readQuiz(file) {
    const html = await readFile(file, "utf8");
    const { data: catalog } = block(html, "quiz-catalog");
    const { start, end, data: bank } = block(html, "quiz-questions");
    if (!catalog?.topics || !catalog.constants || !bank ||
        Object.keys(bank).length !== Object.keys(catalog.topics).length) {
        throw new Error("The quiz catalog or question list in index.html is invalid.");
    }
    const questions = [];
    const ids = new Set();
    for (const topic of Object.keys(catalog.topics)) {
        if (!Array.isArray(bank[topic])) throw new Error(`Missing question list for ${topic}.`);
        for (const entry of bank[topic]) {
            if (!Number.isSafeInteger(entry.id) || entry.id < 1 || ids.has(entry.id) || !entry.title?.trim()) {
                throw new Error(`Invalid question ID or title in ${catalog.topics[topic]}.`);
            }
            ids.add(entry.id);
            questions.push({ topic, ...entry });
        }
    }
    return { html, catalog, questions, start, end };
}

export class QuestionConflict extends Error {}

// A second panel can safely save a different question, but not overwrite a newer edit.
function revision(question) {
    return createHash("sha256").update(JSON.stringify(question)).digest("base64url");
}

function source(field) {
    return typeof field === "string" ? field : field.tex;
}

export function summary(question) {
    const { id, topic, title, prompt, figure } = question;
    return { id, topic, title, prompt: source(prompt), hasFigure: Boolean(figure) };
}

export function editableQuestion(question) {
    const { id, topic, title, prompt, choices, correct, hint, explanation, use, extraConstants, figure } = question;
    return {
        id, topic, title, revision: revision(question), givens: !question.authored,
        prompt: source(prompt), choices: choices.map(source), correct,
        hint: source(hint), explanation: source(explanation), use, figure,
        extraConstants: extraConstants?.map(({ name, symbol, value }) => ({
            name, symbol: source(symbol), value: source(value),
        })),
    };
}

function text(value, label, required = true) {
    if (typeof value !== "string" || (required && !value.trim())) throw new InputError(`Enter ${label}.`);
    if (value.length > 5000) throw new InputError(`Use at most 5,000 characters for ${label}.`);
    return value.trim();
}

function checkFigure({ src, alt = "" }) {
    const prefix = typeof src === "string" && /^data:image\/(png|jpeg|webp);base64,/.exec(src);
    if (!prefix) throw new InputError("Choose a PNG, JPEG or WebP image.");
    const encoded = src.slice(prefix[0].length);
    const bytes = Buffer.from(encoded, "base64");
    if (bytes.length > 4 * 1024 * 1024) throw new InputError("Choose a figure of 4 MB or less.");
    const valid = {
        png: bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a",
        jpeg: bytes.subarray(0, 3).toString("hex") === "ffd8ff",
        webp: bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP",
    };
    if (!valid[prefix[1]] || bytes.toString("base64") !== encoded) throw new InputError("Invalid figure data.");
    const figure = { src, alt: text(alt, "a figure description", false) };
    const caption = typeset(figure.alt, katex);
    if (typeof caption !== "string") figure.caption = caption;
    return figure;
}

function prepare(input, catalog, previous) {
    const { topic, prompt, choices, correct, hint = "", explanation = "", use = [], extraConstants = [], figure } = input ?? {};
    if (typeof topic !== "string" || !Object.hasOwn(catalog.topics, topic)) throw new InputError("Select a quiz topic.");
    const title = text(input.title, "a short title");
    if (title.length > 80 || /[\r\n]/.test(title)) throw new InputError("Use a single line of up to 80 characters for the title.");
    if (!Array.isArray(choices) || choices.length !== 4) throw new InputError("Enter four answers.");
    const answers = choices.map(choice => text(choice, "an answer for each option"));
    if (new Set(answers).size !== 4) throw new InputError("Enter four different answers.");
    if (!Number.isInteger(correct) || correct < 0 || correct > 3) throw new InputError("Select the correct answer.");
    if (!Array.isArray(use) || use.some(key => typeof key !== "string" || !Object.hasOwn(catalog.constants, key))) {
        throw new InputError("Choose a constant from the quiz list.");
    }
    if (!Array.isArray(extraConstants)) throw new InputError("Expected a list of additional constants.");

    function render(value, original, options) {
        if (original !== undefined && source(original) === value) return original;
        return typeset(value, katex, options);
    }
    const item = {
        title,
        prompt: render(text(prompt, "a question"), previous?.prompt, { givens: previous && !previous.authored }),
        choices: answers.map((answer, i) => render(answer, previous?.choices[i])), correct,
        hint: render(text(hint, "a hint", false), previous?.hint),
        explanation: render(text(explanation, "an explanation", false), previous?.explanation),
    };
    if (!previous || previous.authored) item.authored = true;
    const symbols = new Set(use);
    if (symbols.size) item.use = [...symbols];
    if (extraConstants.length) {
        item.extraConstants = extraConstants.map(entry => {
            const name = text(entry?.name, "a constant name");
            const symbol = text(entry?.symbol, "a constant symbol");
            if (symbols.has(symbol)) throw new InputError(`The symbol ${symbol} is already in use.`);
            symbols.add(symbol);
            return {
                name, symbol: typeset(symbol, katex, { symbol: true }),
                value: typeset(text(entry.value, "a constant value"), katex),
            };
        });
    }
    if (figure != null) {
        const original = previous?.figure;
        item.figure = original && original.src === figure.src &&
            (original.alt === figure.alt || (original.caption && original.caption.tex === figure.alt))
            ? original : checkFigure(figure);
    }
    return item;
}

export async function saveQuestion(file, input, id) {
    const { html, catalog, questions, start, end } = await readQuiz(file);
    const index = id === undefined ? questions.length : questions.findIndex(q => q.id === id);
    if (index === -1) throw new QuestionConflict("This question no longer exists. Reopen the question bank.");
    const previous = questions[index];
    if (previous && input?.revision !== revision(previous)) {
        throw new QuestionConflict("This question changed in another editor. Reopen it from the question bank before saving.");
    }
    const item = prepare(input, catalog, previous);
    const question = {
        topic: input.topic,
        id: previous?.id ?? Math.max(0, ...questions.map(q => q.id)) + 1,
        ...item,
    };
    questions[index] = question;
    const bank = Object.fromEntries(Object.keys(catalog.topics).map(topic => [topic, []]));
    for (const { topic, ...entry } of questions) bank[topic].push(entry);
    // HTML's script tokenizer recognizes </script> even inside a JSON string.
    const data = JSON.stringify(bank, null, 2).replaceAll("<", "\\u003c");
    const updated = `${html.slice(0, start)}\n${data}\n  ${html.slice(end)}`;

    // Serialize writers across panels and replace the quiz only after a complete write.
    const temporary = new URL(".quiz-author.tmp", file);
    const handle = await open(temporary, "wx");
    let replaced = false;
    try {
        await handle.writeFile(updated);
        if (await readFile(file, "utf8") !== html) {
            throw new Error("index.html changed during the save. Review it before trying again.");
        }
        await rename(temporary, file);
        replaced = true;
    } finally {
        await handle.close();
        if (!replaced) await rm(temporary, { force: true });
    }
    return { topic: catalog.topics[question.topic], id: question.id, revision: revision(question) };
}
