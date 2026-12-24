import { createHash, timingSafeEqual } from "node:crypto";
import { type NextRequest } from "next/server";

import { cleanUp } from "~/server/links";

const hash = (text: string) => createHash("sha256").update(text).digest();

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get("authorization") ?? "";
  // Without a secret in the settings nobody may run this.
  if (!secret || !timingSafeEqual(hash(given), hash(`Bearer ${secret}`)))
    return Response.json({ message: "Unauthorized" }, { status: 401 });
  await cleanUp();
  return Response.json({ message: "Done" });
}
