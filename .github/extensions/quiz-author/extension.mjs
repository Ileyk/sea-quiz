import { CanvasError, joinSession, createCanvas } from "@microsoft/copilot-sdk/extension";
import manifest from "./extension.json" with { type: "json" };
import { readQuiz } from "./quiz.mjs";
import { startServer } from "./server.mjs";

const quiz = new URL("../../../index.html", import.meta.url);
const servers = new Map();

const actionHandlers = {
    get_quiz_info: async () => {
        const { catalog, questions } = await readQuiz(quiz);
        return {
            topics: Object.values(catalog.topics),
            constants: Object.keys(catalog.constants),
            totalQuestions: questions.length,
            addedQuestions: questions.filter(question => question.authored).length,
        };
    },
};

const [declaration] = manifest.canvases;

await joinSession({
    canvases: { definitions: [
        createCanvas({
            ...declaration,
            actions: declaration.actions?.map((action) => {
                const handler = Object.hasOwn(actionHandlers, action.name)
                    ? actionHandlers[action.name]
                    : undefined;
                if (typeof handler !== "function") {
                    throw new Error(`No handler for action "${action.name}" declared in extension.json`);
                }
                return { ...action, handler };
            }),
            open: async ({ instanceId, input }) => {
                let entry = servers.get(instanceId);
                if (!entry) {
                    const { catalog } = await readQuiz(quiz);
                    if (input?.topic && !Object.values(catalog.topics).includes(input.topic)) {
                        throw new CanvasError("unknown_topic", `Unknown quiz topic: ${input.topic}`);
                    }
                    entry = await startServer(quiz, input?.topic);
                    servers.set(instanceId, entry);
                }
                return {
                    title: declaration.displayName,
                    url: entry.url,
                };
            },
            onClose: async (ctx) => {
                const entry = servers.get(ctx.instanceId);
                if (entry) {
                    servers.delete(ctx.instanceId);
                    await new Promise((resolve) => entry.server.close(() => resolve()));
                }
            },
        }),
    ] },
});
