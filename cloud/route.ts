import { env } from "cloudflare:workers";
import { handle } from "./service.mjs";

export async function POST(request: Request) {
  return handle(request, env.DB);
}
