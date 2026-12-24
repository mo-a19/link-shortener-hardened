import { createHash } from "node:crypto";
import { and, desc, eq, gt, isNull, lt, or, sql } from "drizzle-orm";
import { customAlphabet } from "nanoid";

import { linkSchema, type LinkInput, type PublicLink } from "~/lib/validation";

import { db } from "./db";
import { attempts, links, lists } from "./schema";

const DAY = 24 * 60 * 60 * 1000;
export const GUEST_COOKIE = "guest-list";
export const GUEST_COOKIE_DAYS = 30;
const GUEST_LINKS_PER_HOUR = 30;

/** An error whose text may be shown to the visitor. */
export class LinkError extends Error {}

export type Owner = { userId?: string; guestId?: string };

const randomSlug = customAlphabet("abcdefghijkmnpqrstuvwxyz23456789", 7);
const alive = () =>
  or(isNull(links.expiresAt), gt(links.expiresAt, new Date()));

/** The visitor's list. A guest cookie never opens a list that belongs to a user. */
async function findList({ userId, guestId }: Owner) {
  if (userId)
    return db.query.lists.findFirst({ where: eq(lists.userId, userId) });
  if (!guestId) return undefined;
  return db.query.lists.findFirst({
    where: and(eq(lists.id, guestId), isNull(lists.userId)),
  });
}

async function findOrCreateList(owner: Owner) {
  const found = await findList(owner);
  if (found) return found;
  if (owner.userId) {
    // Two requests at once: the second one finds the list of the first.
    await db
      .insert(lists)
      .values({ userId: owner.userId })
      .onConflictDoNothing();
    return (await findList(owner))!;
  }
  const [created] = await db.insert(lists).values({}).returning();
  return created!;
}

export async function listLinks(owner: Owner): Promise<PublicLink[]> {
  const list = await findList(owner);
  if (!list) return [];
  const rows = await db
    .select()
    .from(links)
    .where(and(eq(links.listId, list.id), alive()))
    .orderBy(desc(links.createdAt), desc(sql`${links}.rowid`))
    .limit(500);
  return rows.map((row) => ({
    slug: row.slug,
    url: row.url,
    description: row.description ?? "",
    clicks: row.clicks,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function totalLinks(userId: string) {
  return (await findList({ userId }))?.totalLinks ?? 0;
}

function parse(input: LinkInput, ownHost?: string) {
  const result = linkSchema.safeParse(input);
  if (!result.success)
    throw new LinkError(result.error.issues[0]?.message ?? "Wrong value.");
  const url = new URL(result.data.url);
  // A short link to a short link can become an endless circle.
  if (ownHost && url.host === ownHost)
    throw new LinkError("This address is already a link of this site.");
  return { ...result.data, url: url.href };
}

/** One statement, so many requests at the same moment are all counted. */
async function takeAttempt(address: string) {
  const key = createHash("sha256").update(address).digest("hex");
  const now = Math.floor(Date.now() / 1000);
  const [row] = await db
    .insert(attempts)
    .values({ key, count: 1, resetAt: new Date((now + 3600) * 1000) })
    .onConflictDoUpdate({
      target: attempts.key,
      set: {
        count: sql`CASE WHEN ${attempts.resetAt} <= ${now} THEN 1 ELSE ${attempts.count} + 1 END`,
        resetAt: sql`CASE WHEN ${attempts.resetAt} <= ${now} THEN ${now + 3600} ELSE ${attempts.resetAt} END`,
      },
    })
    .returning();
  if (row!.count > GUEST_LINKS_PER_HOUR)
    throw new LinkError(
      "You made many links. Wait an hour, or sign in to go on.",
    );
}

export async function createLink(
  owner: Owner,
  input: LinkInput,
  { ownHost, address = "unknown" }: { ownHost?: string; address?: string } = {},
) {
  const { url, slug: wanted, description } = parse(input, ownHost);
  if (wanted && !owner.userId)
    throw new LinkError("Sign in to choose your own short link.");
  if (!owner.userId) await takeAttempt(address);

  const list = await findOrCreateList(owner);
  const expiresAt = owner.userId ? null : new Date(Date.now() + DAY);

  for (let attempt = 0; attempt < 5; attempt++) {
    const slug = wanted || randomSlug();
    const key = slug.toLowerCase();
    // The insert itself decides who gets a slug, so two people can never share
    // one. A slug whose time is over is free again.
    await db
      .delete(links)
      .where(and(eq(links.key, key), lt(links.expiresAt, new Date())));
    const [made] = await db
      .insert(links)
      .values({ key, slug, url, description, listId: list.id, expiresAt })
      .onConflictDoNothing()
      .returning();
    if (made) {
      await db
        .update(lists)
        .set({ totalLinks: sql`${lists.totalLinks} + 1` })
        .where(eq(lists.id, list.id));
      return { slug, listId: list.id };
    }
    if (wanted) break;
  }
  throw new LinkError("This short link is taken. Choose another one.");
}

export async function editLink(
  userId: string,
  slug: string,
  input: LinkInput,
  { ownHost }: { ownHost?: string } = {},
) {
  const next = parse(input, ownHost);
  const list = await findList({ userId });
  const newSlug = next.slug || slug;
  const key = newSlug.toLowerCase();
  if (!list) throw new LinkError("Link not found.");
  if (key !== slug.toLowerCase())
    await db
      .delete(links)
      .where(and(eq(links.key, key), lt(links.expiresAt, new Date())));
  try {
    const [row] = await db
      .update(links)
      .set({
        key,
        slug: newSlug,
        url: next.url,
        description: next.description,
      })
      .where(and(eq(links.key, slug.toLowerCase()), eq(links.listId, list.id)))
      .returning();
    if (!row) throw new LinkError("Link not found.");
  } catch (error) {
    if (error instanceof LinkError) throw error;
    const text = `${String(error)} ${String((error as Error).cause)}`;
    if (/UNIQUE|PRIMARYKEY/i.test(text))
      throw new LinkError("This short link is taken. Choose another one.");
    throw error;
  }
}

export async function deleteLink(owner: Owner, slug: string) {
  const list = await findList(owner);
  const gone = list
    ? await db
        .delete(links)
        .where(
          and(eq(links.key, slug.toLowerCase()), eq(links.listId, list.id)),
        )
        .returning()
    : [];
  if (!gone.length) throw new LinkError("Link not found.");
}

/** The address behind a short link. Counts one click if asked to. */
export async function openLink(slug: string, count: boolean) {
  const mine = and(eq(links.key, slug.toLowerCase()), alive());
  const [row] = count
    ? await db
        .update(links)
        .set({ clicks: sql`${links.clicks} + 1` })
        .where(mine)
        .returning({ url: links.url })
    : await db.select({ url: links.url }).from(links).where(mine);
  return row?.url;
}

/** After sign-in: a guest's living links move to the account and stay for ever. */
export async function claimGuestLinks(userId: string, guestId: string) {
  const guest = await findList({ guestId });
  if (!guest) return;
  const list = await findOrCreateList({ userId });
  await db.batch([
    db
      .update(links)
      .set({ listId: list.id, expiresAt: null })
      .where(and(eq(links.listId, guest.id), alive())),
    db
      .update(lists)
      .set({ totalLinks: sql`${lists.totalLinks} + ${guest.totalLinks}` })
      .where(eq(lists.id, list.id)),
    db.delete(links).where(eq(links.listId, guest.id)),
    db.delete(lists).where(eq(lists.id, guest.id)),
  ]);
}

/** Removes what nobody can use any more. Runs once a day. */
export async function cleanUp() {
  const now = new Date();
  const old = new Date(Date.now() - GUEST_COOKIE_DAYS * DAY);
  await db.batch([
    db.delete(links).where(lt(links.expiresAt, now)),
    db.delete(attempts).where(lt(attempts.resetAt, now)),
    db
      .delete(lists)
      .where(
        and(
          isNull(lists.userId),
          lt(lists.createdAt, old),
          sql`NOT EXISTS (SELECT 1 FROM ${links} WHERE ${links.listId} = ${lists.id})`,
        ),
      ),
  ]);
}
