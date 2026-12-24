import Link from "next/link";

import { SigninDialog } from "~/components/auth/signin-dialog";
import { UserMenu } from "~/components/auth/user-menu";
import { ThemeToggle } from "~/components/theme-toggle";
import { getSession, providerIds } from "~/server/auth";
import { totalLinks } from "~/server/links";

export async function Header() {
  const session = await getSession();
  return (
    <header className="mx-auto flex w-full max-w-5xl items-center justify-between p-4">
      <Link href="/" className="text-3xl font-black tracking-tight">
        Snip
      </Link>
      <div className="flex items-center gap-2">
        <ThemeToggle />
        {session ? (
          <UserMenu
            name={session.user.name ?? session.user.email ?? "You"}
            email={session.user.email ?? ""}
            image={session.user.image ?? ""}
            total={await totalLinks(session.user.id)}
          />
        ) : (
          <SigninDialog providers={providerIds} />
        )}
      </div>
    </header>
  );
}
