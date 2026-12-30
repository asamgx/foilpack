import type { PackDesign, StageCardOptions, Theme } from "@asamgx/foilpack";

/** A complete pack with its cards. */
export interface Design {
  label: string;
  /** What it is, in a sentence or two. */
  from: string;
  theme: Theme;
  /** The pack, without its words. */
  design: PackDesign;
  /** The pack's words. */
  words: Pick<PackDesign, "title" | "kicker" | "edition" | "smallPrint" | "note">;
  deck: Pick<StageCardOptions, "content" | "art" | "artMask">[];
  /** The address of every picture it uses, by file name. */
  files?: Record<string, string>;
  /** Its web font, from `fonts/`. */
  font: string;
}
