import { LinkCard } from "~/components/links/link-card";
import { LinkForm } from "~/components/links/link-form";
import { listLinks } from "~/server/links";
import { baseUrl, getOwner } from "~/server/visitor";

const ERRORS: Record<string, string> = {
  OAuthAccountNotLinked:
    "This email already has an account. Sign in the way you did the first time.",
  Verification: "This sign-in link was used already, or its time is over.",
};

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  const { error } = await searchParams;
  const owner = await getOwner();
  const links = await listLinks(owner);
  const signedIn = Boolean(owner.userId);

  return (
    <div className="mx-auto flex max-w-md flex-col gap-4">
      <div className="my-10 space-y-2 text-center">
        <h1 className="text-balance text-3xl font-bold sm:text-4xl">
          Short links, made simple
        </h1>
        <p className="text-lg text-muted-foreground">
          Paste a long address. Share the short one.
        </p>
      </div>
      {error && (
        <p role="alert" className="rounded-lg border border-destructive p-3">
          {ERRORS[String(error)] ??
            "Signing in did not work. Please try again."}
        </p>
      )}
      <LinkForm signedIn={signedIn} />
      <ul className="flex flex-col gap-2" aria-label="Your links">
        {links.map((link) => (
          <li key={link.slug}>
            <LinkCard link={link} baseUrl={baseUrl()} signedIn={signedIn} />
          </li>
        ))}
      </ul>
      {links.length === 0 && (
        <p className="py-10 text-center text-sm text-muted-foreground">
          You have no links yet.
        </p>
      )}
      {!signedIn && links.length > 0 && (
        <p className="px-4 text-xs text-muted-foreground">
          Links made without an account stop after 24 hours. Sign in to keep and
          edit them.
        </p>
      )}
    </div>
  );
}
