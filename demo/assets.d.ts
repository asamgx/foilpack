declare module "*?url" {
  const address: string;
  export default address;
}

interface ImportMeta {
  glob(pattern: string): Record<string, () => Promise<unknown>>;
}

declare module "*?raw" {
  const source: string;
  export default source;
}
