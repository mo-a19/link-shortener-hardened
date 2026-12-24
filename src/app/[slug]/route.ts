import { type NextRequest } from "next/server";

import { openLink } from "~/server/links";

const NOT_FOUND = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Link not found</title><body style="font-family:system-ui;text-align:center;padding:20vh 1rem"><h1>Link not found</h1><p>This short link does not exist, or its time is over.</p><p><a href="/">Make a short link</a></p></body></html>`;

async function open(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  // Previews and checks by programs are not clicks.
  const purpose =
    request.headers.get("sec-purpose") ?? request.headers.get("purpose") ?? "";
  const isClick = request.method === "GET" && !purpose.includes("prefetch");
  const url = await openLink(slug, isClick);
  if (!url)
    return new Response(NOT_FOUND, {
      status: 404,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  // "no-store": after an edit, browsers must not go to the old address.
  return new Response(null, {
    status: 307,
    headers: { location: url, "cache-control": "no-store" },
  });
}

export { open as GET, open as HEAD };
