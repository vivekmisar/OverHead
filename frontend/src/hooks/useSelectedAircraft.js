import { useEffect, useState } from "react";

// A path that ended long ago belongs to an earlier flight.
const MAX_PATH_GAP_SECONDS = 30 * 60;

function findAircraft(data, icao24) {
  const row = data?.rows.find((r) => r[0] === icao24);
  if (!row) return null;

  return {
    icao24,
    callsign: row[1],
    altitude: row[4],
    speed: row[5],
    track: row[6],
    seenAt: data.receivedAt - data.ageSeconds - row[7],
  };
}

async function getJson(url, signal) {
  const response = await fetch(url, { signal });
  if (response.ok) return response.json();

  const error = new Error(`HTTP ${response.status}`);
  error.status = response.status;
  throw error;
}

// Everything the panel needs. Position data is already on the page, so the
// panel can open at once; the extra details and flight path follow.
export function useSelectedAircraft(selectedId, data) {
  // Holds on to the last aircraft, so the panel isn't blank while it closes
  // or if the aircraft drops out of the data.
  const [aircraft, setAircraft] = useState(null);
  const [details, setDetails] = useState(null);
  const [path, setPath] = useState(null);

  const current = selectedId ? findAircraft(data, selectedId) : null;
  if (current && (aircraft?.icao24 !== selectedId || aircraft.seenAt !== current.seenAt)) {
    setAircraft(current);
  }

  // Refreshed with every update, for the climb rate.
  useEffect(() => {
    if (!selectedId) return undefined;
    const controller = new AbortController();

    getJson(`/api/aircraft/${selectedId}`, controller.signal)
      .then((body) => setDetails(body.aircraft))
      .catch(() => {}); // the panel works without these

    return () => controller.abort();
  }, [selectedId, data]);

  // Fetched once per selection, because each new path costs credits.
  useEffect(() => {
    if (!selectedId) return undefined;
    const controller = new AbortController();
    setPath({ icao24: selectedId, status: "loading" });

    getJson(`/api/aircraft/${selectedId}/track`, controller.signal)
      .then((body) => {
        const old = Date.now() / 1000 - body.endTime > MAX_PATH_GAP_SECONDS;
        setPath({
          icao24: selectedId,
          status: old ? "none" : "ready",
          startTime: body.startTime,
          points: body.path,
        });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        const status =
          { 404: "none", 429: "limited" }[error.status] ?? "failed";
        setPath({ icao24: selectedId, status });
      });

    return () => controller.abort();
  }, [selectedId]);

  // Never mix one aircraft's details with another's.
  const id = aircraft?.icao24;
  return {
    aircraft,
    lost: Boolean(selectedId && data && !current),
    details: details?.icao24 === id ? details : null,
    path: path?.icao24 === id ? path : null,
  };
}
