import type { Design } from "../designs";
import type { MoveOptions, PackDesign, StageCardOptions, StageOptions, Theme } from "@asamgx/foilpack";

export type Card = Pick<StageCardOptions, "content" | "art" | "artMask">;
export type Look = {
  label: string;
  theme?: Theme;
  cards: Theme;
  design?: Partial<PackDesign>;
  from: string;
  deck?: Card[];
  words?: Pick<PackDesign, "title" | "kicker" | "edition" | "smallPrint" | "note">;
  files?: Record<string, string>;
  page?: string;
  stage?: Partial<StageOptions>;
  card?: Partial<StageCardOptions>;
  rise?: { height?: number; stagger?: number };
  turn?: MoveOptions;
  opening?: Design["opening"];
};
