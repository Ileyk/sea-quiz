// Run in the browser console on a freshly opened index.html.
(async () => {
  function check(condition, message) {
    if (!condition) throw new Error(message);
  }

  function play(misses) {
    check(!byId("quiz").querySelector(".score, #score"), "Unexpected live score");
    const expected = [];
    questions.forEach((item, i) => {
      const miss = misses.includes(i + 1);
      options.children[miss ? (item.correct + 1) % 4 : item.correct].click();
      if (miss) {
        expected.push({
          title: `Question ${i + 1}: ${item.title}`,
          prompt: byId("prompt").innerHTML,
          answer: options.querySelector(".correct .label").innerHTML,
          explanation: byId("explanation").innerHTML,
        });
      }
      next.click();
    });
    return expected;
  }

  const illustrated = questionPool.find(q => q.figure && q.choices[q.correct].html);
  questions = questionPool.filter(q => !q.figure).slice(0, 19);
  questions.splice(2, 0, illustrated);
  byId("start").click();

  const expected = play([3, 8]);
  const entries = byId("missed").children;
  check(!byId("review").hidden && entries.length === 2, "Expected two missed questions");
  const scores = () => [byId("final-score").textContent, byId("breakdown").textContent];
  const before = scores();
  check(before[0] === "Score: 17 / 20", "Unexpected score");
  for (const [i, entry] of Array.from(entries).entries()) {
    const heading = entry.querySelector("summary");
    check(!entry.open && heading.textContent === expected[i].title, "Wrong question or order");
    heading.click();
    check(entry.open && !entry.querySelector("button, input"), "Expected read-only details");
    for (const field of ["prompt", "answer", "explanation"]) {
      check(entry.querySelector("." + field).innerHTML === expected[i][field], `Wrong ${field}`);
    }
  }
  const image = entries[0].querySelector("img");
  await image.decode();
  check(image.getClientRects().length && entries[0].querySelector(".answer math"), "Missing figure or math");
  check(scores().every((value, i) => value === before[i]), "Review changed the scores");

  byId("again").click();
  byId("start").click();
  play([]);
  check(byId("final-score").textContent === "Score: 20 / 20", "Round did not reset");
  check(byId("review").hidden && !entries.length, "Perfect round retained a review");
  return "Review checks passed";
})();
