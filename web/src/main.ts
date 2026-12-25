import '@fontsource/baloo-2/vietnamese-700.css';
import '@fontsource/baloo-2/vietnamese-800.css';
import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/baloo-2/latin-800.css';
import '@fontsource/nunito/vietnamese-700.css';
import '@fontsource/nunito/vietnamese-800.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-800.css';
import './styles/main.css';

import { GameApp } from './engine/appShell';
import { ParentOverlay } from './ui/parentOverlay';
import { MakerGameScene } from './scenes/MakerGameScene';
import { preloadSprites } from './assets/spriteLoader';
import { updateManager } from './update/updateManager';

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  const overlayEl = document.getElementById('ui-overlay') as HTMLElement | null;
  if (!canvas || !overlayEl) {
    throw new Error('Thiếu phần tử #game-canvas hoặc #ui-overlay');
  }

  await Promise.race([
    Promise.all([
      preloadSprites(),
      typeof document !== 'undefined' && 'fonts' in document
        ? Promise.all([
            document.fonts.load('800 32px "Baloo 2"'),
            document.fonts.load('800 20px "Nunito"'),
            document.fonts.ready,
          ])
        : Promise.resolve(),
    ]),
    new Promise((resolve) => window.setTimeout(resolve, 1600)),
  ]);

  const parentOverlay = new ParentOverlay(overlayEl);

  const app = new GameApp(canvas, {
    onOpenParentGate: () => parentOverlay.openGate(false),
    isModalOpen: () => parentOverlay.isOpen(),
    closeModal: () => parentOverlay.close(),
  });

  app.registerScene(new MakerGameScene());

  app.switchScene('maker');
  app.start();
  updateManager.silentAutoCheck();
}

void bootstrap();
