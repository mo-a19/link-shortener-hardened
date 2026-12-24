import { cookies } from "next/headers";

import { getSession } from "./auth";
import { GUEST_COOKIE, type Owner } from "./links";

/** Who is asking: the signed-in person, or else the guest from the cookie. */
export async function getOwner(): Promise<Owner> {
  const session = await getSession();
  if (session) return { userId: session.user.id };
  return { guestId: (await cookies()).get(GUEST_COOKIE)?.value };
}

export const baseUrl = () =>
  new URL(process.env.NEXTAUTH_URL ?? "http://localhost:3000").origin;
