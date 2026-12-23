// Run on a fresh index.html in the browser console.
(() => {
  function check(ok, message) {
    if (!ok) throw new Error(message);
  }

  check(!intro.hidden && quiz.hidden && byId("summary").hidden, "Expected scoring page");
  check(byId("reward").textContent === "+1 point" && byId("penalty").textContent === "-0.5 point"
    && byId("neutral").textContent === "0 points", "Wrong rules");
  document.dispatchEvent(new KeyboardEvent("keydown", {key: "A"}));
  check(!results.length, "Shortcut answered before start");
  setLanguage("ca");
  check(!intro.hidden && byId("penalty").textContent === "-0,5 punt", "Localized rules");
  byId("start").click();
  check(!quiz.hidden && !skip.hidden && skip.textContent === "Salta", "Missing skip");
  skip.click();
  check(current === 1 && results[0].choice === null, "Skip did not advance");
  setLanguage("en");
  for (let i = 1; i <= 17; i++) {
    const key = questions[i].correct;
    options.children[i <= 12 ? key : (key + 1) % 4].click();
    check(skip.hidden && !next.hidden, "Answered question still skippable");
    next.click();
  }
  skip.click();
  skip.click();
  check(!byId("summary").hidden && byId("final-score").textContent === "Score: 9.5 / 20", "Final skip or score");
  check(byId("counts").textContent === "12 correct · 5 incorrect · 3 skipped", "Wrong counts");
  check(byId("missed").children.length === 8 && byId("missed").lastElementChild
    .querySelector("summary").textContent.endsWith("Skipped"), "Missing skipped review");
  setLanguage("es-ES");
  check(byId("final-score").textContent === "Puntuación: 9,5 / 20", "Localized score");

  for (const allSkipped of [true, false]) {
    byId("again").click();
    check(!intro.hidden && !results.length, "Round did not reset");
    byId("start").click();
    for (const item of questions) {
      if (allSkipped) skip.click();
      else {
        options.children[(item.correct + 1) % 4].click();
        next.click();
      }
    }
    check(byId("final-score").textContent === (allSkipped ? "Puntuación: 0 / 20" : "Puntuación: -10 / 20"), "Score boundary");
  }
  return "Scoring checks passed";
})();
