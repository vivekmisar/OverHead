import { Component, lazy, Suspense } from "react";
import { AltitudeKey } from "./components/AltitudeKey.jsx";
import { LiveStatus } from "./components/LiveStatus.jsx";
import { ThemeButton } from "./components/ThemeButton.jsx";
import { useAircraft } from "./hooks/useAircraft.js";
import { useTheme } from "./hooks/useTheme.js";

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

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const { data, failed } = useAircraft();

  return (
    <main className="relative h-dvh overflow-hidden">
      <div className="absolute inset-0">
        <GlobeBoundary>
          <Suspense fallback={null}>
            <Globe data={data} theme={theme} />
          </Suspense>
        </GlobeBoundary>
      </div>

      {/* Lets drags pass through to the globe; buttons turn clicks back on. */}
      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-5 sm:p-8">
        <header className="flex items-center justify-between">
          <h1 className="-mx-3 rounded-full bg-paper/85 px-3 py-1.5 text-xl font-semibold tracking-tight">Overhead</h1>
          <ThemeButton theme={theme} onToggle={toggleTheme} />
        </header>

        <footer className="flex items-end justify-between gap-6">
          <LiveStatus data={data} failed={failed} />
          <AltitudeKey />
        </footer>
      </div>
    </main>
  );
}
