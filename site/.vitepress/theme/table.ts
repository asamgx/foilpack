import { RARITIES, fan, flip, mountStage, present, reveal, revealAll, stack, type StageCard, type StageHandle } from "@asamgx/foilpack/core";
import { SETS, loadFonts, loadPictures } from "../../../designs";

export const TEAR = "Drag across the top. Don’t be gentle.";
const PICK = "Pick a card, any card";
const SKIP = "Tap to skip ahead";
const PATIENCE = 500;
const PACE = { rare: { hold: 300, stay: 500 }, epic: { hold: 450, stay: 650 }, legendary: { hold: 800, stay: 1100 } };

/** The front page's packs. Each new one is from the other set. */
export function table(host: HTMLElement, say: (hint: string, opened: boolean) => void) {
  let turn = -1;
  let shown = -1;
  let gone = false;
  let stage: StageHandle | undefined;
  let showing: AbortController | undefined;
  const toHand = (on: StageHandle, stagger?: number) => fan(on.cards, { y: 0.12, ...(stagger === undefined ? null : { stagger }) });

  async function next() {
    const mine = ++turn;
    const set = SETS[mine % SETS.length];
    const cards = [...set.cards].sort((a, b) => RARITIES.indexOf(a.content.rarity!) - RARITIES.indexOf(b.content.rarity!));
    shown = -1;
    say(TEAR, false);
    let late = false;
    const ready = Promise.all([loadPictures(set.pictures), loadFonts(set.fonts)]);
    await Promise.race([ready, new Promise<void>((r) => setTimeout(() => r(void (late = true)), PATIENCE))]);
    if (gone || mine !== turn) return;
    stage?.destroy();

    const now = (stage = mountStage(host, {
      theme: set.theme,
      design: set.design,
      fit: 0.72,
      label: `Open the ${set.design.title} pack`,
      scheme: "dark",
      onOpen: async () => {
        deal();
        const skip = (showing = new AbortController());
        say(SKIP, false);
        const done = await revealAll(now.cards, { byRarity: PACE, signal: skip.signal, end: () => toHand(now) });
        if (showing === skip) showing = undefined;
        if (!done || stage !== now) return;
        say(PICK, true);
        void loadPictures(SETS[(mine + 1) % SETS.length].pictures);
      },
    }));

    const dealt: StageCard[] = [];
    const deal = () => {
      if (dealt.length || stage !== now || gone) return;
      cards.forEach(({ content }, i) => {
        const card = now.addCard({ content, interactive: true });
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
          say(`${content.title}. Press it again to turn it over`, true);
          void (content.rarity === "rare" ? present(card) : reveal(card));
        });
        card.overlay.style.backfaceVisibility = "visible";
        card.overlay.append(button);
      });
      stack(now.cards);
    };

    await ready;
    if (stage !== now || gone) return;
    if (late) now.update({ design: { ...set.design, draw: (ctx, info) => set.design.draw!(ctx, info) } });
    await Promise.all(cards.map(async ({ pictures }, i) => {
      await loadPictures(pictures);
      if (stage === now && !gone) dealt[i]?.update({ theme: { ...set.theme } });
    }));
    deal();
  }

  const putBack = (e: MouseEvent) => {
    if (showing) return showing.abort();
    if (!stage || shown < 0 || (e.target as Element).closest(".pick")) return;
    shown = -1;
    say(PICK, true);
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
