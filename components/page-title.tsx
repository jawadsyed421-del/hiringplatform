export function PageTitle({ title, intro, children }: { title: string; intro?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-page font-extrabold">{title}</h1>
        {intro && <p className="mt-2 max-w-2xl text-read text-slate">{intro}</p>}
      </div>
      {children}
    </div>
  );
}
