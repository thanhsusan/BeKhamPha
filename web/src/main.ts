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
import { PlayroomShelfScene } from './scenes/PlayroomShelfScene';
import { MarbleMachineScene } from './scenes/MarbleMachineScene';
import { DinoIslandScene } from './scenes/DinoIslandScene';
import { BusyBoardScene } from './scenes/BusyBoardScene';
import { MusicalBlobsScene } from './scenes/MusicalBlobsScene';
import { WoodenTangramScene } from './scenes/WoodenTangramScene';
import { WoodenBlocksScene } from './scenes/WoodenBlocksScene';
import { updateManager } from './update/updateManager';

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  const overlayEl = document.getElementById('ui-overlay') as HTMLElement | null;
  if (!canvas || !overlayEl) {
    throw new Error('Thiếu phần tử #game-canvas hoặc #ui-overlay');
  }

  await Promise.race([
    typeof document !== 'undefined' && 'fonts' in document
      ? Promise.all([
          document.fonts.load('800 32px "Baloo 2"'),
          document.fonts.load('800 20px "Nunito"'),
          document.fonts.ready,
        ])
      : Promise.resolve(),
    new Promise((resolve) => window.setTimeout(resolve, 1400)),
  ]);

  const parentOverlay = new ParentOverlay(overlayEl);

  const app = new GameApp(canvas, {
    onOpenParentGate: () => parentOverlay.openGate(false),
    isModalOpen: () => parentOverlay.isOpen(),
    closeModal: () => parentOverlay.close(),
  });

  const blocksScene = new WoodenBlocksScene();
  const tangramScene = new WoodenTangramScene();
  const dinoIslandScene = new DinoIslandScene();
  const params = new URLSearchParams(window.location.search);
  const startScene = params.get('scene');
  const startSub = params.get('sub');
  const startCam = params.get('cam');
  if (startSub) {
    if (startScene === 'tangram') {
      tangramScene.setInitialSubMode(startSub);
    } else {
      blocksScene.setInitialSubMode(startSub);
    }
  }
  if (startCam && startScene === 'dinoisland') {
    dinoIslandScene.setInitialCameraPreset(startCam);
  }

  app.registerScene(new PlayroomShelfScene());
  app.registerScene(new MarbleMachineScene());
  app.registerScene(dinoIslandScene);
  app.registerScene(new BusyBoardScene());
  app.registerScene(new MusicalBlobsScene());
  app.registerScene(tangramScene);
  app.registerScene(blocksScene);

  const allowedScenes = ['shelf', 'marble', 'dinoisland', 'busyboard', 'blobs', 'tangram', 'blocks'] as const;
  const targetScene = allowedScenes.includes(startScene as (typeof allowedScenes)[number])
    ? (startScene as (typeof allowedScenes)[number])
    : 'shelf';
  app.switchScene(targetScene);
  app.start();
  updateManager.silentAutoCheck();
}

void bootstrap();
