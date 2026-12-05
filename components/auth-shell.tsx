import { Logo } from "@/components/logo";

export function AuthShell({ title, intro, children, aside }: { title: string; intro: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <main className="flex flex-col px-6 py-6 sm:px-12">
        <Logo />
        <div className="mx-auto my-auto w-full max-w-sm py-12">
          <h1 className="text-page font-extrabold">{title}</h1>
          <p className="mt-2 mb-8 text-read text-slate">{intro}</p>
          {children}
        </div>
      </main>
      <aside className="glow relative hidden overflow-hidden bg-mint/60 lg:flex lg:items-center lg:justify-center lg:p-12">
        {aside ?? (
          <div className="max-w-md">
            <p className="text-hero font-extrabold">Your resume. Your matches. Nobody else&apos;s.</p>
            <p className="mt-6 text-read text-slate">Each account is separate. What you upload is only shown to you and to the portal&apos;s administrators.</p>
          </div>
        )}
      </aside>
    </div>
  );
}
