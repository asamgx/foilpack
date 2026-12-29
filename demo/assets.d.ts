// Files that Vite turns into addresses.
declare module "*?url" {
  const address: string;
  export default address;
}

// Vite's way of asking for files that may or may not be there.
interface ImportMeta {
  glob(pattern: string): Record<string, () => Promise<unknown>>;
}

declare module "*?raw" {
  const source: string;
  export default source;
}
