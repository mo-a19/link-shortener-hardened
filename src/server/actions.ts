"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";

import { type LinkInput } from "~/lib/validation";

import * as links from "./links";
import { baseUrl, getOwner } from "./visitor";

export type Result = { error?: string };

/** Known problems become a message. Others are logged, and the visitor gets a plain text. */
async function run(work: () => Promise<void>): Promise<Result> {
  try {
    await work();
  } catch (error) {
    if (error instanceof links.LinkError) return { error: error.message };
    console.error(error);
    return { error: "Something went wrong. Please try again." };
  }
  revalidatePath("/");
  return {};
}

const ownHost = () => new URL(baseUrl()).host;

export async function createLink(input: LinkInput) {
  return run(async () => {
    const owner = await getOwner();
    const forwarded = (await headers()).get("x-forwarded-for");
    const address = forwarded?.split(",")[0]?.trim() ?? "unknown";
    const made = await links.createLink(owner, input, {
      ownHost: ownHost(),
      address,
    });
    if (!owner.userId)
      (await cookies()).set(links.GUEST_COOKIE, made.listId, {
        maxAge: links.GUEST_COOKIE_DAYS * 24 * 60 * 60,
        secure: baseUrl().startsWith("https:"),
        sameSite: "lax",
        httpOnly: true,
      });
  });
}

export async function editLink(slug: string, input: LinkInput) {
  return run(async () => {
    const { userId } = await getOwner();
    if (!userId) throw new links.LinkError("Sign in to edit links.");
    await links.editLink(userId, String(slug), input, { ownHost: ownHost() });
  });
}

export async function deleteLink(slug: string) {
  return run(async () => links.deleteLink(await getOwner(), String(slug)));
}
