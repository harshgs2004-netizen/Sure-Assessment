export default function HomePage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-20">
      <p className="text-sm text-ink-600">Assessment project for Sure</p>
      <h1 className="mt-4 max-w-3xl text-4xl font-semibold tracking-tight text-ink-950 sm:text-5xl">
        Improve your credit score. See what it could save.
      </h1>
      <p className="mt-6 max-w-2xl text-lg leading-8 text-ink-600">
        Credit Health Coach turns a credit report into a short action plan and an estimate of its home loan value.
      </p>
      <a className="mt-8 inline-flex min-h-11 items-center rounded-control bg-brand px-5 font-medium text-white hover:bg-brand-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand" href="/start">
        Try a sample profile
      </a>
      <p className="mt-16 border-t border-line pt-5 text-xs text-ink-600">
        Independent assessment project. Not an official Sure product. Figures are estimates, not lender quotes.
      </p>
    </main>
  );
}
