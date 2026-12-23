// Run on a fresh index.html in the browser console.
(() => {
  function check(condition, message) {
    if (!condition) throw new Error(message);
  }
  function checkFooter() {
    const footer = byId("tools");
    const left = footer.getBoundingClientRect().left + parseFloat(getComputedStyle(footer).paddingLeft);
    check(Math.abs(byId("languages").getBoundingClientRect().left - left) < 1, "Languages should align left");
    check(!footer.querySelector("kbd, .keys"), "Unexpected keyboard hints");
  }
  checkFooter();
  function select(code) {
    const group = byId("languages");
    group.querySelector(`[lang="${code}"]`).click();
    checkFooter();
    const active = group.querySelectorAll('[aria-pressed="true"]');
    check(active.length === 1 && active[0].lang === code && document.documentElement.lang === code, "Wrong locale");
  }
  const first = questionPool.find(q => q.id === 1);
  const rest = questionPool.filter(q => q !== first).slice(0, roundSize - 1);
  questions = [first, ...rest];
  byId("start").click();
  hint.click();
  select("ca");
  check(!byId("clue").hidden && byId("clue").textContent === translations.ca[1].hint, "Hint changed state");
  check(byId("prompt").textContent === translations.ca[1].prompt, "Wrong prompt");
  check(options.children[2].textContent.includes("Arquimedes"), "Choice not translated");
  document.dispatchEvent(new KeyboardEvent("keydown", {key: "A"}));
  select("es-ES");
  check(options.children[0].classList.contains("wrong") && options.children[2].classList.contains("correct"), "Lost marks");
  check(byId("explanation").textContent === translations["es-ES"][1].explanation, "Missing feedback");
  check([...options.children].every(b => b.disabled) && !next.disabled, "Answer unlocked");
  next.click();
  options.children[rest[0].correct].click();
  select("en");
  check(current === 1 && results.length === 2 && results.filter(r => r.correct).length === 1, "Lost progress");
  next.click();
  for (const q of rest.slice(1)) {
    check(questions[current] === q, "Reshuffled");
    options.children[q.correct].click();
    next.click();
  }
  byId("missed").querySelector("summary").click();
  for (const code of ["ca", "es-ES", "en"]) {
    select(code);
    const expected = translations[code]?.[1] ?? first;
    const entry = byId("missed").firstElementChild;
    check(entry.open && !entry.nextElementSibling, "Changed review state");
    check(entry.querySelector(".prompt").textContent === expected.prompt, "Review prompt");
    check(entry.querySelector(".answer").textContent === expected.choices[first.correct], "Review answer");
    check(entry.querySelector(".explanation").textContent === expected.explanation, "Review explanation");
    check(byId("counts").textContent.includes("19"), "Score changed");
  }
  select("ca");
  byId("again").click();
  check(!results.length && current === 0 && language === "ca" && !questions.some(q => q.id === first.id), "Restart failed");
  return "Language checks passed";
})();
