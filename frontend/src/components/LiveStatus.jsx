import { useEffect, useState } from "react";
import { clockSeconds } from "../globe/planeData.js";

function describeAge(seconds) {
  if (seconds < 60) return `${Math.round(seconds)} seconds ago`;
  const minutes = Math.round(seconds / 60);
  return minutes === 1 ? "1 minute ago" : `${minutes} minutes ago`;
}

export function LiveStatus({ data, failed }) {
  const [now, setNow] = useState(clockSeconds);

  useEffect(() => {
    const timer = setInterval(() => setNow(clockSeconds()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (!data) {
    return (
      <p className="-m-3 rounded-2xl bg-paper/95 p-3 text-muted">
        {failed
          ? "Flight data isn't available yet. Trying again shortly."
          : "Finding aircraft…"}
      </p>
    );
  }

  const age = Math.max(0, now - data.receivedAt) + data.ageSeconds;

  return (
    <div className="-m-3 rounded-2xl bg-paper/95 p-3">
      <p className="text-4xl font-medium tracking-tight tabular-nums sm:text-5xl">
        {data.count.toLocaleString("en")}
      </p>
      <p className="mt-1">aircraft in the air</p>
      <p className="mt-1 text-sm text-muted tabular-nums">
        {failed || data.stale ? "Updates delayed, last one" : "Updated"}{" "}
        {describeAge(age)}
      </p>
    </div>
  );
}
