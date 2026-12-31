import { useEffect, useState } from "react";

const read = () => ({ wide: innerWidth >= 768, height: innerHeight });

export function useViewport() {
  const [viewport, setViewport] = useState(read);

  useEffect(() => {
    const update = () => setViewport(read());
    addEventListener("resize", update);
    return () => removeEventListener("resize", update);
  }, []);

  return viewport;
}
