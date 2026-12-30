declare module "*?url" {
  const address: string;
  export default address;
}

interface ImportMeta {
  glob(pattern: string): Record<string, () => Promise<unknown>>;
  glob<T>(pattern: string, options: { query: string; import: string; eager: true }): Record<string, T>;
  env: { MODE: string };
}

declare module "*?raw" {
  const source: string;
  export default source;
}
declare module "*?plain" {
  const source: string;
  export default source;
}

declare module "*.webp" {
  const address: string;
  export default address;
}

declare module "*.svg" {
  const address: string;
  export default address;
}
