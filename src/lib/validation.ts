import { z } from "zod";

/** Words that are, or may become, pages of the app itself. */
const RESERVED = ["api", "_next", "admin", "login", "signin", "settings"];

const webAddress = z
  .string()
  .trim()
  .max(2048, "This address is too long.")
  .refine((value) => {
    // "javascript:" and "data:" are valid URLs too, and must never be a link.
    const url = URL.parse(value);
    return url !== null && ["http:", "https:"].includes(url.protocol);
  }, "Enter a full web address, such as https://example.com");

const slug = z
  .string()
  .trim()
  .max(30, "Use at most 30 characters.")
  .regex(/^[a-zA-Z0-9_-]*$/, "Use only letters, numbers, - and _")
  .refine((v) => !RESERVED.includes(v.toLowerCase()), "This word is reserved.");

export const linkSchema = z.object({
  url: webAddress,
  slug: slug.default(""),
  description: z
    .string()
    .trim()
    .max(255, "Use at most 255 characters.")
    .default(""),
});

export type LinkInput = z.input<typeof linkSchema>;

/** What the browser may know about a link. The list id is a secret and is not here. */
export type PublicLink = {
  slug: string;
  url: string;
  description: string;
  clicks: number;
  createdAt: string;
};
