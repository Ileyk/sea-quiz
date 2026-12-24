// Run in the browser console with a fresh quiz. Exercise every question in each locale.
(async () => {
  const check = (ok, message) => {
    if (!ok) throw new Error(`${language}, question ${questions[current]?.id}: ${message}`);
  };
  function matches(node, content) {
    if (typeof content === "string") return node.textContent === content.replaceAll("$", "");
    // Compare the visible symbols independently of native HTML vs MathML layout.
    const source = document.createElement("div");
    source.innerHTML = content.html;
    function symbols(element) {
      element.querySelectorAll("annotation").forEach(annotation => annotation.remove());
      return element.textContent.replaceAll("∘", "°").replace(/\s/g, "");
    }
    return symbols(node.cloneNode(true)) === symbols(source);
  }
  const reference = document.createElement("var");
  document.body.append(reference);
  const blue = getComputedStyle(reference).color;
  reference.remove();
  function checkMath(container) {
    for (const token of container.querySelectorAll("math :is(mi, mn, mo, mtext)")) {
      const expected = token.closest("msub") ||
        (token.localName === "mi" && /^[A-Za-zΔθωλραξϕ]$/.test(token.textContent) &&
          (!token.hasAttribute("mathvariant") || token.textContent === "Δ"));
      check((getComputedStyle(token).color === blue) === Boolean(expected),
        "Unexpected color for " + token.outerHTML);
    }
  }
  let checked = 0;
  let diagrams = 0;
  for (const code of ["ca", "es-ES", "en"]) {
    for (let start = 0; start < questionPool.length; start += roundSize) {
      restart();
      questions = questionPool.slice(start, start + roundSize);
      setLanguage(code);
      byId("start").click();
      const missed = [];
      for (const item of questions) {
        const copy = code === "en" ? item : translations[code][item.id];
        check(copy && byId("language-note").hidden, "Missing translation");
        check(byId("question").textContent === copy.title, "Title");
        check(matches(byId("prompt"), copy.prompt), "Prompt");
        const choices = copy.choices ?? item.choices;
        check(options.children.length === 4, "Missing options");
        for (const [i, option] of [...options.children].entries()) {
          check(option.getAttribute("aria-keyshortcuts") === "ABCD"[i], "Wrong shortcut");
          const label = option.querySelector(".label");
          check(option.textContent.trim() === label.textContent.trim(), "Unexpected answer prefix");
          check(matches(label, choices[i]), "Choice " + i);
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
        if (miss) check(matches(byId("verdict").querySelector("span"), choices[item.correct]), "Wrong verdict");
        check(matches(byId("explanation"), copy.explanation), "Explanation");
        check(results.filter(r => r.correct).length === current + 1 - missed.length, "Score");
        checkMath(quiz);
        checked++;
        next.click();
      }
      checkMath(byId("missed"));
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
