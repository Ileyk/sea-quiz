// Run on a fresh index.html in the browser console.
(() => {
  function check(ok, message) {
    if (!ok) throw new Error(message);
  }
  const random = Math.random;
  try {
    // Zero rotates each list left by one. Near one leaves it unchanged.
    Math.random = () => 0;
    restart();
    byId("start").click();
    const previous = questions.map(q => q.id);
    for (const q of questions) {
      const source = questionPool.find(item => item.id === q.id);
      for (const code of ["en", "ca", "es-ES"]) {
        setLanguage(code);
        const original = translations[code]?.[q.id]?.choices ?? source.choices;
        const shown = localized(q);
        check(shown.choices.every((value, i) => value === original[(i + 1) % 4]), "Wrong order");
        check(shown.choices[shown.correct] === original[source.correct], "Wrong key");
      }
      options.children[(source.correct + 3) % 4].click();
      check(results[current].correct, "Wrong score");
      next.click();
    }
    Math.random = () => 0.999999;
    byId("again").click();
    for (const q of questions) {
      check(!previous.includes(q.id), "Repeated question");
      const source = questionPool.find(item => item.id === q.id);
      check(q.choices.every((value, i) => value === source.choices[i]), "Stale order");
      check(q.correct === source.correct, "Stale key");
    }
    return "Shuffle checks passed";
  } finally {
    Math.random = random;
  }
})();
