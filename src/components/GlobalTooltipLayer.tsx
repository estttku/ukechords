import { type ReactNode, useEffect, useRef, useState } from 'react';

interface ActiveTooltipState {
  text: string;
  anchorRect: DOMRect;
}

/**
 * Глобальный портал всплывающих подсказок с автоматическим удержанием в пределах ширины и высоты экрана (включая мобильные).
 */
export function GlobalTooltipLayer(): ReactNode {
  const [tooltip, setTooltip] = useState<ActiveTooltipState | null>(null);
  const [coords, setCoords] = useState<{ left: number; top: number; ready: boolean }>({
    left: 0,
    top: 0,
    ready: false,
  });
  const boxRef = useRef<HTMLDivElement | null>(null);
  const activeElementRef = useRef<HTMLElement | null>(null);
  const observerRef = useRef<MutationObserver | null>(null);

  useEffect(() => {
    const findTipTarget = (rawTarget: EventTarget | null): HTMLElement | null => {
      if (!(rawTarget instanceof Element)) return null;
      return rawTarget.closest<HTMLElement>('[data-tip], [data-tip-anchor]');
    };

    const showForElement = (el: HTMLElement | null): void => {
      observerRef.current?.disconnect();
      observerRef.current = null;
      activeElementRef.current = el;

      if (!el) {
        setTooltip(null);
        return;
      }

      const syncTooltipFromElement = (): void => {
        if (activeElementRef.current !== el) return;
        const text = el.getAttribute('data-tip')?.trim() ?? '';
        if (!text) {
          setTooltip(null);
        } else {
          setTooltip({ text, anchorRect: el.getBoundingClientRect() });
        }
      };

      setCoords((prev) => ({ ...prev, ready: false }));
      syncTooltipFromElement();

      const observer = new MutationObserver(syncTooltipFromElement);
      observer.observe(el, { attributes: true, attributeFilter: Array.of('data-tip') });
      observerRef.current = observer;
    };

    const onPointerOver = (e: PointerEvent): void => {
      if (e.pointerType === 'touch') return;
      const target = findTipTarget(e.target);
      if (target !== activeElementRef.current) {
        showForElement(target);
      }
    };

    const onPointerDown = (e: PointerEvent): void => {
      const target = findTipTarget(e.target);
      if (!target) {
        showForElement(null);
        return;
      }
      if (e.pointerType === 'touch') {
        if (activeElementRef.current === target) {
          showForElement(null);
        } else {
          showForElement(target);
        }
      }
    };

    const onScrollOrResize = (): void => {
      if (activeElementRef.current) {
        showForElement(null);
      }
    };

    document.addEventListener('pointerover', onPointerOver, true);
    document.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);

    return () => {
      observerRef.current?.disconnect();
      observerRef.current = null;
      document.removeEventListener('pointerover', onPointerOver, true);
      document.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, []);

  useEffect(() => {
    if (!tooltip || !boxRef.current) return;
    const boxRect = boxRef.current.getBoundingClientRect();
    const margin = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const centerX = tooltip.anchorRect.left + tooltip.anchorRect.width / 2;
    const clampedLeft = Math.max(
      margin,
      Math.min(vw - boxRect.width - margin, centerX - boxRect.width / 2),
    );

    const aboveTop = tooltip.anchorRect.top - boxRect.height - 8;
    const belowTop = tooltip.anchorRect.bottom + 8;
    const finalTop =
      aboveTop >= margin ? aboveTop : Math.min(vh - boxRect.height - margin, belowTop);

    setCoords({ left: clampedLeft, top: Math.max(margin, finalTop), ready: true });
  }, [tooltip]);

  if (!tooltip) {
    return null;
  }

  return (
    <div
      ref={boxRef}
      style={{
        left: `${coords.left}px`,
        top: `${coords.top}px`,
        opacity: coords.ready ? 1 : 0,
        maxWidth: 'min(340px, calc(100vw - 16px))',
      }}
      className="no-print pointer-events-none fixed z-[90] px-3 py-2 rounded-md border border-border-strong bg-bg-secondary text-fg-primary shadow-xl font-code text-xs font-medium leading-snug whitespace-pre-line"
    >
      {tooltip.text}
    </div>
  );
}
