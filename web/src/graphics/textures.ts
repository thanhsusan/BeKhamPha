let paperPattern: CanvasPattern | null = null;
let woodPattern: CanvasPattern | null = null;

export function getPaperPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (paperPattern) return paperPattern;
  if (typeof document === 'undefined') return null;
  const off = document.createElement('canvas');
  off.width = 96;
  off.height = 96;
  const octx = off.getContext('2d');
  if (!octx) return null;

  octx.fillStyle = '#FAF3E3';
  octx.fillRect(0, 0, 96, 96);

  // Soft watercolor grain dots
  for (let i = 0; i < 110; i++) {
    const x = (i * 37) % 96;
    const y = (i * 53) % 96;
    octx.fillStyle = i % 2 === 0 ? 'rgba(181, 125, 64, 0.04)' : 'rgba(255, 255, 255, 0.25)';
    octx.beginPath();
    octx.arc(x, y, (i % 3) + 0.8, 0, Math.PI * 2);
    octx.fill();
  }
  paperPattern = ctx.createPattern(off, 'repeat');
  return paperPattern;
}

export function getWoodPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (woodPattern) return woodPattern;
  if (typeof document === 'undefined') return null;
  const off = document.createElement('canvas');
  off.width = 120;
  off.height = 60;
  const octx = off.getContext('2d');
  if (!octx) return null;

  octx.fillStyle = '#E6BD87';
  octx.fillRect(0, 0, 120, 60);
  octx.strokeStyle = 'rgba(165, 108, 48, 0.16)';
  octx.lineWidth = 2;
  for (let y = 6; y < 60; y += 10) {
    octx.beginPath();
    octx.moveTo(0, y);
    octx.bezierCurveTo(35, y - 3, 75, y + 3, 120, y);
    octx.stroke();
  }
  woodPattern = ctx.createPattern(off, 'repeat');
  return woodPattern;
}
