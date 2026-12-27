import { z } from "zod";
import { ask } from "../../../src/assistant";

const Body = z.strictObject({ question: z.string().trim().min(1).max(300), version: z.enum(["v1", "v2"]) });

/** Always uses the free local engine. A public endpoint wired to a paid model would let strangers spend your credit. */
export async function POST(request: Request) {
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Send a question of 1 to 300 characters." }, { status: 400 });
  const { answer, steps, sources } = await ask(body.data.question, body.data.version);
  return Response.json({ answer, steps, sources });
}
