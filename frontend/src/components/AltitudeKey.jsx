export function AltitudeKey() {
  return (
    <div className="-m-3 box-content w-32 shrink-0 rounded-2xl bg-paper/85 p-3 text-sm text-muted sm:w-44">
      <p>Altitude</p>
      <div className="my-1.5 h-1.5 rounded-full bg-linear-to-r from-low to-high" />
      <p className="flex justify-between tabular-nums">
        <span>0</span>
        <span>12 km+</span>
      </p>
    </div>
  );
}
