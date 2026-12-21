import Link from "next/link";

export function SiteHeader({ source }: { source?: string }) {
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8">
        <Link href="/" className="text-base font-semibold text-ink-950">Credit Health Coach</Link>
        <div className="flex items-center gap-4 text-sm text-ink-600">
          <span className="hidden sm:inline">Assessment project for Sure</span>
          {source ? <span className="rounded-full bg-surface-soft px-3 py-1 text-xs">{source}</span> : null}
          <a href="#privacy" className="hover:text-brand">Privacy</a>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-line px-5 py-6 text-center text-xs leading-5 text-ink-600 sm:px-8">
      Independent assessment project. Not an official Sure product. Figures are estimates, not lender quotes.
    </footer>
  );
}

export function EstimateLabel({ children = "Estimated" }: { children?: React.ReactNode }) {
  return <span className="inline-flex items-center rounded-full bg-brand-soft px-2.5 py-1 text-xs font-medium text-brand">{children}</span>;
}

export function SectionHeading({ eyebrow, title, description }: { eyebrow?: string; title: string; description?: string }) {
  return (
    <div className="mb-5">
      {eyebrow ? <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-500">{eyebrow}</p> : null}
      <h2 className="text-2xl font-semibold leading-tight text-ink-950">{title}</h2>
      {description ? <p className="mt-2 max-w-2xl text-sm text-ink-600">{description}</p> : null}
    </div>
  );
}
