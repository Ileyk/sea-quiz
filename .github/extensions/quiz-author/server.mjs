import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { InputError } from "./math.mjs";
import { editableQuestion, QuestionConflict, readQuiz, saveQuestion, summary } from "./quiz.mjs";

const files = new Map([
    ["/", ["editor.html", "text/html"]],
    ["/editor.css", ["editor.css", "text/css"]],
    ["/editor.mjs", ["editor.mjs", "text/javascript"]],
    ["/math.mjs", ["math.mjs", "text/javascript"]],
    ["/katex.min.js", ["vendor/katex/dist/katex.min.js", "text/javascript"]],
]);

async function readInput(req) {
    const chunks = [];
    let length = 0;
    for await (const chunk of req) {
        length += chunk.length;
        if (length > 6 * 1024 * 1024) throw new InputError("The question is too large. Use a smaller figure.");
        chunks.push(chunk);
    }
    try {
        return JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch (error) {
        if (error instanceof SyntaxError) throw new InputError("Invalid question data.");
        throw error;
    }
}

export async function startServer(quiz, topic) {
    const html = await readFile(quiz, "utf8");
    const notation = html.match(/<script id="inline-notation">([\s\S]*?)<\/script>/)?.[1];
    if (!notation) throw new Error("Missing inline notation renderer in index.html.");
    const server = createServer(async (req, res) => {
        res.setHeader("Cache-Control", "no-store");
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Content-Security-Policy", "default-src 'self'; img-src data:; style-src 'self' 'unsafe-inline'; base-uri 'none'; form-action 'none'");
        function json(status, data) {
            res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
            res.end(JSON.stringify(data));
        }
        try {
            const host = `127.0.0.1:${server.address().port}`;
            if (req.headers.host !== host) return json(403, { error: "Open the local editor." });
            if (req.method === "GET" && req.url === "/inline-notation.js") {
                res.writeHead(200, { "Content-Type": "text/javascript; charset=utf-8" });
                return res.end(notation);
            }
            if (req.method === "GET" && files.has(req.url)) {
                const [file, type] = files.get(req.url);
                const body = await readFile(new URL(file, import.meta.url));
                res.writeHead(200, { "Content-Type": `${type}; charset=utf-8` });
                return res.end(body);
            }
            if (req.method === "GET" && req.url === "/catalog") {
                const { catalog, questions } = await readQuiz(quiz);
                return json(200, { ...catalog, topic, questions: questions.map(summary) });
            }
            const match = /^\/questions\/([1-9]\d*)$/.exec(req.url);
            if (req.method === "GET" && match) {
                const { questions } = await readQuiz(quiz);
                const question = questions.find(q => q.id === Number(match[1]));
                if (!question) return json(404, { error: "Question not found. Reopen the question bank." });
                return json(200, editableQuestion(question));
            }
            if ((req.method === "POST" && req.url === "/questions") || (req.method === "PUT" && match)) {
                if (req.headers.origin !== `http://${host}` || req.headers["content-type"] !== "application/json") {
                    return json(403, { error: "Save questions from the local editor." });
                }
                const id = match ? Number(match[1]) : undefined;
                return json(match ? 200 : 201, await saveQuestion(quiz, await readInput(req), id));
            }
            json(404, { error: "Not found." });
        } catch (error) {
            if (error instanceof QuestionConflict) return json(409, { error: error.message });
            if (error.code === "EEXIST") return json(409, { error: "Another save is in progress. Try again in a moment." });
            json(error instanceof InputError ? 400 : 500, { error: error.message });
        }
    });
    await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", resolve);
    });
    return { server, url: `http://127.0.0.1:${server.address().port}/` };
}
