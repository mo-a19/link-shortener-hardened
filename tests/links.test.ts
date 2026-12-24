import { mkdirSync } from "node:fs";
import { migrate } from "drizzle-orm/libsql/migrator";
import { NextRequest } from "next/server";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

mkdirSync(".data", { recursive: true });
const { db } = await import("~/server/db");
const schema = await import("~/server/schema");
const app = await import("~/server/links");
const redirect = await import("~/app/[slug]/route");
const cron = await import("~/app/api/cron/route");

const URL_A = "https://example.com/a";

beforeAll(() => migrate(db, { migrationsFolder: "./drizzle" }));
beforeEach(async () => {
  for (const table of ["links", "lists", "users", "attempts"] as const)
    await db.delete(schema[table]);
  await db.insert(schema.users).values([
    { id: "ann", email: "ann@example.com" },
    { id: "bob", email: "bob@example.com" },
  ]);
});

const ann = { userId: "ann" };
const bob = { userId: "bob" };
const slugs = async (owner: Parameters<typeof app.listLinks>[0]) =>
  (await app.listLinks(owner)).map((link) => link.slug);
const visit = (
  slug: string,
  init?: { method?: string; headers?: HeadersInit },
) =>
  redirect.GET(new NextRequest(`http://localhost:3000/${slug}`, init), {
    params: Promise.resolve({ slug }),
  });
const expire = () =>
  db.update(schema.links).set({ expiresAt: new Date(Date.now() - 5000) });

describe("making links", () => {
  it.each([
    "javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "file:///etc/passwd",
    "example.com",
    "",
  ])("refuses the address %j", async (url) => {
    await expect(app.createLink(ann, { url })).rejects.toThrow(app.LinkError);
  });

  it("refuses links to itself, reserved words and strange names", async () => {
    const own = { ownHost: "localhost:3000" };
    const loop = { url: "http://localhost:3000/a" };
    await expect(app.createLink(ann, loop, own)).rejects.toThrow("already");
    for (const slug of ["API", "a b", "../x", "x".repeat(31)])
      await expect(app.createLink(ann, { url: URL_A, slug })).rejects.toThrow(
        app.LinkError,
      );
  });

  it("sees Sale and sale as the same short link", async () => {
    await app.createLink(ann, { url: URL_A, slug: "Sale" });
    await expect(
      app.createLink(bob, { url: "https://evil.example", slug: "sale" }),
    ).rejects.toThrow("taken");
    expect((await visit("SALE")).headers.get("location")).toBe(URL_A);
    expect((await app.listLinks(ann))[0]).toMatchObject({
      slug: "Sale",
      clicks: 1,
    });
  });

  it("gives a short link to one person when many ask together", async () => {
    const results = await Promise.allSettled(
      Array.from({ length: 10 }, (_, i) =>
        app.createLink(i % 2 ? ann : bob, {
          url: `https://example.com/${i}`,
          slug: "race",
        }),
      ),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const all = [...(await app.listLinks(ann)), ...(await app.listLinks(bob))];
    expect(all).toHaveLength(1);
    expect((await visit("race")).headers.get("location")).toBe(all[0]!.url);
  });

  it("makes one list when a new person sends two requests at once", async () => {
    await Promise.all([1, 2, 3].map(() => app.createLink(ann, { url: URL_A })));
    expect(await slugs(ann)).toHaveLength(3);
    expect(await app.totalLinks("ann")).toBe(3);
  });

  it("stops one guest address after 30 links an hour, also in parallel", async () => {
    const make = (address: string) =>
      app.createLink({}, { url: URL_A }, { address });
    const results = await Promise.allSettled(
      Array.from({ length: 35 }, () => make("1.1.1.1")),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(30);
    await expect(make("2.2.2.2")).resolves.toBeTruthy();
  });

  it("lets only signed-in people choose the name", async () => {
    await expect(
      app.createLink({}, { url: URL_A, slug: "mine" }),
    ).rejects.toThrow("Sign in");
  });
});

describe("ownership", () => {
  it("does not open a user's list with a guest cookie", async () => {
    const { listId } = await app.createLink(ann, { url: URL_A, slug: "ann1" });
    const thief = { guestId: listId };
    expect(await app.listLinks(thief)).toEqual([]);
    await expect(app.deleteLink(thief, "ann1")).rejects.toThrow("not found");
    // Signing in with a copied id must not move the links either.
    await app.claimGuestLinks("bob", listId);
    expect(await slugs(ann)).toEqual(["ann1"]);
    expect(await slugs(bob)).toEqual([]);
  });

  it("never gives the list id to the browser", async () => {
    const { listId } = await app.createLink(ann, { url: URL_A });
    expect(JSON.stringify(await app.listLinks(ann))).not.toContain(listId);
  });

  it("does not let people edit or delete each other's links", async () => {
    await app.createLink(ann, { url: URL_A, slug: "ann1" });
    await app.createLink(bob, { url: URL_A, slug: "bob1" });
    const evil = { url: "https://evil.example", slug: "ann1" };
    await expect(app.editLink("bob", "ann1", evil)).rejects.toThrow(
      "not found",
    );
    await expect(app.editLink("bob", "bob1", evil)).rejects.toThrow("taken");
    await expect(app.deleteLink(bob, "ann1")).rejects.toThrow("not found");
    expect((await visit("ann1")).headers.get("location")).toBe(URL_A);
  });
});

describe("editing", () => {
  it("keeps addresses with % signs correct after an edit", async () => {
    await app.createLink(ann, { url: URL_A, slug: "deal" });
    const url = "https://example.com/?q=100%25&next=https%3A%2F%2Fa.example";
    await app.editLink("ann", "deal", { url, slug: "Deal-2" });
    expect((await app.listLinks(ann))[0]).toMatchObject({
      url,
      slug: "Deal-2",
    });
    expect((await visit("deal-2")).headers.get("location")).toBe(url);
    expect((await visit("deal")).status).toBe(404);
  });
});

describe("opening", () => {
  it("counts people, not previews, and is never kept by browsers", async () => {
    await app.createLink(ann, { url: URL_A, slug: "go" });
    const answer = await visit("go");
    expect(answer.status).toBe(307);
    expect(answer.headers.get("cache-control")).toBe("no-store");
    await visit("go", { method: "HEAD" });
    await visit("go", { headers: { "sec-purpose": "prefetch;prerender" } });
    expect((await app.listLinks(ann))[0]!.clicks).toBe(1);
  });

  it("answers 404 for unknown and strange links", async () => {
    for (const slug of ["nothing", "%E0%A4%A", "' OR 1=1 --"])
      expect((await visit(slug)).status).toBe(404);
  });
});

describe("guests", () => {
  it("ends their links after a day and frees the name", async () => {
    const { slug, listId } = await app.createLink({}, { url: URL_A });
    expect((await visit(slug)).status).toBe(307);
    await expire();
    expect((await visit(slug)).status).toBe(404);
    expect(await app.listLinks({ guestId: listId })).toEqual([]);
    await app.createLink(ann, { url: URL_A, slug });
    expect((await visit(slug)).status).toBe(307);
  });

  it("moves living links to the account, where they stay", async () => {
    await app.createLink(ann, { url: URL_A, slug: "old" });
    const { slug, listId } = await app.createLink({}, { url: URL_A });
    await app.claimGuestLinks("ann", listId);
    expect((await slugs(ann)).sort()).toEqual(["old", slug].sort());
    expect(await app.totalLinks("ann")).toBe(2);
    const rows = await db.select().from(schema.links);
    expect(rows.every((row) => row.expiresAt === null)).toBe(true);
  });
});

describe("daily clean-up", () => {
  const call = (authorization?: string) =>
    cron.GET(
      new NextRequest("http://localhost:3000/api/cron", {
        headers: authorization ? { authorization } : {},
      }),
    );

  it("removes only what is over", async () => {
    await app.createLink({}, { url: URL_A });
    await expire();
    await app.createLink(ann, { url: URL_A, slug: "stays" });
    expect((await call("Bearer only-for-tests")).status).toBe(200);
    const rows = await db.select().from(schema.links);
    expect(rows.map((row) => row.slug)).toEqual(["stays"]);
  });

  it("is closed without the secret, also when none is set", async () => {
    expect((await call()).status).toBe(401);
    const secret = process.env.CRON_SECRET;
    delete process.env.CRON_SECRET;
    expect((await call("Bearer undefined")).status).toBe(401);
    process.env.CRON_SECRET = secret;
  });
});
