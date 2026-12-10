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
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <p className="font-medium text-slate-700">This screen is planned for {phase}.</p>
        <p className="mt-1 text-sm text-slate-500">
          The route and navigation are ready; the content connects to real data
          once the backend is in place.
        </p>
      </div>
    </>
  );
}
