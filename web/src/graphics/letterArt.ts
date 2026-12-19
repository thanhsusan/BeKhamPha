import {
  INK,
  drawDumpTruck,
  drawElephant,
  drawFamilyMember,
  drawFireTruck,
  drawPuppy,
  drawRocket,
  drawTRex,
  drawTeddyBear,
  drawTrain,
  roundRectPath,
} from './painter';
import { drawHeartPath, drawStarPath } from '../engine/particles';

export type ArtKey =
  | 'boy'
  | 'rice'
  | 'teapot'
  | 'dad'
  | 'crane'
  | 'goat'
  | 'star_lantern'
  | 'baby'
  | 'frog'
  | 'teddy'
  | 'flower'
  | 'footprint'
  | 'dino'
  | 'campfire'
  | 'mom'
  | 'house'
  | 'bee'
  | 'car'
  | 'avocado'
  | 'firework'
  | 'ball'
  | 'turtle'
  | 'lion'
  | 'train'
  | 'boots'
  | 'rocket'
  | 'elephant'
  | 'firetruck'
  | 'heart'
  | 'grandpa'
  | 'grandma'
  | 'fish'
  | 'chicken'
  | 'cat'
  | 'puppy'
  | 'cloud'
  | 'star'
  | 'tree'
  | 'boat';

export function drawLetterArt(
  ctx: CanvasRenderingContext2D,
  key: ArtKey | string,
  x: number,
  y: number,
  size = 90,
  time = 0
): void {
  const s = size / 96;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;

  switch (key) {
    case 'dad':
      drawFamilyMember(ctx, 'dad', 0, 2, 0.95, true, time);
      break;
    case 'mom':
      drawFamilyMember(ctx, 'mom', 0, 2, 0.95, true, time);
      break;
    case 'boy':
    case 'baby':
      drawFamilyMember(ctx, 'boy', 0, 2, 0.95, true, time);
      break;
    case 'grandpa':
      drawFamilyMember(ctx, 'grandpa', 0, 2, 0.95, true, time);
      break;
    case 'grandma':
      drawFamilyMember(ctx, 'grandma', 0, 2, 0.95, true, time);
      break;
    case 'dino':
      drawTRex(ctx, 0, 4, 0.9, '#6BCB77', true, time);
      break;
    case 'elephant':
      drawElephant(ctx, -4, 4, 0.9, true, time);
      break;
    case 'puppy':
      drawPuppy(ctx, 0, 6, 0.95, true, time);
      break;
    case 'teddy':
      drawTeddyBear(ctx, 0, 4, 0.92, 'happy');
      break;
    case 'car':
      drawDumpTruck(ctx, 0, 6, 0.78, false);
      break;
    case 'firetruck':
      drawFireTruck(ctx, 0, 6, 0.8, true, time);
      break;
    case 'train':
      drawTrain(ctx, 0, 6, 0.82, time);
      break;
    case 'rocket':
      drawRocket(ctx, 0, 4, 0.88, true, time);
      break;
    case 'heart':
      ctx.save();
      ctx.translate(0, -16);
      drawHeartPath(ctx, 42);
      ctx.fillStyle = '#F26B5B';
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    case 'star':
    case 'star_lantern':
      drawStarPath(ctx, 36);
      ctx.fillStyle = '#FFD166';
      ctx.fill();
      ctx.stroke();
      break;
    case 'house':
      ctx.fillStyle = '#FFF3D6';
      roundRectPath(ctx, -32, -4, 64, 42, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F26B5B';
      ctx.beginPath();
      ctx.moveTo(-40, -2);
      ctx.lineTo(0, -38);
      ctx.lineTo(40, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#D9A76A';
      roundRectPath(ctx, -10, 14, 20, 24, 4);
      ctx.fill();
      ctx.stroke();
      break;
    case 'flower':
      ctx.strokeStyle = '#4B9B55';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.lineTo(0, 38);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.8;
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6 + time * 0.4;
        ctx.fillStyle = '#FF758F';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 18, -10 + Math.sin(a) * 18, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(0, -10, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'ball':
      ctx.fillStyle = '#FF6B6B';
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(0, 0, 32, -0.5, 0.7);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4ECDC4';
      ctx.beginPath();
      ctx.arc(0, 0, 32, 2.2, 3.4);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'fish':
      ctx.fillStyle = '#FF9F1C';
      ctx.beginPath();
      ctx.ellipse(-4, 0, 28, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.lineTo(40, -14);
      ctx.lineTo(40, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-18, -4, 3.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'cat':
      ctx.fillStyle = '#FFB703';
      ctx.beginPath();
      ctx.moveTo(-24, -12);
      ctx.lineTo(-28, -36);
      ctx.lineTo(-8, -24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(24, -12);
      ctx.lineTo(28, -36);
      ctx.lineTo(8, -24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-10, -4, 3.5, 0, Math.PI * 2);
      ctx.arc(10, -4, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F26B5B';
      ctx.beginPath();
      ctx.arc(0, 4, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'chicken':
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(0, 6, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F26B5B';
      ctx.beginPath();
      ctx.arc(0, -23, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FB8500';
      ctx.beginPath();
      ctx.moveTo(24, 0);
      ctx.lineTo(36, 4);
      ctx.lineTo(24, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(8, -2, 3.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'cloud':
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-16, 6, 16, 0, Math.PI * 2);
      ctx.arc(0, -6, 21, 0, Math.PI * 2);
      ctx.arc(18, 6, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'tree':
      ctx.fillStyle = '#B57D40';
      roundRectPath(ctx, -8, 6, 16, 32, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#6BCB77';
      ctx.beginPath();
      ctx.arc(0, -10, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'bee':
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.ellipse(0, 4, 24, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.fillRect(-6, -11, 6, 30);
      ctx.fillRect(6, -10, 6, 28);
      ctx.fillStyle = 'rgba(200,240,255,0.85)';
      ctx.beginPath();
      ctx.ellipse(-6, -16, 10, 14, -0.4, 0, Math.PI * 2);
      ctx.ellipse(8, -16, 10, 14, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'frog':
      ctx.fillStyle = '#6BCB77';
      ctx.beginPath();
      ctx.ellipse(0, 8, 28, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-14, -14, 10, 0, Math.PI * 2);
      ctx.arc(14, -14, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-14, -14, 4, 0, Math.PI * 2);
      ctx.arc(14, -14, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'turtle':
      ctx.fillStyle = '#4E9F5D';
      ctx.beginPath();
      ctx.arc(0, 10, 28, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#8CD790';
      ctx.beginPath();
      ctx.arc(28, 4, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, -22, 10, 10, 12, 4);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, 10, 10, 10, 12, 4);
      ctx.fill();
      ctx.stroke();
      break;
    case 'avocado':
      ctx.fillStyle = '#6BCB77';
      ctx.beginPath();
      ctx.ellipse(0, 2, 22, 30, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#D9E882';
      ctx.beginPath();
      ctx.ellipse(0, 4, 16, 23, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#9E6234';
      ctx.beginPath();
      ctx.arc(0, 10, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'rice':
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, 26, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#5AA9E6';
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'teapot':
      ctx.fillStyle = '#4ECDC4';
      ctx.beginPath();
      ctx.arc(0, 6, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(0, -18, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'crane':
      ctx.fillStyle = '#FFB703';
      roundRectPath(ctx, -28, 12, 56, 20, 6);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, -12, -32, 12, 46, 4);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, -14, -32, 44, 10, 4);
      ctx.fill();
      ctx.stroke();
      break;
    case 'goat':
      ctx.fillStyle = '#FFF9EE';
      ctx.beginPath();
      ctx.arc(0, 2, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#D9A76A';
      ctx.beginPath();
      ctx.moveTo(-12, -18);
      ctx.lineTo(-18, -34);
      ctx.lineTo(-4, -22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(12, -18);
      ctx.lineTo(18, -34);
      ctx.lineTo(4, -22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-8, 0, 3, 0, Math.PI * 2);
      ctx.arc(8, 0, 3, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'lion':
      ctx.fillStyle = '#FB8500';
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-7, -4, 3, 0, Math.PI * 2);
      ctx.arc(7, -4, 3, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'boots':
      ctx.fillStyle = '#FFD166';
      roundRectPath(ctx, -18, -28, 22, 46, 6);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, -18, 8, 38, 16, 7);
      ctx.fill();
      ctx.stroke();
      break;
    case 'campfire':
      ctx.fillStyle = '#B57D40';
      roundRectPath(ctx, -28, 18, 56, 12, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FF595E';
      ctx.beginPath();
      ctx.moveTo(0, -32);
      ctx.quadraticCurveTo(24, -4, 18, 20);
      ctx.lineTo(-18, 20);
      ctx.quadraticCurveTo(-24, -4, 0, -32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(0, 6, 10, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'firework':
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8 + time * 0.5;
        ctx.strokeStyle = i % 2 === 0 ? '#FF6B6B' : '#FFB703';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
        ctx.lineTo(Math.cos(a) * 32, Math.sin(a) * 32);
        ctx.stroke();
      }
      break;
    case 'footprint':
      ctx.fillStyle = '#5AA9E6';
      ctx.beginPath();
      ctx.ellipse(0, 10, 14, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.arc(i * 8, -16 + Math.abs(i) * 2, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    case 'boat':
    default:
      ctx.fillStyle = '#F26B5B';
      ctx.beginPath();
      ctx.moveTo(-36, 6);
      ctx.lineTo(36, 6);
      ctx.lineTo(24, 28);
      ctx.lineTo(-24, 28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFF9EE';
      ctx.beginPath();
      ctx.moveTo(-4, -32);
      ctx.lineTo(26, 2);
      ctx.lineTo(-4, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
  }

  ctx.restore();
}
