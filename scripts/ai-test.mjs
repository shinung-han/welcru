// npm run ai-test: AI가 지원자 답장을 얼마나 바르게 읽는지 잰다. 설명은 eval/reply/README.md에 있다.
import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));
process.chdir(root);
const { module } = await runnerImport("/eval/reply/run.ts", { root, configFile: false, logLevel: "error", resolve: { alias: { "@": `${root}src` } } });
await module.start(process.argv.slice(2));
