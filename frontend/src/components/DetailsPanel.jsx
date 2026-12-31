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
import { Figure } from "./Figure.jsx";
import { SidePanel } from "./SidePanel.jsx";

const PATH_MESSAGES = {
  loading: "Loading flight path…",
  none: "No flight path is available for this aircraft.",
  limited: "You've opened a lot of flight paths. Try again in a few minutes.",
  failed: "The flight path couldn't be loaded.",
};

const known = (value) => value !== null && value !== undefined;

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

function Details({ aircraft, details, path, lost }) {
  const { icao24, callsign, airline, country, altitude, speed, track } = aircraft;
  const verticalRate = details?.verticalRateMetersPerSecond;

  return (
    <>
      <div className="pr-10">
        <h2 className="text-3xl font-semibold tracking-tight">
          {callsign ?? "No callsign"}
        </h2>
        {airline && <p className="mt-0.5">{airline}</p>}
        {country && (
          <p className="text-sm text-muted">Registered in {country}</p>
        )}
      </div>

      {lost && (
        <p role="status" className="mt-4 text-sm">
          This aircraft has stopped reporting. These are its last known details.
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
        Aircraft ID {icao24.toUpperCase()}
        {details?.squawk && <>, squawk code {details.squawk}</>}
      </p>
    </>
  );
}

export function DetailsPanel({ open, aircraft, details, path, lost, onClose }) {
  return (
    <SidePanel
      open={open}
      label="Aircraft details"
      contentKey={aircraft?.icao24}
      onClose={onClose}
    >
      {aircraft && (
        <Details aircraft={aircraft} details={details} path={path} lost={lost} />
      )}
    </SidePanel>
  );
}
