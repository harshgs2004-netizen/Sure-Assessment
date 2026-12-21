const links = [
  ["snapshot", "Snapshot"],
  ["plan", "Your plan"],
  ["score-value", "Score value"],
  ["findings", "Findings"],
  ["simulator", "Simulator"],
  ["foir", "Eligibility"],
  ["reprice", "Reprice"],
  ["progress", "Progress"],
] as const;

export function SectionNav({ showReprice }: { showReprice: boolean }) {
  const visible = links.filter(([id]) => showReprice || id !== "reprice");
  return (
    <nav aria-label="Dashboard sections" className="sticky top-0 z-10 -mx-5 overflow-x-auto border-b border-line bg-white/95 px-5 backdrop-blur sm:mx-0 sm:rounded-card sm:border sm:px-3 lg:sticky lg:top-6 lg:block lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
      <p className="sr-only">Jump to</p>
      <div className="flex w-max gap-1 py-2 lg:w-full lg:flex-col lg:rounded-card lg:border lg:border-line lg:bg-white lg:p-2">
        {visible.map(([id, label]) => <a key={id} href={`#${id}`} className="rounded-control px-3 py-2 text-sm text-ink-600 hover:bg-surface-soft hover:text-ink-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">{label}</a>)}
      </div>
    </nav>
  );
}
