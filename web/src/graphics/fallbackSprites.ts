import type { SpriteId } from '../assets/sprites.generated';
import { INK, roundRectPath } from './uiKit';

const FALLBACK_SET = new Set<SpriteId>([
  'part_float',
  'part_cannon',
  'char_pilot',
  'char_dino',
  'char_villager_cat',
  'char_villager_bear',
]);

export function hasFallbackSprite(id: SpriteId): boolean {
  return FALLBACK_SET.has(id);
}

/**
 * Hand-styled warm-ink gouache illustrations matching our Nano Banana storybook palette.
 * Used cleanly whenever a raw WebP image is not yet present in SPRITE_ASSETS.
 */
export function drawFallbackSprite(
  ctx: CanvasRenderingContext2D,
  id: SpriteId,
  drawW: number,
  drawH: number
): boolean {
  if (!FALLBACK_SET.has(id)) return false;

  const s = Math.min(drawW, drawH) / 160;
  ctx.save();
  ctx.scale(s, s);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (id) {
    case 'part_float': {
      // Sunny yellow inflatable duck pontoon floater facing right
      const g = ctx.createLinearGradient(0, -42, 0, 38);
      g.addColorStop(0, '#FFE478');
      g.addColorStop(0.55, '#FFCC38');
      g.addColorStop(1, '#E49B1B');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-98, -14);
      ctx.bezierCurveTo(-102, 30, -68, 42, -10, 42);
      ctx.lineTo(58, 42);
      ctx.bezierCurveTo(96, 42, 114, 14, 102, -16);
      ctx.bezierCurveTo(96, -34, 72, -38, 60, -18);
      ctx.lineTo(-68, -18);
      ctx.bezierCurveTo(-84, -30, -96, -24, -98, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cream stripe band
      ctx.fillStyle = '#FFF4D2';
      roundRectPath(ctx, -64, 4, 116, 14, 7);
      ctx.fill();
      ctx.stroke();

      // Duck orange beak on right front tip
      ctx.fillStyle = '#F27D3B';
      ctx.beginPath();
      ctx.ellipse(106, -4, 18, 9, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Smiling eye & blush
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(82, -14, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(83.5, -15.5, 1.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(242,107,91,0.45)';
      ctx.beginPath();
      ctx.ellipse(76, -3, 7, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Top gloss
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      roundRectPath(ctx, -58, -12, 92, 8, 4);
      ctx.fill();
      break;
    }

    case 'part_cannon': {
      // Wooden swivel mount base
      const wood = ctx.createLinearGradient(-34, 18, 34, 58);
      wood.addColorStop(0, '#E2B177');
      wood.addColorStop(1, '#B37A3E');
      ctx.fillStyle = wood;
      roundRectPath(ctx, -40, 22, 80, 34, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#D9A76A';
      roundRectPath(ctx, -20, 4, 40, 28, 8);
      ctx.fill();
      ctx.stroke();

      // Sky-blue chunky water barrel pointing right
      const sky = ctx.createLinearGradient(-56, -48, -56, 12);
      sky.addColorStop(0, '#8AD8F8');
      sky.addColorStop(0.5, '#52A9E0');
      sky.addColorStop(1, '#3176AA');
      ctx.fillStyle = sky;
      roundRectPath(ctx, -64, -44, 118, 52, 22);
      ctx.fill();
      ctx.stroke();

      // Brass band & flared nozzle
      ctx.fillStyle = '#F2C14E';
      roundRectPath(ctx, -18, -46, 18, 56, 6);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(46, -36);
      ctx.lineTo(74, -46);
      ctx.lineTo(74, 10);
      ctx.lineTo(46, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Water tank cap
      ctx.fillStyle = '#4CC9F0';
      ctx.beginPath();
      ctx.arc(-28, -44, 16, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'char_pilot': {
      // Blue overalls shoulders + red scarf
      ctx.fillStyle = '#4D90CE';
      ctx.beginPath();
      ctx.ellipse(0, 56, 48, 36, 0, Math.PI, 0);
      ctx.lineTo(48, 74);
      ctx.lineTo(-48, 74);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Flowing red aviator scarf
      ctx.fillStyle = '#E85D4A';
      ctx.beginPath();
      ctx.moveTo(-42, 22);
      ctx.quadraticCurveTo(-78, 34, -84, 52);
      ctx.lineTo(-64, 58);
      ctx.quadraticCurveTo(-48, 42, -26, 36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, -36, 18, 72, 20, 10);
      ctx.fill();
      ctx.stroke();

      // Warm face
      const skin = ctx.createRadialGradient(-8, -24, 6, 0, -14, 54);
      skin.addColorStop(0, '#FFE4C7');
      skin.addColorStop(1, '#F2BE91');
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.arc(4, -14, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Fluffy dark brown hair + aviator goggles
      ctx.fillStyle = '#4D3324';
      ctx.beginPath();
      ctx.arc(0, -28, 42, Math.PI * 0.96, Math.PI * 2.02);
      ctx.quadraticCurveTo(22, -46, -12, -44);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Aviator goggles on forehead
      ctx.fillStyle = '#8F5936';
      roundRectPath(ctx, -40, -56, 86, 14, 6);
      ctx.fill();
      ctx.stroke();
      for (const gx of [-14, 24]) {
        ctx.fillStyle = '#E8B84B';
        ctx.beginPath();
        ctx.arc(gx, -48, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#B8ECFA';
        ctx.beginPath();
        ctx.arc(gx, -48, 11, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cheerful eyes, rosy cheeks & big smile
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(4, -12, 4.8, 0, Math.PI * 2);
      ctx.arc(28, -12, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(5.5, -13.5, 1.8, 0, Math.PI * 2);
      ctx.arc(29.5, -13.5, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(242,107,91,0.38)';
      ctx.beginPath();
      ctx.ellipse(-8, 0, 8, 5, 0, 0, Math.PI * 2);
      ctx.ellipse(34, 0, 7, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(16, 0, 11, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      break;
    }

    case 'char_dino': {
      // Tail behind
      ctx.fillStyle = '#48A979';
      ctx.beginPath();
      ctx.moveTo(-26, 22);
      ctx.quadraticCurveTo(-78, 16, -84, -8);
      ctx.quadraticCurveTo(-60, 42, -16, 46);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Chubby green body
      const bodyG = ctx.createRadialGradient(-10, 6, 8, 0, 22, 62);
      bodyG.addColorStop(0, '#7DD4A0');
      bodyG.addColorStop(1, '#3A9469');
      ctx.fillStyle = bodyG;
      ctx.beginPath();
      ctx.ellipse(0, 26, 44, 48, -0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Cream belly
      ctx.fillStyle = '#E8F7DC';
      ctx.beginPath();
      ctx.ellipse(12, 32, 24, 34, 0.05, 0, Math.PI * 2);
      ctx.fill();

      // Feet
      ctx.fillStyle = '#3A9469';
      roundRectPath(ctx, -30, 62, 26, 18, 9);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, 8, 62, 28, 18, 9);
      ctx.fill();
      ctx.stroke();

      // Head
      ctx.fillStyle = bodyG;
      ctx.beginPath();
      ctx.ellipse(10, -26, 44, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Yellow builder hard hat!
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(4, -44, 32, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F4A925';
      roundRectPath(ctx, -34, -48, 78, 11, 5.5);
      ctx.fill();
      ctx.stroke();

      // Big sparkling eyes & smile
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(20, -28, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(22, -30, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(26, -12, 16, 0.1 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      ctx.fillStyle = 'rgba(242,107,91,0.38)';
      ctx.beginPath();
      ctx.ellipse(4, -14, 9, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Waving tiny arm
      ctx.fillStyle = '#52B788';
      ctx.beginPath();
      ctx.ellipse(42, 14, 16, 10, -0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'char_villager_cat': {
      // Fluffy curved tail
      ctx.fillStyle = '#E8924C';
      ctx.beginPath();
      ctx.moveTo(30, 48);
      ctx.bezierCurveTo(78, 42, 82, -4, 58, -8);
      ctx.bezierCurveTo(50, -8, 54, 24, 22, 34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Dress & blue apron body
      ctx.fillStyle = '#F4A261';
      ctx.beginPath();
      ctx.ellipse(0, 32, 42, 44, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#5AA9E6';
      roundRectPath(ctx, -30, 8, 60, 62, 16);
      ctx.fill();
      ctx.stroke();

      // Ears & head
      ctx.fillStyle = '#F4A261';
      ctx.beginPath();
      ctx.moveTo(-36, -34);
      ctx.lineTo(-42, -72);
      ctx.lineTo(-10, -52);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(36, -34);
      ctx.lineTo(42, -72);
      ctx.lineTo(10, -52);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      const fur = ctx.createRadialGradient(-8, -32, 8, 0, -24, 48);
      fur.addColorStop(0, '#FFCC8E');
      fur.addColorStop(1, '#E68A45');
      ctx.fillStyle = fur;
      ctx.beginPath();
      ctx.ellipse(0, -22, 44, 38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Straw sun hat
      ctx.fillStyle = '#F7DC88';
      ctx.beginPath();
      ctx.ellipse(0, -54, 56, 13, -0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -56, 28, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E85D4A';
      ctx.fillRect(-26, -61, 52, 7);

      // Cute eyes, nose, whiskers
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-16, -24, 5, 0, Math.PI * 2);
      ctx.arc(16, -24, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#E07A5F';
      ctx.beginPath();
      ctx.arc(0, -12, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-24, -14);
      ctx.lineTo(-46, -18);
      ctx.moveTo(-24, -8);
      ctx.lineTo(-46, -6);
      ctx.moveTo(24, -14);
      ctx.lineTo(46, -18);
      ctx.moveTo(24, -8);
      ctx.lineTo(46, -6);
      ctx.stroke();
      break;
    }

    case 'char_villager_bear': {
      // Round ears
      const bear = ctx.createRadialGradient(-10, -28, 10, 0, -16, 62);
      bear.addColorStop(0, '#B98559');
      bear.addColorStop(1, '#7D512E');
      ctx.fillStyle = '#8F5E38';
      ctx.beginPath();
      ctx.arc(-34, -52, 16, 0, Math.PI * 2);
      ctx.arc(34, -52, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Chubby baker body
      ctx.fillStyle = bear;
      ctx.beginPath();
      ctx.ellipse(0, 32, 50, 48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // White apron + checkered scarf
      ctx.fillStyle = '#FFFDF7';
      roundRectPath(ctx, -32, 10, 64, 62, 18);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E85D4A';
      roundRectPath(ctx, -34, 4, 68, 14, 7);
      ctx.fill();
      ctx.stroke();

      // Wooden spoon raised cheerfully
      ctx.save();
      ctx.translate(-56, 4);
      ctx.rotate(-0.45);
      ctx.fillStyle = '#D9A76A';
      roundRectPath(ctx, -5, -18, 10, 56, 5);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, -26, 15, 19, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Friendly head
      ctx.fillStyle = bear;
      ctx.beginPath();
      ctx.ellipse(0, -22, 46, 40, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Cream muzzle
      ctx.fillStyle = '#F2D8B8';
      ctx.beginPath();
      ctx.ellipse(0, -10, 20, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Puffy white chef hat
      ctx.fillStyle = '#FFFDF7';
      ctx.beginPath();
      ctx.arc(-18, -66, 18, 0, Math.PI * 2);
      ctx.arc(0, -74, 22, 0, Math.PI * 2);
      ctx.arc(18, -66, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, -30, -60, 60, 16, 6);
      ctx.fill();
      ctx.stroke();

      // Eyes, nose, happy smile
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-17, -26, 5, 0, Math.PI * 2);
      ctx.arc(17, -26, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, -15, 7, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -6, 9, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
  return true;
}
