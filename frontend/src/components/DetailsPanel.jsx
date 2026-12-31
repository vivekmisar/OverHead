import { useEffect, useRef } from "react";
import { airlineName } from "../lib/airlines.js";
import {
  climb,
  direction,
  duration,
  feet,
  kilometres,
  kmPerHour,
  knots,
  metres,
} from "../lib/format.js";
import { pathLengthMeters, toVector } from "../lib/geo.js";

const PATH_MESSAGES = {
  loading: "Loading flight path…",
  none: "No flight path is available for this aircraft.",
  limited: "You've opened a lot of flight paths. Try again in a few minutes.",
  failed: "The flight path couldn't be loaded.",
};

function Figure({ label, value, detail }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-0.5 text-2xl font-medium tracking-tight tabular-nums">
        {value ?? "Unknown"}
      </dd>
      {detail && <dd className="text-sm text-muted tabular-nums">{detail}</dd>}
    </div>
  );
}

function PathSummary({ path }) {
  if (path?.status !== "ready") {
    return <p className="text-muted">{PATH_MESSAGES[path?.status ?? "loading"]}</p>;
  }

  const distance = pathLengthMeters(
    path.points.map((p) => toVector(p.latitude, p.longitude))
  );

  return (
    <p>
      Tracked for {kilometres(distance)} over{" "}
      {duration(Date.now() / 1000 - path.startTime)}
    </p>
  );
}

export function DetailsPanel({ open, aircraft, details, path, lost, onClose }) {
  const panel = useRef(null);
  const icao24 = aircraft?.icao24;

  // Move keyboard and screen reader users to the panel when it opens.
  useEffect(() => {
    if (open) panel.current.focus({ preventScroll: true });
  }, [open, icao24]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    addEventListener("keydown", onKeyDown);
    return () => removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const { callsign, altitude, speed, track } = aircraft ?? {};
  const known = (value) => value !== null && value !== undefined;
  const airline = airlineName(callsign);
  const verticalRate = details?.verticalRateMetersPerSecond;

  return (
    <section
      ref={panel}
      tabIndex={-1}
      inert={!open}
      aria-label="Aircraft details"
      data-open={open}
      className="details-panel pointer-events-auto overflow-y-auto overscroll-contain border-line bg-paper outline-none"
    >
      {aircraft && (
        <div className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className="text-3xl font-semibold tracking-tight">
                {callsign ?? "No callsign"}
              </h2>
              {airline && <p className="mt-0.5">{airline}</p>}
              {details?.originCountry && (
                <p className="text-sm text-muted">
                  Registered in {details.originCountry}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close details"
              className="-mt-1 -mr-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-ink"
            >
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>

          {lost && (
            <p role="status" className="mt-4 text-sm">
              This aircraft has stopped reporting. These are its last known
              details.
            </p>
          )}

          <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-line pt-5">
            <Figure
              label="Altitude"
              value={known(altitude) ? metres(altitude) : null}
              detail={known(altitude) ? feet(altitude) : null}
            />
            <Figure
              label="Ground speed"
              value={known(speed) ? kmPerHour(speed) : null}
              detail={known(speed) ? knots(speed) : null}
            />
            <Figure
              label="Heading"
              value={known(track) ? direction(track) : null}
              detail={known(track) ? `${Math.round(track) % 360}°` : null}
            />
            <Figure
              label="Vertical speed"
              value={
                known(verticalRate) ? `${Math.abs(verticalRate).toFixed(1)} m/s` : null
              }
              detail={known(verticalRate) ? climb(verticalRate) : null}
            />
          </dl>

          <div className="mt-5 border-t border-line pt-5">
            <h3 className="mb-1 text-sm text-muted">Flight path</h3>
            <PathSummary path={path} />
          </div>

          <p className="mt-5 border-t border-line pt-4 text-sm text-muted">
            Aircraft ID {icao24?.toUpperCase()}
            {details?.squawk && <>, squawk code {details.squawk}</>}
          </p>
        </div>
      )}
    </section>
  );
}
