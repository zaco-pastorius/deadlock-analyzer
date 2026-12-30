import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

const SHOW_DELAY_MS = 150;
const EDGE = 4;

/**
 * One tooltip for a whole overlay window: shows the `data-tip` text of whatever is under the mouse.
 * The overlay windows are small and usually not focused, so the browser's own `title` tooltips come
 * late or not at all. This one is moved and wrapped to stay inside the window. Give it a `key` that
 * changes when the window is hidden, so an open tip is not still there when the window comes back.
 */
export function HoverTip() {
  const [tip, setTip] = useState<{ text: string; anchor: DOMRect } | null>(null);
  const tipRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let target: Element | null = null;
    let timer = 0;
    const hide = () => {
      window.clearTimeout(timer);
      target = null;
      setTip(null);
    };
    const onOver = (e: PointerEvent) => {
      const next = e.target instanceof Element ? e.target.closest('[data-tip]') : null;
      if (next === target) return;
      hide();
      if (!next) return;
      target = next;
      timer = window.setTimeout(() => {
        const text = next.getAttribute('data-tip');
        if (text && next.isConnected) setTip({ text, anchor: next.getBoundingClientRect() });
      }, SHOW_DELAY_MS);
    };
    const root = document.documentElement;
    document.addEventListener('pointerover', onOver);
    document.addEventListener('pointerdown', hide, true);
    document.addEventListener('scroll', hide, true);
    root.addEventListener('pointerleave', hide);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('pointerover', onOver);
      document.removeEventListener('pointerdown', hide, true);
      document.removeEventListener('scroll', hide, true);
      root.removeEventListener('pointerleave', hide);
    };
  }, []);

  useLayoutEffect(() => {
    const el = tipRef.current;
    if (!el || !tip) return;
    const { anchor } = tip;
    const { offsetWidth: width, offsetHeight: height } = el;
    const left = anchor.left + anchor.width / 2 - width / 2;
    const below = anchor.bottom + EDGE;
    const above = anchor.top - height - EDGE;
    // When neither side has room, the roomier one covers the least of the button
    const isBelow =
      below + height + EDGE <= window.innerHeight ||
      (above < EDGE && window.innerHeight - anchor.bottom >= anchor.top);
    const top = isBelow ? Math.min(below, window.innerHeight - height - EDGE) : above;
    el.style.left = `${Math.max(EDGE, Math.min(left, window.innerWidth - width - EDGE))}px`;
    el.style.top = `${Math.max(EDGE, top)}px`;
  }, [tip]);

  if (!tip) return null;
  return (
    <div
      ref={tipRef}
      role="tooltip"
      style={{ maxWidth: `calc(100vw - ${EDGE * 2}px)` }}
      className="fixed left-0 top-0 z-50 w-max pointer-events-none rounded-md border border-dl-amber/60 bg-black px-2 py-1 text-[11px] leading-snug text-slate-100 shadow-lg"
    >
      {tip.text}
    </div>
  );
}
