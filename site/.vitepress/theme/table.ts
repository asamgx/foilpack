import { fan, flagship, flip, mountStage, present, reveal, rise, stack } from "@asamgx/foilpack/core";
import { CARDS, MARK } from "./styles";

const TEAR = "Drag across the top of the pack to tear it";

/** The front page's pack: seven cards, one in each built-in style. */
export function table(host: HTMLElement, say: (hint: string, opened: boolean) => void) {
  let shown = -1;
  const toHand = (stagger?: number) => fan(stage.cards, { y: 0.12, ...(stagger === undefined ? null : { stagger }) });

  const stage = mountStage(host, {
    theme: flagship,
    fit: 0.72,
    label: "Open the foil pack",
    design: { title: "Seven Styles", kicker: "foilpack", edition: "2026", smallPrint: "One card in each built-in style", logo: MARK },
    onOpen: async () => {
      say("Seven cards, one in each built-in style", false);
      await rise(stage.cards);
      await toHand();
      say("Pick a card", true);
    },
  });

  CARDS.forEach((options, i) => {
    const { title, rarity } = options.content;
    const card = stage.addCard({ ...options, interactive: true });
    const button = document.createElement("button");
    button.type = "button";
    button.className = "pick";
    button.setAttribute("aria-label", `${title}, ${rarity}`);
    button.addEventListener("click", () => {
      if (shown === i) return void flip(card);
      if (shown >= 0) void toHand(0);
      shown = i;
      say(`${title}. Press it again to turn it over`, true);
      void (rarity === "legendary" || rarity === "epic" ? reveal(card) : present(card));
    });
    card.overlay.style.backfaceVisibility = "visible";
    card.overlay.append(button);
  });
  stack(stage.cards);

  host.addEventListener("click", (e) => {
    if (shown < 0 || (e.target as Element).closest(".pick")) return;
    shown = -1;
    say("Pick a card", true);
    void toHand(0);
  });

  say(TEAR, false);
  return {
    seal() {
      shown = -1;
      stage.reset();
      stack(stage.cards);
      say(TEAR, false);
    },
    destroy: () => stage.destroy(),
  };
}
