import { Component, lazy, Suspense, useCallback, useMemo, useState } from "react";
import { DetailsPanel } from "./components/DetailsPanel.jsx";
import { ExploreButton } from "./components/ExploreButton.jsx";
import { ExplorePanel } from "./components/ExplorePanel.jsx";
import { LiveStatus } from "./components/LiveStatus.jsx";
import { SearchBox } from "./components/SearchBox.jsx";
import { ThemeButton } from "./components/ThemeButton.jsx";
import { useAircraft } from "./hooks/useAircraft.js";
import { useSelectedAircraft } from "./hooks/useSelectedAircraft.js";
import { useTheme } from "./hooks/useTheme.js";
import { useViewport } from "./hooks/useViewport.js";
import { countFilters, filterAircraft, NO_FILTERS } from "./lib/aircraft.js";

// The 3D code is the largest download, so the page appears without it first.
const Globe = lazy(() => import("./globe/Globe.jsx"));

// Some browsers can't draw 3D. Show a message instead of a blank page.
class GlobeBoundary extends Component {
  state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  render() {
    if (!this.state.broken) return this.props.children;

    return (
      <p className="grid h-full place-items-center px-8 text-center text-muted">
        The globe couldn't start. Check that WebGL is turned on in your
        browser, then reload the page.
      </p>
    );
  }
}

const NONE = [];

// How much of the page a side panel covers. Matches index.css.
const PANEL_WIDTH = 376;
const SHEET_HEIGHT = 0.46;

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const { data, failed } = useAircraft();
  const { wide, height } = useViewport();
  const [selectedId, setSelectedId] = useState(null);
  const { aircraft, details, path, lost } = useSelectedAircraft(selectedId, data);

  const [exploring, setExploring] = useState(false);
  const [filters, setFilters] = useState(NO_FILTERS);

  // An aircraft's details cover the explore panel, which returns afterwards.
  const showDetails = selectedId !== null;
  const showExplore = exploring && !showDetails;
  const open = showDetails || showExplore;
  const closeDetails = useCallback(() => setSelectedId(null), []);
  const closeExplore = useCallback(() => setExploring(false), []);

  const all = data?.aircraft ?? NONE;
  const matching = useMemo(() => filterAircraft(all, filters), [all, filters]);

  // Always draw the selected aircraft, even if the filters leave it out.
  const visible = useMemo(() => {
    if (!data) return null;
    if (!selectedId || matching.some((a) => a.icao24 === selectedId)) return matching;
    const selected = all.find((a) => a.icao24 === selectedId);
    return selected ? [...matching, selected] : matching;
  }, [data, all, matching, selectedId]);

  const inset = useMemo(
    () => ({
      left: open && wide ? PANEL_WIDTH : 0,
      bottom: open && !wide ? height * SHEET_HEIGHT : 0,
    }),
    [open, wide, height]
  );

  return (
    <main className="relative h-dvh overflow-hidden">
      <div className="absolute inset-0">
        <GlobeBoundary>
          <Suspense fallback={null}>
            <Globe
              aircraft={visible}
              selectedId={selectedId}
              path={path?.status === "ready" ? path.points : null}
              inset={inset}
              onSelect={setSelectedId}
            />
          </Suspense>
        </GlobeBoundary>
      </div>

      {/* Lets drags pass through to the globe; buttons turn clicks back on. */}
      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-5 sm:p-8">
        <header className="flex flex-wrap items-center gap-3">
          <h1 className="mr-auto -ml-3 rounded-full bg-paper/95 px-3 py-1.5 text-xl font-semibold tracking-tight">Overhead</h1>
          {/* On phones an open panel leaves no room for the search box. */}
          {(wide || !open) && (
            <div className="order-last basis-full sm:order-none sm:basis-72">
              <SearchBox aircraft={all} onSelect={setSelectedId} />
            </div>
          )}
          <ExploreButton
            open={showExplore}
            filterCount={countFilters(filters)}
            onClick={() => {
              setSelectedId(null);
              setExploring(!showExplore);
            }}
          />
          <ThemeButton theme={theme} onToggle={toggleTheme} />
        </header>

        <footer
          inert={open}
          className={`flex transition-opacity duration-300 ${open ? "opacity-0" : ""}`}
        >
          <LiveStatus
            data={data}
            failed={failed}
            matching={matching.length}
            filtered={countFilters(filters) > 0}
          />
        </footer>
      </div>

      <ExplorePanel
        open={showExplore}
        all={all}
        matching={matching}
        filters={filters}
        onFilter={setFilters}
        onSelect={setSelectedId}
        onClose={closeExplore}
      />
      <DetailsPanel
        open={showDetails}
        aircraft={aircraft}
        details={details}
        path={path}
        lost={lost}
        onClose={closeDetails}
      />
    </main>
  );
}
