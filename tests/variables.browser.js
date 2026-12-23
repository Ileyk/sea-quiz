// Run on a fresh quiz or in the Question editor with “A swinging crane load” open.
// On narrow editor screens, check both Write and Preview.
(() => {
  const editor = document.querySelector("#inline-preview");
  if (!editor) {
    questions = [questionPool.find(q => q.title === "A swinging crane load")];
    byId("start").click();
  }
  const panels = editor ? [editor, document.querySelector("#view-prompt")] : [byId("prompt")];
  const visible = panels.filter(panel => panel.getClientRects().length);
  if (!visible.length) throw new Error("No visible question preview");

  for (const panel of visible) {
    const ids = [...panel.querySelectorAll("mi")];
    const reference = document.createElement("var");
    const baseline = document.createElement("span");
    baseline.style.display = "inline-block";
    // Keep the zero-width baseline probe on the same line as the equation.
    const group = document.createElement("span");
    group.style.whiteSpace = "nowrap";
    for (const symbol of ["L", "t"]) {
      const id = ids.find(node => node.textContent === symbol);
      if (!id) throw new Error(panel.id + " missing " + symbol);
      const equation = id.closest(".katex");
      equation.before(group);
      group.append(reference, baseline, equation);
      try {
        const actual = getComputedStyle(id);
        const expected = getComputedStyle(reference);
        for (const key of ["color", "fontFamily", "fontSize", "fontStyle", "fontWeight"]) {
          if (actual[key] !== expected[key]) throw new Error(panel.id + " " + symbol + " " + key);
        }
        // Neither L nor t has a descender. Allow for fractional glyph metrics.
        if (Math.abs(id.getBoundingClientRect().bottom - baseline.getBoundingClientRect().top) > 1) {
          throw new Error(panel.id + " dropped baseline for " + symbol);
        }
      } finally {
        group.replaceWith(equation);
      }
    }
    const sub = panel.querySelector("msub");
    if (getComputedStyle(sub).color !== getComputedStyle(ids[0]).color ||
        sub.lastElementChild.getBoundingClientRect().bottom <= sub.firstElementChild.getBoundingClientRect().bottom) {
      throw new Error(panel.id + " subscript formatting");
    }
  }
  return "Checked variables in " + visible.map(panel => panel.id).join(", ");
})();
