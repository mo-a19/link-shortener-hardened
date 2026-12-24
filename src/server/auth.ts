import { DrizzleAdapter } from "@auth/drizzle-adapter";
import {
  getServerSession,
  type DefaultSession,
  type NextAuthOptions,
} from "next-auth";
import { type Adapter } from "next-auth/adapters";
import { type EmailConfig } from "next-auth/providers/email";
import GithubProvider from "next-auth/providers/github";
import GoogleProvider from "next-auth/providers/google";
import { cookies } from "next/headers";

import { db } from "./db";
import { claimGuestLinks, GUEST_COOKIE } from "./links";
import { accounts, sessions, users, verificationTokens } from "./schema";

declare module "next-auth" {
  interface Session extends DefaultSession {
    user: { id: string } & DefaultSession["user"];
  }
}

const env = process.env;
const providers: NextAuthOptions["providers"] = [];
if (env.GITHUB_ID && env.GITHUB_SECRET)
  providers.push(
    GithubProvider({
      clientId: env.GITHUB_ID,
      clientSecret: env.GITHUB_SECRET,
    }),
  );
if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)
  providers.push(
    GoogleProvider({
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
    }),
  );

/** Only on your own computer: the sign-in link is printed in the terminal. */
if (/^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(env.NEXTAUTH_URL ?? "")) {
  const local: EmailConfig = {
    id: "email",
    type: "email",
    name: "Email",
    server: "",
    from: "",
    maxAge: 10 * 60,
    sendVerificationRequest: ({ url }) =>
      Promise.resolve(console.info(`\nSign-in link: ${url}\n`)),
    options: {},
  };
  providers.push(local);
}

export const providerIds = providers.map((provider) => provider.id);

export const authOptions: NextAuthOptions = {
  secret: env.NEXTAUTH_SECRET,
  adapter: DrizzleAdapter(db, {
    usersTable: users,
    accountsTable: accounts,
    sessionsTable: sessions,
    verificationTokensTable: verificationTokens,
  }) as Adapter,
  providers,
  pages: { signIn: "/", error: "/", verifyRequest: "/" },
  callbacks: {
    session: ({ session, user }) => ({
      ...session,
      user: { ...session.user, id: user.id },
    }),
  },
  events: {
    async signIn({ user }) {
      const store = await cookies();
      const guestId = store.get(GUEST_COOKIE)?.value;
      if (!guestId) return;
      await claimGuestLinks(user.id, guestId);
      store.delete(GUEST_COOKIE);
    },
  },
};

export const getSession = () => getServerSession(authOptions);
