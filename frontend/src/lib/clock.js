const startedAt = Date.now();

// Seconds since the page loaded. Small numbers keep full precision on the GPU.
export function clockSeconds() {
  return (Date.now() - startedAt) / 1000;
}
