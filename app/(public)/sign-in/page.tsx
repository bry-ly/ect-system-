import Image from "next/image";
import SignInForm from "./sign-in-form";

// Next.js 16: searchParams is async.
export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const redirectTo =
    typeof params.redirect === "string" && params.redirect.startsWith("/")
      ? params.redirect
      : "/";

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-8">
      <Image
        src="/ECT-LOGO.png"
        alt="ECT Department logo"
        width={457}
        height={546}
        priority
        className="h-auto w-24"
      />
      <div className="flex max-w-sm flex-col gap-2 text-center">
        <span className="text-muted-foreground text-xs uppercase tracking-[0.2em]">
          ECT System
        </span>
        <h1 className="text-2xl font-semibold">Sign in</h1>
        <p className="text-muted-foreground text-sm">
          Students and faculty sign in with Google. Students will be asked to
          confirm their student number and section on first login.
        </p>
      </div>
      <SignInForm redirectTo={redirectTo} />
    </main>
  );
}
