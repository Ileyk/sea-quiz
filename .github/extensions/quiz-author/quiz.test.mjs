import assert from "node:assert/strict";
import { copyFile, mkdtemp, readFile, rm, rmdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { InputError } from "./math.mjs";
import { editableQuestion, QuestionConflict, readQuiz, saveQuestion, summary } from "./quiz.mjs";

async function copyQuiz(t) {
    const dir = await mkdtemp(join(tmpdir(), "quiz-author-"));
    const file = pathToFileURL(join(dir, "index.html"));
    t.after(async () => {
        await rm(file, { force: true });
        await rmdir(dir);
    });
    await copyFile(new URL("../../../index.html", import.meta.url), file);
    return file;
}

const draft = {
    topic: "water", title: "Pressure units", prompt: "Choose the unit of pressure.",
    choices: ["Pa", "N", "m", "s"], correct: 0,
};
const figure = {
    src: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+kvZkAAAAASUVORK5CYII=",
    alt: "Surface under pressure",
};

test("saving preserves the quiz and embeds math, figures and constants for just the intended question", async t => {
    const file = await copyQuiz(t);
    const before = await readQuiz(file);
    const prompt = String.raw`Given \(F\), find $p$ using \[p=\frac{F}{A}\] <test> & </script>`;
    const firstSave = await saveQuestion(file, {
        ...draft, title: "Pressure on a surface", prompt, figure, use: ["g"],
        extraConstants: [{ name: "surface area", symbol: "A", value: "$2\\,\\mathrm{m^2}$" }],
    });
    const secondSave = await saveQuestion(file, draft);
    const after = await readQuiz(file);
    assert.equal(after.html.slice(0, after.start), before.html.slice(0, before.start));
    assert.equal(after.html.slice(after.end), before.html.slice(before.end));
    const first = after.questions.find(q => q.id === firstSave.id);
    const second = after.questions.find(q => q.id === secondSave.id);
    assert.deepEqual(after.questions.filter(q => q !== first && q !== second), before.questions);
    assert.deepEqual(summary(first), {
        id: first.id, topic: draft.topic, title: "Pressure on a surface", prompt, hasFigure: true,
    });
    assert.equal(first.prompt.tex, prompt);
    assert.match(first.prompt.html, /display="block".*<mfrac>/);
    assert.match(first.prompt.html, /&lt;test&gt; &amp; &lt;\/script&gt;/);
    assert.deepEqual(first.figure, figure);
    assert.deepEqual(first.use, ["g"]);
    assert.match(first.extraConstants[0].value.html, /<msup>/);
    assert.deepEqual(second, { ...draft, id: secondSave.id, authored: true, hint: "", explanation: "" });

    const edit = editableQuestion(first);
    assert.equal(edit.extraConstants[0].value, "$2\\,\\mathrm{m^2}$");
    await saveQuestion(file, { ...edit, title: "Force per unit area" }, first.id);
    const saved = (await readQuiz(file)).questions.find(q => q.id === first.id);
    assert.deepEqual(saved, { ...first, title: "Force per unit area" });
});

test("editing a built-in question moves it by ID and protects newer edits", async t => {
    const file = await copyQuiz(t);
    const before = await readQuiz(file);
    const original = before.questions.find(q => !q.authored && q.use);
    const edit = editableQuestion(original);
    const changes = {
        title: "Renamed question", topic: Object.keys(before.catalog.topics).find(key => key !== original.topic),
        correct: (edit.correct + 1) % 4,
    };
    const result = await saveQuestion(file, { ...edit, ...changes }, original.id);
    const after = await readQuiz(file);
    const updated = after.questions.find(q => q.id === original.id);
    assert.deepEqual(updated, { ...original, ...changes });
    assert.deepEqual(after.questions.filter(q => q.id !== original.id), before.questions.filter(q => q !== original));
    assert.equal(editableQuestion(updated).revision, result.revision);
    await assert.rejects(saveQuestion(file, edit, original.id), QuestionConflict);
    await assert.rejects(saveQuestion(file, { ...edit, revision: result.revision, title: "" }, original.id), InputError);
    assert.equal(await readFile(file, "utf8"), after.html);

    const prompt = "The ratio is $D₂/D₁ = ½$. What is $v$?";
    await saveQuestion(file, { ...editableQuestion(updated), prompt }, original.id);
    const saved = (await readQuiz(file)).questions.find(q => q.id === original.id);
    assert.equal(saved.prompt.tex, prompt);
    assert.match(saved.prompt.html, /<var>D₂\/D₁<\/var> = ½/);
});

test("figure captions render math offline and clear when the description is removed", async t => {
    const file = await copyQuiz(t);
    const alt = "Pressure at depth $h_0$ <surface>";
    const { id } = await saveQuestion(file, { ...draft, figure: { ...figure, alt } });
    const saved = (await readQuiz(file)).questions.find(q => q.id === id);
    assert.equal(saved.figure.alt, alt);
    assert.match(saved.figure.caption.html, /<msub>.*&lt;surface&gt;/);

    await saveQuestion(file, { ...editableQuestion(saved), figure: { ...figure, alt: " " } }, id);
    const updated = (await readQuiz(file)).questions.find(q => q.id === id);
    assert.deepEqual(updated.figure, { src: figure.src, alt: "" });
});

test("renaming an illustrated question leaves its original caption and math intact", async t => {
    const file = await copyQuiz(t);
    const { questions } = await readQuiz(file);
    const title = "Updated illustration title";
    for (const original of questions.filter(q => q.figure)) {
        const edit = editableQuestion(original);
        await saveQuestion(file, { ...edit, title, figure: { src: edit.figure.src, alt: edit.figure.caption?.tex ?? edit.figure.alt } }, original.id);
        const saved = (await readQuiz(file)).questions.find(q => q.id === original.id);
        assert.deepEqual(saved, { ...original, title });
    }
});

test("incomplete or invalid submissions leave the project file intact", async t => {
    const file = await copyQuiz(t);
    const original = await readFile(file, "utf8");
    for (const change of [
        { title: "  " }, { title: "a".repeat(81) }, { title: "Two\nlines" }, { topic: "unknown" },
        { prompt: "Unclosed $p" }, { choices: ["a", "b", "c", " "] }, { correct: -1 },
        { use: ["unknown"] }, { extraConstants: [{ name: "area", symbol: "A" }] },
        { figure: { src: "https://example.com/image.png" } },
    ]) {
        await assert.rejects(saveQuestion(file, { ...draft, ...change }), InputError);
    }
    assert.equal(await readFile(file, "utf8"), original);
});
