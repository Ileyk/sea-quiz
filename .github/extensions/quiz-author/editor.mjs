import { InputError, typeset } from "./math.mjs";

const byId = id => document.getElementById(id);
const clone = id => byId(id).content.firstElementChild.cloneNode(true);
const form = byId("editor");
const prompt = byId("prompt");
const topic = byId("topic");
const filter = byId("filter");
const search = byId("search");
const reference = byId("reference");
const custom = byId("custom");
const selected = new Set();
let catalog;
let editing;
let savedDraft;
let figure;
let writePosition = 0;
let bankPosition = 0;

const answers = [..."ABCD"].map((letter, index) => {
    const row = clone("answer-row");
    const preview = clone("preview-row");
    const input = row.querySelector('input[type="text"]');
    const radio = row.querySelector('input[type="radio"]');
    input.setAttribute("aria-label", `Answer ${letter}`);
    radio.value = index;
    radio.setAttribute("aria-label", `Mark ${letter} correct`);
    radio.parentElement.title = `Mark ${letter} correct`;
    row.querySelector(".letter").textContent = letter;
    preview.querySelector(".letter").textContent = letter;
    byId("answers").append(row);
    byId("view-answers").append(preview);
    return { input, radio, preview, letter };
});

function message(text = "", error = false) {
    const output = byId("message");
    output.textContent = text;
    output.classList.toggle("error", error);
    output.hidden = !text;
    byId("destination").hidden = Boolean(text);
}

function changeView(view) {
    document.body.dataset.view = view;
    const title = view === "bank" ? "Question bank" : editing ? "Edit question" : "New question";
    byId("page-title").textContent = title;
    document.title = `${title} · Physics Quiz`;
    for (const id of ["write", "preview"]) byId(id).setAttribute("aria-pressed", id === view);
    window.scrollTo(0, view === "bank" ? bankPosition : view === "write" ? writePosition : 0);
}

byId("write").onclick = () => changeView("write");
byId("preview").onclick = () => {
    if (document.body.dataset.view === "write") writePosition = window.scrollY;
    changeView("preview");
};

function markVariables(element) {
    // The editor emits upright units and multi-letter functions as identifiers too.
    for (const id of element.querySelectorAll("math mi")) {
        const symbol = id.textContent;
        if (symbol === "Δ" || (id.getAttribute("mathvariant") !== "normal" &&
                /^\p{L}$/u.test(symbol) && symbol !== "π")) {
            (id.closest("msub") ?? id).classList.add("variable");
        }
    }
}

function render(input, target, placeholder = "") {
    input.setCustomValidity("");
    input.removeAttribute("aria-invalid");
    target.classList.toggle("empty", !input.value.trim());
    try {
        const value = typeset(input.value, window.katex, {
            symbol: input.classList.contains("symbol"),
            givens: input === prompt && editing?.givens,
        });
        if (typeof value === "string") target.textContent = value || placeholder;
        else {
            target.innerHTML = value.html;
            markVariables(target);
        }
    } catch (error) {
        if (!(error instanceof InputError)) throw error;
        input.setCustomValidity(error.message);
        input.setAttribute("aria-invalid", "true");
        target.textContent = input.value;
    }
}

function previewConstant(name, symbol, value) {
    const row = document.createElement("div");
    const key = document.createElement("b");
    const quantity = document.createElement("span");
    if (typeof symbol === "string") {
        key.textContent = symbol;
        quantity.textContent = value;
    } else {
        render(symbol, key);
        render(value, quantity);
    }
    row.append(`${name}: `, key, " = ", quantity);
    byId("view-constants").append(row);
}

function update() {
    byId("view-topic").textContent = catalog.topics[topic.value];
    byId("view-title").textContent = byId("title").value.trim() || "Question title";
    const previewPrompt = byId("view-prompt");
    render(prompt, previewPrompt, "Your question will appear here");
    const inline = byId("inline-preview");
    inline.hidden = !previewPrompt.querySelector("math, .given");
    if (!inline.hidden) inline.replaceChildren(...previewPrompt.cloneNode(true).childNodes);
    for (const { input, radio, preview, letter } of answers) {
        render(input, preview.querySelector(".rich"), `Answer ${letter}`);
        preview.classList.toggle("correct", radio.checked);
        preview.querySelector("svg").toggleAttribute("hidden", !radio.checked);
    }
    for (const id of ["hint", "explanation"]) {
        const section = byId(`view-${id}`);
        section.hidden = !byId(id).value.trim();
        render(byId(id), section.querySelector("p"));
    }
    byId("view-image").alt = byId("alt").value.trim();
    render(byId("alt"), byId("view-caption"));
    byId("view-constants").replaceChildren();
    for (const key of selected) {
        const { name, value } = catalog.constants[key];
        previewConstant(name, key, value);
    }
    for (const row of custom.children) {
        previewConstant(row.querySelector(".name").value || "Constant", row.querySelector(".symbol"), row.querySelector(".value"));
    }
    const count = selected.size + custom.childElementCount;
    byId("constants").querySelector("span").textContent = count ? `Constants (${count})` : "Add constants";
    const invalid = form.querySelector('[aria-invalid="true"]');
    message(invalid?.validationMessage, Boolean(invalid));
}
form.addEventListener("input", update);

const templates = {
    inline: ["$", "x", "$"], block: ["$$", "x", "$$"],
    fraction: ["\\frac{", "a", "}{b}"], root: ["\\sqrt{", "x", "}"],
    power: ["", "x", "^{2}"], subscript: ["", "x", "_{i}"], vector: ["\\vec{", "v", "}"],
};
for (const button of form.querySelectorAll("[data-insert]")) {
    button.onclick = () => {
        const start = prompt.selectionStart;
        const end = prompt.selectionEnd;
        const key = button.dataset.insert;
        let [before, sample, after] = templates[key];
        const markers = prompt.value.slice(0, start).match(/(?<!\\)\$\$?|\\[()[\]]/g) ?? [];
        if (key !== "inline" && key !== "block" && markers.length % 2 === 0) {
            before = "$" + before;
            after += "$";
        }
        const content = prompt.value.slice(start, end) || sample;
        prompt.setRangeText(before + content + after, start, end);
        prompt.focus();
        prompt.setSelectionRange(start + before.length, start + before.length + content.length);
        update();
    };
}

function showConstants(open) {
    byId("constant-panel").hidden = !open;
    byId("constants").setAttribute("aria-expanded", open);
}
byId("constants").onclick = () => showConstants(byId("constant-panel").hidden);
function addReference(key) {
    const option = [...reference.options].find(option => option.value === key);
    selected.add(key);
    option.disabled = true;
    const row = document.createElement("div");
    row.className = "reference";
    const remove = clone("constant-row").querySelector(".remove");
    remove.setAttribute("aria-label", `Remove ${option.text}`);
    remove.onclick = () => {
        option.disabled = false;
        selected.delete(option.value);
        row.remove();
        update();
    };
    row.append(option.text, remove);
    byId("selected").append(row);
}
reference.onchange = () => {
    if (!reference.value) return;
    addReference(reference.value);
    reference.value = "";
    update();
};
function addConstant(entry) {
    const row = clone("constant-row");
    if (entry) {
        for (const field of ["name", "symbol", "value"]) row.querySelector(`.${field}`).value = entry[field];
    }
    row.querySelector(".remove").onclick = () => {
        row.remove();
        update();
    };
    custom.append(row);
    if (!entry) row.querySelector(".name").focus();
}
byId("add-constant").onclick = () => {
    addConstant();
    update();
};

function setFigure(src, name, alt = "") {
    figure = src;
    byId("figure").hidden = !src;
    byId("view-figure").hidden = !src;
    byId("pick").querySelector("span").textContent = src ? "Replace figure" : "Add figure";
    byId("filename").textContent = name ?? "";
    byId("alt").value = alt;
    for (const img of [byId("thumbnail"), byId("view-image")]) {
        if (src) img.src = src;
        else img.removeAttribute("src");
    }
    update();
}

function setBusy(busy) {
    byId("fields").disabled = byId("save").disabled = byId("back").disabled = busy;
}

async function attach(file) {
    if (!file || byId("fields").disabled) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 4 * 1024 * 1024) {
        return message("Choose a PNG, JPEG or WebP file of 4 MB or less.", true);
    }
    setBusy(true);
    try {
        const reader = new FileReader();
        const src = await new Promise((resolve, reject) => {
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(file);
        });
        const image = new Image();
        image.src = src;
        await image.decode();
        setFigure(src, file.name);
    } catch (error) {
        message(`Could not read the figure: ${error.message}`, true);
    } finally {
        setBusy(false);
    }
}

byId("pick").onclick = () => byId("upload").click();
byId("upload").onchange = event => {
    attach(event.target.files[0]);
    event.target.value = "";
};
byId("remove-figure").onclick = () => setFigure();
form.ondragover = event => {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    form.classList.add("dragging");
};
form.ondragleave = event => {
    if (!form.contains(event.relatedTarget)) form.classList.remove("dragging");
};
form.ondrop = event => {
    form.classList.remove("dragging");
    if (!event.dataTransfer.files.length) return;
    event.preventDefault();
    attach(event.dataTransfer.files[0]);
};
form.onpaste = event => {
    if (!event.clipboardData.files.length) return;
    event.preventDefault();
    attach(event.clipboardData.files[0]);
};

async function request(path, options) {
    const response = await fetch(path, options);
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    return result;
}

function renderBank() {
    const query = search.value.trim().toLowerCase();
    const matches = catalog.questions.filter(q => (!filter.value || q.topic === filter.value) &&
        (q.title.toLowerCase().includes(query) || q.prompt.toLowerCase().includes(query)));
    for (const button of byId("topics").children) {
        button.setAttribute("aria-pressed", button.value === filter.value);
    }
    byId("count").textContent = `${matches.length} ${matches.length === 1 ? "question" : "questions"}`;
    byId("empty").hidden = matches.length !== 0;
    const groups = [];
    for (const [key, name] of Object.entries(catalog.topics)) {
        const items = matches.filter(q => q.topic === key);
        if (!items.length) continue;
        const group = clone("question-group");
        group.querySelector("use").setAttribute("href", `#${key}`);
        group.querySelector("b").textContent = name;
        group.querySelector("small").textContent = items.length;
        for (const item of items) {
            const row = clone("question-link");
            row.value = item.id;
            row.querySelector("b").textContent = item.title;
            row.querySelector("small").textContent = item.prompt.replaceAll("$", "");
            row.querySelector(".has-figure").toggleAttribute("hidden", !item.hasFigure);
            row.setAttribute("aria-label", `Edit ${item.title}`);
            group.append(row);
        }
        groups.push(group);
    }
    byId("list").replaceChildren(...groups);
}

async function loadCatalog() {
    catalog = await request("/catalog");
    catalog.questions.sort((a, b) => a.title.localeCompare(b.title, "en"));
    const previousFilter = filter.value;
    topic.replaceChildren();
    filter.replaceChildren();
    byId("topics").replaceChildren();
    for (const [key, name] of Object.entries({ "": "All topics", ...catalog.topics })) {
        const count = key ? catalog.questions.filter(q => q.topic === key).length : catalog.questions.length;
        if (key) topic.add(new Option(name, key));
        filter.add(new Option(key ? `${name} (${count})` : name, key));
        const button = clone("topic-button");
        button.value = key;
        button.querySelector("use").setAttribute("href", `#${key || "all-topics"}`);
        button.querySelector("span").textContent = name;
        button.querySelector("small").textContent = count;
        button.onclick = () => filterBank(key);
        byId("topics").append(button);
    }
    filter.value = previousFilter;
    reference.options.length = 1;
    for (const [key, { name, value }] of Object.entries(catalog.constants)) {
        reference.add(new Option(`${key} · ${name} · ${value}`, key));
    }
    byId("bank-error").hidden = true;
    renderBank();
}

function filterBank(key) {
    if (!catalog) return;
    filter.value = key;
    renderBank();
    window.scrollTo(0, 0);
}
search.oninput = filter.onchange = () => filterBank(filter.value);
byId("clear").onclick = () => {
    search.value = "";
    filterBank("");
    search.focus();
};

function draft() {
    return {
        title: byId("title").value, topic: topic.value, prompt: prompt.value,
        choices: answers.map(({ input }) => input.value),
        correct: answers.findIndex(({ radio }) => radio.checked),
        hint: byId("hint").value, explanation: byId("explanation").value,
        use: [...selected],
        extraConstants: [...custom.children].map(row => ({
            name: row.querySelector(".name").value, symbol: row.querySelector(".symbol").value,
            value: row.querySelector(".value").value,
        })),
        figure: figure ? { src: figure, alt: byId("alt").value } : undefined,
    };
}

function openEditor(question, newTopic = filter.value) {
    if (document.body.dataset.view === "bank") bankPosition = window.scrollY;
    editing = question;
    form.reset();
    selected.clear();
    for (const option of reference.options) option.disabled = false;
    byId("selected").replaceChildren();
    custom.replaceChildren();
    topic.value = question?.topic ?? (newTopic || topic.options[0].value);
    if (question) {
        for (const field of ["title", "prompt", "hint", "explanation"]) byId(field).value = question[field];
        answers.forEach(({ input, radio }, index) => {
            input.value = question.choices[index];
            radio.checked = index === question.correct;
        });
        question.use?.forEach(addReference);
        question.extraConstants?.forEach(addConstant);
    }
    showConstants(Boolean(selected.size || custom.childElementCount));
    byId("notes").open = Boolean(question?.hint || question?.explanation);
    setFigure(question?.figure?.src, "Saved figure", question?.figure?.alt);
    byId("save").querySelector("use").setAttribute("href", question ? "#check" : "#plus");
    byId("save").querySelector("span").textContent = question ? "Save changes" : "Add to quiz";
    savedDraft = JSON.stringify(draft());
    setBusy(false);
    writePosition = 0;
    changeView("write");
    byId(question ? "page-title" : "title").focus({ preventScroll: true });
}

byId("new").onclick = () => openEditor();
byId("list").onclick = async event => {
    const row = event.target.closest(".question-link");
    if (!row) return;
    byId("bank").inert = byId("new").disabled = true;
    try {
        openEditor(await request(`/questions/${row.value}`));
    } catch (error) {
        byId("bank-error").textContent = `Cannot open the question: ${error.message}`;
        byId("bank-error").hidden = false;
        window.scrollTo(0, 0);
    } finally {
        byId("bank").inert = byId("new").disabled = false;
    }
};

async function returnToBank() {
    setBusy(true);
    try {
        await loadCatalog();
        changeView("bank");
        const row = editing && byId("list").querySelector(`button[value="${editing.id}"]`);
        (row || byId("page-title")).focus({ preventScroll: true });
    } catch (error) {
        message(`Cannot open the question bank: ${error.message}`, true);
    } finally {
        setBusy(false);
    }
}
byId("back").onclick = () => {
    if (savedDraft !== JSON.stringify(draft())) byId("discard").showModal();
    else returnToBank();
};
byId("keep").onclick = () => byId("discard").close();
byId("leave").onclick = () => {
    byId("discard").close();
    returnToBank();
};

form.onsubmit = async event => {
    event.preventDefault();
    if (byId("save").disabled) return;
    const invalid = [...form.querySelectorAll("input, select, textarea")].find(input =>
        !input.validity.valid || (input.required && !input.value.trim()));
    if (invalid) {
        changeView("write");
        if (custom.contains(invalid)) showConstants(true);
        if (byId("notes").contains(invalid)) byId("notes").open = true;
        invalid.focus();
        invalid.scrollIntoView({ block: "center" });
        const problem = invalid.type === "radio" ? "Select the correct answer." : invalid.validationMessage;
        return message(problem || "Fill in the highlighted field.", true);
    }
    const data = draft();
    setBusy(true);
    byId("save").querySelector("span").textContent = "Saving…";
    let result;
    try {
        result = await request(editing ? `/questions/${editing.id}` : "/questions", {
            method: editing ? "PUT" : "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...data, revision: editing?.revision }),
        });
    } catch (error) {
        return message(`Could not save: ${error.message}`, true);
    } finally {
        setBusy(false);
        byId("save").querySelector("span").textContent = editing ? "Save changes" : "Add to quiz";
    }
    if (editing) {
        editing.revision = result.revision;
        savedDraft = JSON.stringify(data);
        message(`Changes saved to ${result.topic}.`);
    } else {
        openEditor(undefined, data.topic);
        message(`Added to ${result.topic} in index.html.`);
    }
};

try {
    if (!window.katex) throw new Error("The local LaTeX renderer did not load.");
    await loadCatalog();
    byId("new").disabled = false;
    if (catalog.topic) openEditor(undefined, topic.options.namedItem(catalog.topic)?.value ??
        [...topic.options].find(option => option.text === catalog.topic).value);
} catch (error) {
    byId("count").textContent = "";
    byId("bank-error").textContent = `Cannot open the editor: ${error.message}`;
    byId("bank-error").hidden = false;
}
