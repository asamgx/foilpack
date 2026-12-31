import type { Design } from "./design";
import { look as eleven } from "./eleven";
import { look as longwave } from "./longwave";
import { look as machines } from "./machines";
import { look as orbit } from "./orbit";
import { look as relics } from "./relics";
import { look as tidehorn } from "./tidehorn";

export type { Design } from "./design";

/** Every ready-made design. The website and the playground both show this list. */
export const DESIGNS: Design[] = [tidehorn, relics, machines, eleven, longwave, orbit];
