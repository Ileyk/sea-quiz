// Run on a fresh quiz or with any illustrated question open in the editor.
// On narrow editor screens, run in both Write and Preview.
(async () => {
  const editor = document.querySelector("#inline-preview");
  const expected = {
    "Loading a barge": ["m L B h0 h", "h0 L B m"],
    "Crossing a channel": ["d v u t", "d u v"],
    "A swinging crane load": ["θ0 L t θ", "L θ0 θ"],
    "A ship’s whistle": ["L ξ f", "L x x L P x L x L"],
    "An engine cycle": ["A B C A pA pC pB VA VB VC Qnet", "A B C A pA pC pB VA VB VC"],
    "A compass near a cable": ["I Bc BH", "I BH Bc BH"],
    "A diver’s torch": ["α nair θt", "ns nair α"],
  };
  let checked = 0;
  function verify(panel, symbols) {
    const vars = [...panel.querySelectorAll("var")];
    const found = vars.map(v => v.textContent).join(" ");
    if (found !== symbols) throw new Error(panel.id + " expected " + symbols + ", found " + found);
    const reference = document.createElement("var");
    reference.textContent = "\u2060"; // A zero-width word joiner keeps the probe on the same line.
    try {
      for (const variable of vars) {
        variable.before(reference);
        if (Math.abs(variable.getBoundingClientRect().top - reference.getBoundingClientRect().top) > 0.5) {
          throw new Error(panel.id + " shifted baseline for " + variable.textContent);
        }
        const actual = getComputedStyle(variable);
        const expected = getComputedStyle(reference);
        for (const key of ["color", "fontFamily", "fontSize", "fontStyle", "fontWeight", "verticalAlign"]) {
          if (actual[key] !== expected[key]) throw new Error(panel.id + " " + variable.textContent + " " + key);
        }
        const sub = variable.querySelector("sub");
        if (variable.textContent.length > 1 && (!sub ||
            sub.getBoundingClientRect().bottom <= variable.getBoundingClientRect().bottom)) {
          throw new Error(panel.id + " subscript " + variable.textContent);
        }
      }
    } finally {
      reference.remove();
    }
    checked++;
  }
  if (editor) {
    const [prompt, caption] = expected[document.querySelector("#title").value];
    for (const [panel, symbols] of [[editor, prompt], [document.querySelector("#view-prompt"), prompt],
                                    [document.querySelector("#view-caption"), caption]]) {
      if (panel.getClientRects().length) verify(panel, symbols);
    }
  } else {
    questions = questionPool.filter(q => q.figure);
    byId("start").click();
    for (const q of questions) {
      const [prompt, caption] = expected[q.title];
      for (const lang of ["ca", "es-ES", "en"]) {
        setLanguage(lang);
        await byId("figure").querySelector("img").decode();
        verify(byId("prompt"), prompt);
        verify(byId("figure").querySelector("figcaption"), caption);
        if (byId("prompt").querySelector("math")) throw new Error("Non-native quantity in " + q.title);
      }
      options.children[0].click();
      next.click();
    }
  }
  if (!checked) throw new Error("No visible question preview");
  return "Checked " + checked + " panels";
})();
