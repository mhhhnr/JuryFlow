import PageHeader from "./PageHeader";

type ComingSoonProps = {
  title: string;
  description: string;
  phase: string;
};

// Placeholder used for screens that are built in later phases.
// Every route exists from day one so navigation never leads to a 404.
export default function ComingSoon({
  title,
  description,
  phase,
}: ComingSoonProps) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <div className="rounded-2xl border border-dashed border-pink-deep bg-white p-10 text-center">
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-slate-500">
          Coming in {phase}
        </p>
        <p className="mt-3 text-sm text-slate-600">
          The page and its navigation are ready. The content connects to real
          data once the backend for this part is in place.
        </p>
      </div>
    </>
  );
}
