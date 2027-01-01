import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPack, packStyles } from "../core/pack";
import type { PackHandle, PackOptions } from "../core/types";

/** Props of `<Pack>`: every pack option, plus children, `className` and `style`. */
export interface PackProps extends PackOptions {
  /** Rendered behind the pack front, in the pack's own box. Put the cards here. */
  children?: ReactNode;
  /** Class for the outer element. */
  className?: string;
  /** Style for the outer element. Size the pack here. */
  style?: CSSProperties;
}

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * A sealed foil pack the visitor tears open by dragging across it.
 * Size it with CSS: it fills its width and keeps a 4:5 box unless you set `aspect-ratio`.
 */
export const Pack = forwardRef<PackHandle, PackProps>(function Pack({ children, className, style, ...options }, ref) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const glow = useRef<HTMLDivElement>(null);
  const shadow = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const handle = useRef<PackHandle | null>(null);
  const latest = useRef(options);
  latest.current = options;

  useIsoLayoutEffect(() => {
    const live: PackOptions = {
      ...latest.current,
      onTearStart: () => latest.current.onTearStart?.(),
      onTear: (p) => latest.current.onTear?.(p),
      onTearEnd: (w) => latest.current.onTearEnd?.(w),
      onOpen: () => latest.current.onOpen?.(),
    };
    const h = createPack(
      { host: host.current!, canvas: canvas.current!, button: button.current!, glow: glow.current, shadow: shadow.current, slot: slot.current },
      live,
    );
    handle.current = h;
    return () => {
      h.destroy();
      handle.current = null;
    };
  }, []);

  const d = options.design;
  const designKey = d ? JSON.stringify(d, (_k, v) => (typeof v === "function" ? "fn" : v)) : "";
  useEffect(() => {
    const { onTearStart, onTear, onTearEnd, onOpen, ...plain } = latest.current;
    handle.current?.update(plain);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    designKey,
    d?.art,
    d?.artMask,
    options.aspect,
    options.fit,
    options.tearDirection,
    options.seed,
    options.open,
    options.paused,
    options.interactive,
    options.openThreshold,
    options.reducedMotion,
    options.label,
    options.idle,
    options.hint,
    options.theme,
    options.scheme,
    options.control,
    options.shape?.puff,
    options.shape?.waist,
    options.shape?.teeth,
    JSON.stringify([options.creases, options.tear, options.motion, options.light]),
    options.dropOnOpen,
  ]);

  useImperativeHandle(
    ref,
    () => ({
      get webgl() {
        return handle.current?.webgl ?? false;
      },
      open: () => handle.current?.open(),
      reset: () => handle.current?.reset(),
      update: (o) => handle.current?.update(o),
      redraw: () => handle.current?.redraw(),
      destroy: () => handle.current?.destroy(),
    }),
    [],
  );

  const css = packStyles(options.aspect, options.fit);
  return (
    <div ref={host} className={className} style={{ ...css.host, ...style }} data-foilpack="">
      <div ref={shadow} style={css.shadow} aria-hidden="true" />
      <div ref={glow} style={css.glow} aria-hidden="true" />
      <div ref={slot} style={css.slot} data-foilpack-slot="">
        {children}
      </div>
      <canvas ref={canvas} style={css.canvas} aria-hidden="true" />
      <button ref={button} type="button" style={css.button} aria-label={options.label ?? "Open the pack"} />
    </div>
  );
});
