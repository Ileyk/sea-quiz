// Run in the browser console with a fresh quiz. Exercise every question in each locale.
(async () => {
  const check = (ok, message) => {
    if (!ok) throw new Error(`${language}, question ${questions[current]?.id}: ${message}`);
  };
  const matches = (node, content) => typeof content === "string"
    ? node.textContent === content.replaceAll("$", "")
    : node.innerHTML === content.html;
  let checked = 0;
  let diagrams = 0;
  for (const code of ["ca", "es-ES", "en"]) {
    for (let start = 0; start < questionPool.length; start += roundSize) {
      restart();
      questions = questionPool.slice(start, start + roundSize);
      setLanguage(code);
      const missed = [];
      for (const item of questions) {
        const copy = code === "en" ? item : translations[code][item.id];
        check(copy && byId("language-note").hidden, "Missing translation");
        check(byId("question").textContent === copy.title, "Title");
        check(matches(byId("prompt"), copy.prompt), "Prompt");
        const choices = copy.choices ?? item.choices;
        check(options.children.length === 4, "Missing options");
        for (const [i, option] of [...options.children].entries()) {
          check(matches(option.querySelector(".label"), choices[i]), "Choice " + i);
        }
        hint.click();
        check(!byId("clue").hidden && matches(byId("clue"), copy.hint), "Hint");
        if (item.figure) {
          const image = byId("figure").querySelector("img");
          await image.decode();
          check(image.alt === (copy.alt ?? item.figure.alt) && image.naturalWidth, "Figure");
          check(matches(byId("figure").querySelector("figcaption"),
            code === "en" ? item.figure.caption ?? item.figure.alt : copy.caption ?? copy.alt), "Caption");
          diagrams++;
        }
        const miss = item.id % 2 === 0;
        if (miss) missed.push([copy, choices[item.correct]]);
        options.children[miss ? (item.correct + 1) % 4 : item.correct].click();
        check(options.children[item.correct].classList.contains("correct"), "Wrong answer key");
        check(matches(byId("explanation"), copy.explanation), "Explanation");
        check(results.filter(r => r.correct).length === current + 1 - missed.length, "Score");
        checked++;
        next.click();
      }
      const entries = [...byId("missed").children];
      check(entries.length === missed.length, "Review count");
      for (const [i, entry] of entries.entries()) {
        const [copy, answer] = missed[i];
        check(matches(entry.querySelector(".answer"), answer), "Review answer");
        check(matches(entry.querySelector(".explanation"), copy.explanation), "Review explanation");
      }
    }
  }
  restart();
  return `Checked ${checked} questions and ${diagrams} figures`;
})();
