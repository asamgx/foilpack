import { createContext, forwardRef, useContext, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { packStyles } from "../core/pack";
import { createStage, type StageCard as StageCardHandle, type StageCardOptions, type StageHandle, type StageOptions } from "../core/stage";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const StageContext = createContext<StageHandle | null>(null);

/** Props of `<Stage>`: every stage option, plus `<StageCard>` children, `className` and `style`. */
export interface StageProps extends StageOptions {
  /** `<StageCard>` elements. */
  children?: ReactNode;
  /** Class for the outer element. */
  className?: string;
  /** Style for the outer element. Size the stage here. */
  style?: CSSProperties;
}

/**
 * A pack and its cards in one canvas. Put `<StageCard>` elements inside, then move
 * them through their refs or with the ready-made moves (`rise`, `fan`, `pile` and so on).
 */
export const Stage = forwardRef<StageHandle, StageProps>(function Stage({ children, className, style, ...options }, ref) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const glow = useRef<HTMLDivElement>(null);
  const shadow = useRef<HTMLDivElement>(null);
  const overlays = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<StageHandle | null>(null);
  const latest = useRef(options);
  latest.current = options;

  useIsoLayoutEffect(() => {
    const s = createStage(
      { host: host.current!, canvas: canvas.current!, button: button.current!, glow: glow.current, shadow: shadow.current, overlays: overlays.current! },
      {
        ...latest.current,
        onTearStart: () => latest.current.onTearStart?.(),
        onTear: (p) => latest.current.onTear?.(p),
        onTearEnd: (w) => latest.current.onTearEnd?.(w),
        onOpen: () => latest.current.onOpen?.(),
        onContext: (ok) => latest.current.onContext?.(ok),
      },
    );
    setStage(s);
    return () => {
      s.destroy();
      setStage(null);
    };
  }, []);

  const d = options.design;
  const designKey = d ? JSON.stringify(d, (_k, v) => (typeof v === "function" ? "fn" : v)) : "";
  useEffect(() => {
    const { onTearStart, onTear, onTearEnd, onOpen, onContext, ...plain } = latest.current;
    stage?.update(plain);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, designKey, d?.art, d?.artMask, options.theme, options.scheme, options.control, options.tearDirection, options.seed, options.open, options.paused, options.interactive, options.hidden, options.reducedMotion, options.idle, options.hint, options.cardWidth, options.cardAspect, options.cardResolution, options.fit, options.aspect, options.openThreshold, options.dropOnOpen, options.label, JSON.stringify([options.creases, options.tear, options.motion, options.light, options.shape])]);

  useImperativeHandle(
    ref,
    () =>
      ({
        get webgl() {
          return stage?.webgl ?? false;
        },
        get cards() {
          return stage?.cards ?? [];
        },
        addCard: (o, el) => stage!.addCard(o, el),
        open: () => stage?.open(),
        reset: () => stage?.reset(),
        redraw: () => stage?.redraw(),
        update: (o) => stage?.update(o),
        destroy: () => stage?.destroy(),
      }) as StageHandle,
    [stage],
  );

  const css = packStyles(options.aspect, options.fit);
  return (
    <div ref={host} className={className} style={{ ...css.host, ...style }} data-foilpack-stage="">
      <div ref={shadow} style={css.shadow} aria-hidden="true" />
      <div ref={glow} style={css.glow} aria-hidden="true" />
      <canvas ref={canvas} style={css.canvas} aria-hidden="true" />
      <button ref={button} type="button" style={css.button} aria-label={options.label ?? "Open the pack"} />
      <div ref={overlays} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <StageContext.Provider value={stage}>{stage ? children : null}</StageContext.Provider>
      </div>
    </div>
  );
});

/** Props of `<StageCard>`: every option of a card on a stage, plus children and `className`. */
export interface StageCardProps extends StageCardOptions {
  /** Real HTML over the card. Hidden while the card is inside the pack. */
  children?: ReactNode;
  /** Class for the element that holds the card's HTML. */
  className?: string;
}

/** One card on a stage. Its ref is the card: `pose`, `set`, `to`, `load`, `unload`, `overlay`. */
export const StageCard = forwardRef<StageCardHandle, StageCardProps>(function StageCard({ children, className, ...options }, ref) {
  const stage = useContext(StageContext);
  const [card, setCard] = useState<StageCardHandle | null>(null);
  const latest = useRef(options);
  latest.current = options;
  const given = (): StageCardOptions => ({ ...latest.current, onTap: latest.current.onTap && ((c) => latest.current.onTap?.(c)) });

  useIsoLayoutEffect(() => {
    if (!stage) return;
    const c = stage.addCard(given());
    setCard(c);
    return () => {
      c.remove();
      setCard(null);
    };
  }, [stage]);

  const first = useRef(true);
  const f = options.finish;
  useEffect(() => {
    if (first.current) return void (first.current = false);
    card?.update(given());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options.theme, options.content ? JSON.stringify(options.content) : "", options.art, options.artMask, options.frame, options.front?.color, options.front?.mask, options.back?.color, options.back?.mask, typeof f === "object" ? JSON.stringify(f) : f, options.holoPattern, options.texture, options.textureDepth, options.edge, options.glowColor, options.corner, options.seed, options.interactive, options.shadow, options.thickness, options.bend, options.lazy, !options.onTap, options.label]);

  useImperativeHandle(ref, () => card as StageCardHandle, [card]);
  useEffect(() => {
    if (card && className) card.overlay.className = className;
  }, [card, className]);

  return card ? createPortal(children, card.overlay) : null;
});
