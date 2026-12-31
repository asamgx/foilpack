import type { CardContent, PackDesign, RevealOptions, StageCardHandle, StageCardOptions, StageOptions, Theme } from "@asamgx/foilpack";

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
  /** How its cards are shown when the pack opens, if not simply laid out. `run` is exported by its `theme.ts` under `name`. */
  opening?: {
    name: string;
    label: string;
    what: string;
    run(cards: readonly StageCardHandle[], options: { contents: readonly (CardContent | undefined)[] } & Pick<RevealOptions, "signal" | "end">): Promise<boolean>;
  };
  /** The size and shape of its cards, if not the usual 5 to 7. */
  stage?: Pick<StageOptions, "cardAspect" | "cardWidth">;
  /** Its web font, from `fonts/`. */
  font: string;
}
