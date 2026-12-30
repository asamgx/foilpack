import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { cardStyles, createCard, type CardHandle, type CardOptions } from "../core/card";

/** Props of `<Card>`: every card option, plus children, `className` and `style`. */
export interface CardProps extends CardOptions {
  /** Real HTML drawn over the card front. It turns with the card. */
  children?: ReactNode;
  /** Class for the outer element. */
  className?: string;
  /** Style for the outer element. Size the card here. */
  style?: CSSProperties;
}

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** One card, lit by the same room as the pack. Size it with CSS. */
export const Card = forwardRef<CardHandle, CardProps>(function Card({ children, className, style, ...options }, ref) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const handle = useRef<CardHandle | null>(null);
  const latest = useRef(options);
  latest.current = options;

  useIsoLayoutEffect(() => {
    const h = createCard(
      { host: host.current!, canvas: canvas.current!, overlay: overlay.current },
      {
        ...latest.current,
        onTilt: (x, y) => latest.current.onTilt?.(x, y),
        onFlip: (f) => latest.current.onFlip?.(f),
        onReady: () => latest.current.onReady?.(),
      },
    );
    handle.current = h;
    return () => {
      h.destroy();
      handle.current = null;
    };
  }, []);

  const f = options.finish;
  useEffect(() => {
    const { onTilt, onFlip, onReady, ...plain } = latest.current;
    handle.current?.update(plain);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    options.theme,
    options.scheme,
    options.content ? JSON.stringify(options.content) : "",
    options.art,
    options.artMask,
    options.frame,
    options.control,
    options.shadow,
    options.thickness,
    options.bend,
    options.tiltRange,
    options.light?.angle,
    options.light?.exposure,
    options.front?.color,
    options.front?.mask,
    options.back?.color,
    options.back?.mask,
    typeof f === "object" ? JSON.stringify(f) : f,
    options.holoPattern,
    options.texture,
    options.textureDepth,
    options.edge,
    options.corner,
    options.aspect,
    options.fit,
    options.seed,
    options.resolution,
    options.flipped,
    options.tilt?.x,
    options.tilt?.y,
    options.interactive,
    options.idle,
    options.paused,
    options.reducedMotion,
  ]);

  useImperativeHandle(
    ref,
    () => ({
      get webgl() {
        return handle.current?.webgl ?? false;
      },
      flip: (to) => handle.current?.flip(to),
      update: (o) => handle.current?.update(o),
      toBlob: (o) => handle.current?.toBlob(o) ?? Promise.resolve(null),
      destroy: () => handle.current?.destroy(),
    }),
    [],
  );

  const css = cardStyles(options.aspect, options.fit);
  return (
    <div ref={host} className={className} style={{ ...css.host, ...style }} data-foilpack-card="">
      <canvas ref={canvas} style={css.canvas} aria-hidden="true" />
      <div ref={overlay} style={css.overlay}>
        {children}
      </div>
    </div>
  );
});
