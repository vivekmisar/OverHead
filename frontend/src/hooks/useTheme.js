import { useEffect, useState } from "react";

// index.html sets the starting theme before React loads.
export function useTheme() {
  const [theme, setTheme] = useState(
    () => document.documentElement.dataset.theme
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);

    try {
      localStorage.setItem("theme", next);
    } catch {
      // Storage can be blocked; the theme then lasts until the page closes.
    }
  }

  return { theme, toggleTheme };
}
