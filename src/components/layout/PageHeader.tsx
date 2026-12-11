type PageHeaderProps = {
  title: string;
  description?: string;
  // Small uppercase line above the title, for example "01 / Overview"
  label?: string;
};

export default function PageHeader({ title, description, label }: PageHeaderProps) {
  return (
    <div className="mb-10 border-b border-line pb-8">
      {label && (
        <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.18em] text-slate-500">
          {label}
        </p>
      )}
      <h1 className="text-3xl font-light tracking-tight text-ink md:text-4xl">
        {title}
      </h1>
      {description && (
        <p className="mt-3 max-w-xl text-slate-600">{description}</p>
      )}
    </div>
  );
}
