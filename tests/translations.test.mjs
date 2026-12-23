import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const block = id => JSON.parse(html.split(`id="${id}">`)[1].split("</script>")[0]);
const questions = Object.values(block("quiz-questions")).flat();
const translations = block("quiz-translations");
const source = value => typeof value === "string" ? value : value.tex;

for (const locale of ["ca", "es-ES"]) {
  test(`${locale} covers every question, including choices, math and diagrams`, () => {
    const dictionary = translations[locale];
    assert.equal(Object.keys(dictionary).length, questions.length);
    for (const q of questions) {
      const copy = dictionary[q.id];
      const id = `${locale} #${q.id}`;
      assert.ok(copy, id);
      assert.ok(!("correct" in copy), id);
      function verify(key, original, translated) {
        const label = id + " " + key;
        assert.ok(translated && source(translated).trim(), label);
        const text = source(translated);
        assert.doesNotMatch(text, /\{M\d+\}|<end_of_turn>|\bundefined\b/, label);
        for (const pattern of [/\$[^$]+\$/g, /\d+(?:[.,]\d+)*/g]) {
          assert.deepEqual(text.match(pattern), source(original).match(pattern), label);
        }
        if (original.html) assert.ok(translated.html?.includes("<math"), label);
      }
      for (const key of ["title", "prompt", "hint", "explanation"]) {
        verify(key, q[key], copy[key]);
        assert.notEqual(source(copy[key]), source(q[key]), id + " " + key);
      }
      const choices = copy.choices ?? q.choices;
      assert.equal(choices.length, 4, id);
      assert.equal(new Set(choices.map(source)).size, 4, id);
      q.choices.forEach((choice, i) => {
        verify("choice " + i, choice, choices[i]);
        const prose = source(choice).replace(/\$[^$]+\$/g, "");
        if (/[A-Za-z]{3,}/.test(prose.replace(/\b(?:kPa|MPa|GPa|rad|min|bar|mol|kWh)\b/g, ""))) assert.ok(copy.choices, id + " untranslated choices");
      });
      if (q.figure) {
        verify("alt", q.figure.alt, copy.alt);
        if (q.figure.caption) verify("caption", q.figure.caption, copy.caption);
      }
    }
  });
}
