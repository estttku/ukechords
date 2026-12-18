import { StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { App } from './App';

/**
 * Синхронизирует CSS-переменную --range-progress для всех ползунков input[type="range"].
 */
function setupRangeProgressSync(): void {
  const syncInput = (el: HTMLInputElement): void => {
    const min = el.min === '' ? 0 : Number(el.min);
    const max = el.max === '' ? 100 : Number(el.max);
    const val = Number(el.value);
    const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
    el.style.setProperty('--range-progress', `${Math.max(0, Math.min(100, pct))}%`);
  };

  const syncAll = (): void => {
    for (const node of document.querySelectorAll('input[type="range"]')) {
      syncInput(node as HTMLInputElement);
    }
  };

  document.addEventListener(
    'input',
    (e) => {
      const target = e.target as HTMLElement | null;
      if (target instanceof HTMLInputElement && target.type === 'range') {
        syncInput(target);
      }
    },
    true,
  );

  const observer = new MutationObserver(syncAll);
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: Array.of('value', 'min', 'max'),
  });

  syncAll();
}

/**
 * Инициализирует корневой контейнер React с поддержкой HMR в Bun.
 */
function mountApplication(): void {
  setupRangeProgressSync();

  const rootElement = document.getElementById('root');
  if (!rootElement) {
    throw new Error('Не найден корневой DOM-элемент #root');
  }

  const appTree = (
    <StrictMode>
      <App />
    </StrictMode>
  );

  type HotData = { root?: Root };
  if (import.meta.hot) {
    const hotData = import.meta.hot.data as HotData;
    if (!hotData.root) {
      hotData.root = createRoot(rootElement);
    }
    hotData.root.render(appTree);
  } else {
    createRoot(rootElement).render(appTree);
  }
}

mountApplication();
