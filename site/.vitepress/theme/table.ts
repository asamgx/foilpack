import { fan, flip, mountStage, present, reveal, rise, stack, type StageHandle } from "@asamgx/foilpack/core";
import { SETS } from "./sets";

export const TEAR = "Drag across the top. Don’t be gentle.";
const PICK = "Pick a card, any card";

/** The front page's packs. Each new one is from the other set. */
export function table(host: HTMLElement, say: (hint: string, opened: boolean) => void) {
  let turn = -1;
  let shown = -1;
  let gone = false;
  let stage: StageHandle | undefined;
  const toHand = (on: StageHandle, stagger?: number) => fan(on.cards, { y: 0.12, ...(stagger === undefined ? null : { stagger }) });

  async function next() {
    const mine = ++turn;
    const set = SETS[mine % SETS.length];
    shown = -1;
    say(TEAR, false);
    await set.loadPack();
    if (gone || mine !== turn) return;
    stage?.destroy();

    const now = (stage = mountStage(host, {
      theme: set.theme,
      design: set.design,
      fit: 0.72,
      label: `Open the ${set.design.title} pack`,
      scheme: "dark",
      onOpen: async () => {
        await dealt;
        if (stage !== now) return;
        await rise(now.cards);
        await toHand(now);
        if (stage !== now) return;
        say(PICK, true);
        void SETS[(mine + 1) % SETS.length].loadPack();
      },
    }));

    const dealt = set.loadCards().then(() => {
      if (stage !== now || gone) return;
      set.cards.forEach((content, i) => {
        const card = now.addCard({ content, interactive: true });
        const button = document.createElement("button");
        button.type = "button";
        button.className = "pick";
        button.setAttribute("aria-label", `${content.title}, ${content.rarity}`);
        button.addEventListener("click", () => {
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
    });
  }

  const putBack = (e: MouseEvent) => {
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
