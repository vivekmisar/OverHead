import { useEffect, useState } from "react";
import { readAircraft } from "../lib/aircraft.js";
import { clockSeconds } from "../lib/clock.js";

const RETRY_SECONDS = 10;

// Keeps the latest aircraft positions, asking again when the server expects
// new data. Stops while the tab is hidden and catches up when it returns.
export function useAircraft() {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let timer = null;
    let dueAt = 0;
    let loading = false;

    function schedule(seconds) {
      dueAt = Date.now() + seconds * 1000;
      clearTimeout(timer);
      timer = setTimeout(load, seconds * 1000);
    }

    async function load() {
      if (document.hidden || loading) return;
      loading = true;
      let wait = RETRY_SECONDS;

      try {
        const response = await fetch("/api/aircraft/positions", {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const body = await response.json();
        const receivedAt = clockSeconds();
        setData({
          aircraft: readAircraft(body, receivedAt),
          ageSeconds: body.ageSeconds,
          stale: body.stale,
          receivedAt,
        });
        setFailed(false);
        wait = body.nextUpdateSeconds;
      } catch {
        if (controller.signal.aborted) return;
        setFailed(true);
      } finally {
        loading = false;
      }

      schedule(wait);
    }

    function onVisibilityChange() {
      if (!document.hidden && Date.now() >= dueAt) load();
    }

    load();
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      controller.abort();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  return { data, failed };
}
