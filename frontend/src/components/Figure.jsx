export function Figure({ label, value, detail }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-0.5 text-2xl font-medium tracking-tight tabular-nums">
        {value ?? "Unknown"}
      </dd>
      {detail && <dd className="text-sm text-muted tabular-nums">{detail}</dd>}
    </div>
  );
}
