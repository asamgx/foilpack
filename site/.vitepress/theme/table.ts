import { RARITIES, fan, flip, mountStage, present, reveal, revealAll, stack, type StageCard, type StageHandle } from "@asamgx/foilpack/core";
import { DESIGNS, type Design } from "../../../designs";
import { loadFont, loadPicture } from "./pictures";

export const TEAR = "Drag across the top. Don’t be gentle.";
const PICK = "Pick a card, any card";
const SKIP = "Tap to skip ahead";
const PATIENCE = 500;
const PACE = { rare: { hold: 300, stay: 500 }, epic: { hold: 450, stay: 650 }, legendary: { hold: 800, stay: 1100 } };

const load = ({ art, artMask }: { art?: unknown; artMask?: unknown }) => Promise.all([art, artMask].map((p) => (typeof p === "string" ? loadPicture(p) : undefined)));
const START = DESIGNS.findIndex((d) => d.label === "Relics");

/** The front page's packs, one design after another. */
export function table(host: HTMLElement, say: (hint: string, opened: boolean, design: string) => void) {
  const at = (n: number): Design => DESIGNS[n % DESIGNS.length];
  let turn = START - 1;
  let shown = -1;
  let gone = false;
  let stage: StageHandle | undefined;
  let showing: AbortController | undefined;
  const toHand = (on: StageHandle, stagger?: number) => fan(on.cards, { y: 0.12, ...(stagger === undefined ? null : { stagger }) });

  async function next() {
    const mine = ++turn;
    const set = at(mine);
    const cards = [...set.deck].sort((a, b) => RARITIES.indexOf(a.content!.rarity!) - RARITIES.indexOf(b.content!.rarity!));
    shown = -1;
    say(TEAR, false, set.label);
    let late = false;
    const ready = Promise.all([load(set.design), loadFont(set.font)]);
    await Promise.race([ready, new Promise<void>((r) => setTimeout(() => r(void (late = true)), PATIENCE))]);
    if (gone || mine !== turn) return;
    stage?.destroy();

    const now = (stage = mountStage(host, {
      ...set.stage,
      theme: set.theme,
      design: { ...set.words, ...set.design },
      fit: 0.72,
      label: `Open the ${set.label} pack`,
      scheme: "dark",
      onOpen: async () => {
        deal();
        const skip = (showing = new AbortController());
        say(SKIP, false, set.label);
        const how = { signal: skip.signal, end: () => toHand(now) };
        const done = await (set.opening?.run(now.cards, { contents: cards.map((c) => c.content), ...how }) ?? revealAll(now.cards, { byRarity: PACE, ...how }));
        if (showing === skip) showing = undefined;
        if (!done || stage !== now) return;
        say(PICK, true, at(turn).label);
        void load(at(mine + 1).design);
      },
    }));

    const dealt: StageCard[] = [];
    const deal = () => {
      if (dealt.length || stage !== now || gone) return;
      cards.forEach(({ content = {}, art, artMask }, i) => {
        const card = now.addCard({ content, art, artMask, interactive: true });
        dealt.push(card);
        const button = document.createElement("button");
        button.type = "button";
        button.className = "pick";
        button.setAttribute("aria-label", `${content.title}, ${content.rarity}`);
        button.addEventListener("click", () => {
          if (showing) return;
          if (shown === i) return void flip(card);
          if (shown >= 0) void toHand(now, 0);
          shown = i;
          say(`${content.title}. Press it again to turn it over`, true, set.label);
          void (content.rarity === "rare" ? present(card) : reveal(card));
        });
        card.overlay.style.backfaceVisibility = "visible";
        card.overlay.append(button);
      });
      stack(now.cards);
    };

    await ready;
    if (stage !== now || gone) return;
    if (late) now.update({ theme: { ...set.theme, pack: { ...set.theme.pack } } });
    await Promise.all(cards.map(load));
    deal();
  }

  const putBack = (e: MouseEvent) => {
    if (showing) return showing.abort();
    if (!stage || shown < 0 || (e.target as Element).closest(".pick")) return;
    shown = -1;
    say(PICK, true, at(turn).label);
    void toHand(stage, 0);
  };
  host.addEventListener("click", putBack);
  void next();

  return {
    next: () => void next(),
    destroy() {
      gone = true;
      host.removeEventListener("click", putBack);
      stage?.destroy();
    },
  };
}
