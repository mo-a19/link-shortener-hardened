import { sql } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { type AdapterAccount } from "next-auth/adapters";

const createdAt = () =>
  integer("created_at", { mode: "timestamp" })
    .default(sql`(unixepoch())`)
    .notNull();
const id = () =>
  text("id")
    .$defaultFn(() => crypto.randomUUID())
    .primaryKey();

export const users = sqliteTable(
  "user",
  {
    id: id(),
    name: text("name"),
    email: text("email").notNull(),
    emailVerified: integer("emailVerified", { mode: "timestamp_ms" }),
    image: text("image"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("user_email_idx").on(t.email)],
);

export const accounts = sqliteTable(
  "account",
  {
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<AdapterAccount["type"]>().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("providerAccountId").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (t) => [
    primaryKey({ columns: [t.provider, t.providerAccountId] }),
    index("account_user_idx").on(t.userId),
  ],
);

export const sessions = sqliteTable(
  "session",
  {
    sessionToken: text("sessionToken").notNull().primaryKey(),
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expires: integer("expires", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const verificationTokens = sqliteTable(
  "verificationToken",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: integer("expires", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.identifier, t.token] })],
);

/** A list of links. A guest's list has no user, and its id is the guest's secret. */
export const lists = sqliteTable(
  "list",
  {
    id: id(),
    userId: text("userId").references(() => users.id, { onDelete: "cascade" }),
    totalLinks: integer("total_links").default(0).notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("list_user_idx").on(t.userId)],
);

export const links = sqliteTable(
  "link",
  {
    /** The slug in lower case, so "Sale" and "sale" can never be two links. */
    key: text("key").primaryKey(),
    slug: text("slug").notNull(),
    listId: text("listId")
      .notNull()
      .references(() => lists.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    description: text("description"),
    clicks: integer("clicks").default(0).notNull(),
    /** Empty: the link stays. Guests' links end after a day. */
    expiresAt: integer("expires_at", { mode: "timestamp" }),
    createdAt: createdAt(),
  },
  (t) => [
    index("link_list_idx").on(t.listId),
    index("link_expires_idx").on(t.expiresAt),
  ],
);

/** How many links one address made in the current hour. */
export const attempts = sqliteTable("attempt", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  resetAt: integer("reset_at", { mode: "timestamp" }).notNull(),
});
