import { ask } from "../src/assistant";

const [question, version = "v2"] = process.argv.slice(2);
if (!question || (version !== "v1" && version !== "v2")) {
  console.error('Usage: npm run ask -- "¿Cuánto cuesta la sub-12?" [v1|v2]');
  process.exit(2);
}
const reply = await ask(question, version);
console.log(reply.answer);
for (const s of reply.steps) console.log(`  ${s.name}: ${s.detail}${s.blocked ? " (blocked)" : ""}`);
