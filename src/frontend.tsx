import { StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { App } from './App';

/**
 * Инициализирует корневой контейнер React с поддержкой HMR в Bun.
 */
function mountApplication(): void {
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
