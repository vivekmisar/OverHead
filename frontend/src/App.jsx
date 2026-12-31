import { Component, lazy, Suspense, useCallback, useMemo, useState } from "react";
import { DetailsPanel } from "./components/DetailsPanel.jsx";
import { LiveStatus } from "./components/LiveStatus.jsx";
import { ThemeButton } from "./components/ThemeButton.jsx";
import { useAircraft } from "./hooks/useAircraft.js";
import { useSelectedAircraft } from "./hooks/useSelectedAircraft.js";
import { useTheme } from "./hooks/useTheme.js";
import { useViewport } from "./hooks/useViewport.js";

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

// How much of the page the details panel covers. Matches index.css.
const PANEL_WIDTH = 376;
const SHEET_HEIGHT = 0.46;

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const { data, failed } = useAircraft();
  const { wide, height } = useViewport();
  const [selectedId, setSelectedId] = useState(null);
  const { aircraft, details, path, lost } = useSelectedAircraft(selectedId, data);

  const open = selectedId !== null;
  const close = useCallback(() => setSelectedId(null), []);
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
              data={data}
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
        <header className="flex items-center justify-between">
          <h1 className="-mx-3 rounded-full bg-paper/95 px-3 py-1.5 text-xl font-semibold tracking-tight">Overhead</h1>
          <ThemeButton theme={theme} onToggle={toggleTheme} />
        </header>

        <footer
          inert={open}
          className={`flex transition-opacity duration-300 ${open ? "opacity-0" : ""}`}
        >
          <LiveStatus data={data} failed={failed} />
        </footer>
      </div>

      <DetailsPanel
        open={open}
        aircraft={aircraft}
        details={details}
        path={path}
        lost={lost}
        onClose={close}
      />
    </main>
  );
}
