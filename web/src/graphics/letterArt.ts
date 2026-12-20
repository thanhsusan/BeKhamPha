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
  radialShade,
  roundRectPath,
  verticalGrad,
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
      ctx.fillStyle = 'rgba(255,255,255,0.48)';
      ctx.beginPath();
      ctx.ellipse(-14, 2, 6, 10, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    case 'star':
    case 'star_lantern':
      if (key === 'star_lantern') {
        ctx.strokeStyle = '#B57D40';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, -34);
        ctx.lineTo(0, -48);
        ctx.moveTo(0, 26);
        ctx.lineTo(0, 44);
        ctx.stroke();
        ctx.fillStyle = '#F26B5B';
        ctx.beginPath();
        ctx.arc(0, 44, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = INK;
      }
      drawStarPath(ctx, 36);
      ctx.fillStyle = '#FFD166';
      ctx.fill();
      ctx.stroke();
      drawStarPath(ctx, 22);
      ctx.fillStyle = '#FFF3B0';
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.arc(-6, -8, 4.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'house':
      ctx.fillStyle = '#FFF3D6';
      roundRectPath(ctx, -32, -4, 64, 42, 6);
      ctx.fill();
      ctx.stroke();
      // Roof overhang with warm tile ribs
      ctx.fillStyle = '#F26B5B';
      ctx.beginPath();
      ctx.moveTo(-42, -2);
      ctx.lineTo(0, -38);
      ctx.lineTo(42, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-18, -18);
      ctx.lineTo(18, -18);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      // Arched wooden door & cozy window
      ctx.fillStyle = '#D9A76A';
      roundRectPath(ctx, -18, 13, 18, 25, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(-5, 26, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#B8E8FC';
      roundRectPath(ctx, 6, 12, 18, 16, 4);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(15, 12);
      ctx.lineTo(15, 28);
      ctx.moveTo(6, 20);
      ctx.lineTo(24, 20);
      ctx.stroke();
      break;
    case 'flower':
      ctx.strokeStyle = '#4B9B55';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.lineTo(0, 38);
      ctx.stroke();
      // Cute side leaves
      ctx.fillStyle = '#6BCB77';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(-10, 26, 10, 5, -0.5, 0, Math.PI * 2);
      ctx.ellipse(10, 22, 10, 5, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 2.8;
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6 + time * 0.4;
        ctx.fillStyle = i % 2 === 0 ? '#FF758F' : '#FF9EBB';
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
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath();
      ctx.arc(-4, -14, 3.5, 0, Math.PI * 2);
      ctx.fill();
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
      ctx.fillStyle = '#FFF9EE';
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.52)';
      ctx.beginPath();
      ctx.ellipse(-13, -14, 7, 4.5, -0.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'fish':
      ctx.fillStyle = '#FF9F1C';
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(42, -16);
      ctx.quadraticCurveTo(36, 0, 42, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Top dorsal fin
      ctx.fillStyle = '#FB8500';
      ctx.beginPath();
      ctx.moveTo(-12, -16);
      ctx.quadraticCurveTo(0, -32, 14, -15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Body
      ctx.fillStyle = '#FF9F1C';
      ctx.beginPath();
      ctx.ellipse(-4, 0, 28, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Shimmer belly & curved scales
      ctx.fillStyle = '#FFE599';
      ctx.beginPath();
      ctx.ellipse(-6, 7, 18, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(2, -3, 7, -Math.PI * 0.4, Math.PI * 0.4);
      ctx.moveTo(10, -8);
      ctx.arc(10, -1, 7, -Math.PI * 0.4, Math.PI * 0.4);
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-18, -4, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-19, -4, 2.8, 0, Math.PI * 2);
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
      // Pink inner ears
      ctx.fillStyle = '#FFADAD';
      ctx.beginPath();
      ctx.moveTo(-22, -16);
      ctx.lineTo(-24, -29);
      ctx.lineTo(-13, -22);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(22, -16);
      ctx.lineTo(24, -29);
      ctx.lineTo(13, -22);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFB703';
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Forehead tabby stripes
      ctx.fillStyle = '#FB8500';
      roundRectPath(ctx, -3, -24, 6, 10, 3);
      ctx.fill();
      // Cheeks, eyes, nose & whiskers
      ctx.fillStyle = 'rgba(242,107,91,0.35)';
      ctx.beginPath();
      ctx.arc(-15, 6, 5, 0, Math.PI * 2);
      ctx.arc(15, 6, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-10, -4, 3.8, 0, Math.PI * 2);
      ctx.arc(10, -4, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-11.2, -5.2, 1.3, 0, Math.PI * 2);
      ctx.arc(8.8, -5.2, 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F26B5B';
      ctx.beginPath();
      ctx.arc(0, 4, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-18, 4);
      ctx.lineTo(-34, 2);
      ctx.moveTo(-18, 9);
      ctx.lineTo(-33, 12);
      ctx.moveTo(18, 4);
      ctx.lineTo(34, 2);
      ctx.moveTo(18, 9);
      ctx.lineTo(33, 12);
      ctx.stroke();
      break;
    case 'chicken':
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(0, 6, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Cute side wing
      ctx.fillStyle = '#FFB703';
      ctx.beginPath();
      ctx.ellipse(-10, 10, 12, 8, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Comb
      ctx.fillStyle = '#F26B5B';
      ctx.beginPath();
      ctx.arc(-5, -21, 7, 0, Math.PI * 2);
      ctx.arc(4, -22, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FB8500';
      ctx.beginPath();
      ctx.moveTo(24, 0);
      ctx.lineTo(37, 5);
      ctx.lineTo(24, 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(10, -2, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(8.8, -3.2, 1.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'cloud':
      ctx.fillStyle = radialShade(ctx, 0, -10, 32, '#FFFFFF', 6, -24);
      ctx.beginPath();
      ctx.arc(-16, 6, 17, 0, Math.PI * 2);
      ctx.arc(0, -6, 22, 0, Math.PI * 2);
      ctx.arc(18, 6, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(242,107,91,0.3)';
      ctx.beginPath();
      ctx.arc(-14, 6, 4.2, 0, Math.PI * 2);
      ctx.arc(14, 6, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-7, 0, 2.5, 0, Math.PI * 2);
      ctx.arc(7, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 2, 4.5, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      break;
    case 'tree':
      ctx.fillStyle = verticalGrad(ctx, 6, 38, '#B57D40', 22, -28);
      roundRectPath(ctx, -10, 6, 20, 32, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = radialShade(ctx, -14, -8, 22, '#52B788', 22, -24);
      ctx.beginPath();
      ctx.arc(-15, -4, 19, 0, Math.PI * 2);
      ctx.arc(15, -4, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = radialShade(ctx, -6, -20, 26, '#6BCB77', 26, -22);
      ctx.beginPath();
      ctx.arc(0, -15, 25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (const [ax, ay] of [
        [-10, -16],
        [12, -8],
        [2, -24],
      ]) {
        ctx.fillStyle = radialShade(ctx, ax - 1, ay - 1, 5, '#F25444', 28, -24);
        ctx.beginPath();
        ctx.arc(ax, ay, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'bee': {
      const wingFlap = Math.sin(time * 16) * 0.18;
      ctx.save();
      ctx.translate(-7, -14);
      ctx.rotate(-0.42 + wingFlap);
      ctx.fillStyle = 'rgba(210,244,255,0.92)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 11, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.translate(9, -14);
      ctx.rotate(0.42 - wingFlap);
      ctx.fillStyle = 'rgba(210,244,255,0.92)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 11, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = radialShade(ctx, -6, -2, 26, '#FFD166', 24, -28);
      ctx.beginPath();
      ctx.ellipse(0, 4, 24, 16.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, 4, 23, 15.5, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = INK;
      ctx.fillRect(-6, -14, 6.5, 36);
      ctx.fillRect(6, -14, 6.5, 36);
      ctx.restore();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-14, 2, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-15, 0.8, 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(242,107,91,0.4)';
      ctx.beginPath();
      ctx.arc(-11, 7, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-15, 6, 4, 0.1 * Math.PI, 0.8 * Math.PI);
      ctx.stroke();
      break;
    }
    case 'frog':
      ctx.fillStyle = radialShade(ctx, -8, 0, 30, '#6BCB77', 26, -26);
      ctx.beginPath();
      ctx.ellipse(0, 10, 28, 21, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E8F8B8';
      ctx.beginPath();
      ctx.ellipse(0, 18, 18, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const ex of [-14, 14]) {
        ctx.fillStyle = radialShade(ctx, ex - 2, -16, 12, '#6BCB77', 26, -22);
        ctx.beginPath();
        ctx.arc(ex, -12, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ex, -12, 7.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(ex, -12, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ex - 1.5, -13.5, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(242,107,91,0.42)';
      ctx.beginPath();
      ctx.ellipse(-16, 9, 5, 3.2, 0, 0, Math.PI * 2);
      ctx.ellipse(16, 9, 5, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 6, 11, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      break;
    case 'turtle':
      ctx.fillStyle = radialShade(ctx, -6, 0, 32, '#40916C', 24, -26);
      ctx.beginPath();
      ctx.arc(0, 12, 28, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Hexagonal shell pattern
      ctx.fillStyle = '#74C69D';
      ctx.beginPath();
      ctx.arc(-10, 0, 7, 0, Math.PI * 2);
      ctx.arc(10, 0, 7, 0, Math.PI * 2);
      ctx.arc(0, -10, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = radialShade(ctx, 26, 2, 12, '#8CD790', 24, -24);
      ctx.beginPath();
      ctx.arc(28, 4, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(31, 1, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8CD790';
      roundRectPath(ctx, -23, 12, 11, 12, 4);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, 11, 12, 11, 12, 4);
      ctx.fill();
      ctx.stroke();
      break;
    case 'avocado':
      ctx.fillStyle = radialShade(ctx, -8, -8, 34, '#52B788', 22, -32);
      ctx.beginPath();
      ctx.ellipse(0, 2, 24, 31, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = radialShade(ctx, -4, -4, 24, '#D9F28E', 18, -22);
      ctx.beginPath();
      ctx.ellipse(0, 4, 17, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = radialShade(ctx, -3, 7, 11, '#9E6234', 32, -28);
      ctx.beginPath();
      ctx.arc(0, 10, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.48)';
      ctx.beginPath();
      ctx.ellipse(-4, 6, 3.2, 5, -0.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'rice':
      // Chopsticks tucked gently behind rice mound
      ctx.strokeStyle = '#C98A5B';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(8, -24);
      ctx.lineTo(34, -8);
      ctx.moveTo(12, -30);
      ctx.lineTo(36, -16);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.fillStyle = radialShade(ctx, -6, -10, 28, '#FFFFFF', 4, -18);
      ctx.beginPath();
      ctx.arc(0, 0, 25, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = verticalGrad(ctx, 0, 28, '#5AA9E6', 24, -28);
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFE599';
      ctx.fillRect(-20, 7, 40, 5);
      break;
    case 'teapot':
      // Spout & curved handle
      ctx.fillStyle = verticalGrad(ctx, -10, 14, '#4ECDC4', 22, -24);
      ctx.beginPath();
      ctx.moveTo(18, -2);
      ctx.quadraticCurveTo(40, -14, 38, -2);
      ctx.lineTo(22, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#2A9D8F';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(-22, 4, 13, Math.PI * 0.5, Math.PI * 1.5);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.fillStyle = radialShade(ctx, -8, -2, 26, '#4ECDC4', 28, -26);
      ctx.beginPath();
      ctx.arc(0, 6, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.ellipse(-9, -1, 5, 10, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = radialShade(ctx, -2, -20, 10, '#FFD166', 26, -24);
      ctx.beginPath();
      ctx.arc(0, -18, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'crane':
      ctx.fillStyle = verticalGrad(ctx, 12, 34, '#FFB703', 26, -22);
      roundRectPath(ctx, -30, 12, 58, 20, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3B312B';
      ctx.beginPath();
      ctx.arc(-18, 30, 6, 0, Math.PI * 2);
      ctx.arc(16, 30, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = verticalGrad(ctx, -32, 14, '#FB8500', 22, -24);
      roundRectPath(ctx, -12, -32, 12, 46, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = verticalGrad(ctx, -32, -22, '#FFD166', 22, -22);
      roundRectPath(ctx, -14, -32, 48, 10, 4);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(28, -22);
      ctx.lineTo(28, -2);
      ctx.stroke();
      ctx.fillStyle = '#F26B5B';
      ctx.beginPath();
      ctx.arc(28, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'goat':
      ctx.fillStyle = radialShade(ctx, -6, -6, 26, '#FFF9EE', 8, -20);
      ctx.beginPath();
      ctx.arc(0, 4, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Floppy ears
      ctx.fillStyle = '#E6D5B8';
      ctx.beginPath();
      ctx.ellipse(-25, -4, 9, 5, -0.35, 0, Math.PI * 2);
      ctx.ellipse(25, -4, 9, 5, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Curved horns
      ctx.fillStyle = verticalGrad(ctx, -34, -18, '#D9A76A', 22, -26);
      ctx.beginPath();
      ctx.moveTo(-12, -18);
      ctx.lineTo(-19, -36);
      ctx.lineTo(-4, -22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(12, -18);
      ctx.lineTo(19, -36);
      ctx.lineTo(4, -22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Goatee tuft & cute smile
      ctx.fillStyle = '#EFE5D1';
      ctx.beginPath();
      ctx.moveTo(-6, 26);
      ctx.lineTo(0, 38);
      ctx.lineTo(6, 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-8, 0, 3.2, 0, Math.PI * 2);
      ctx.arc(8, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F26B5B';
      ctx.beginPath();
      ctx.arc(0, 9, 3.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'lion':
      // Fluffy scalloped mane
      for (let i = 0; i < 12; i++) {
        const a = (Math.PI * 2 * i) / 12;
        ctx.fillStyle = i % 2 === 0 ? '#FB8500' : '#E07A22';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 24, Math.sin(a) * 24, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = radialShade(ctx, -6, -8, 24, '#FFD166', 24, -22);
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(242,107,91,0.34)';
      ctx.beginPath();
      ctx.arc(-11, 6, 4.2, 0, Math.PI * 2);
      ctx.arc(11, 6, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-7, -4, 3.3, 0, Math.PI * 2);
      ctx.arc(7, -4, 3.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#B55B24';
      ctx.beginPath();
      ctx.ellipse(0, 4, 4.5, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-3.5, 8, 3.8, 0, Math.PI);
      ctx.arc(3.5, 8, 3.8, 0, Math.PI);
      ctx.stroke();
      break;
    case 'boots':
      ctx.fillStyle = verticalGrad(ctx, -28, 24, '#FFD166', 24, -24);
      roundRectPath(ctx, -18, -28, 23, 46, 6);
      ctx.fill();
      ctx.stroke();
      roundRectPath(ctx, -18, 6, 40, 18, 8);
      ctx.fill();
      ctx.stroke();
      // Rainboot cuff stripe & sole
      ctx.fillStyle = '#F26B5B';
      roundRectPath(ctx, -20, -30, 27, 9, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#524842';
      roundRectPath(ctx, -18, 20, 40, 7, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      roundRectPath(ctx, -13, -16, 6, 20, 3);
      ctx.fill();
      break;
    case 'campfire':
      ctx.fillStyle = verticalGrad(ctx, 16, 30, '#8D5B32', 20, -24);
      roundRectPath(ctx, -30, 17, 60, 12, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = verticalGrad(ctx, -34, 20, '#FF595E', 24, -20);
      ctx.beginPath();
      ctx.moveTo(0, -34 + Math.sin(time * 12) * 3);
      ctx.quadraticCurveTo(25, -4, 18, 20);
      ctx.lineTo(-18, 20);
      ctx.quadraticCurveTo(-25, -4, 0, -34 + Math.sin(time * 12) * 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = radialShade(ctx, -2, 2, 12, '#FFD166', 28, -22);
      ctx.beginPath();
      ctx.arc(0, 6, 11, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'firework': {
      const fColors = ['#FF6B6B', '#FFB703', '#4ECDC4', '#9B7EDE'];
      for (let i = 0; i < 10; i++) {
        const a = (Math.PI * 2 * i) / 10 + time * 0.6;
        ctx.strokeStyle = fColors[i % fColors.length];
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
        ctx.lineTo(Math.cos(a) * 30, Math.sin(a) * 30);
        ctx.stroke();
        ctx.fillStyle = '#FFF3B0';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 34, Math.sin(a) * 34, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'footprint':
      ctx.fillStyle = radialShade(ctx, -4, 6, 20, '#5AA9E6', 26, -24);
      ctx.beginPath();
      ctx.ellipse(0, 10, 15, 19, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (let i = -2; i <= 2; i++) {
        ctx.fillStyle = radialShade(ctx, i * 8 - 1, -18 + Math.abs(i) * 2, 5, '#7BDFF2', 20, -22);
        ctx.beginPath();
        ctx.arc(i * 8.5, -16 + Math.abs(i) * 2.5, 4.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    case 'boat':
    default:
      ctx.fillStyle = verticalGrad(ctx, 4, 28, '#F26B5B', 24, -26);
      ctx.beginPath();
      ctx.moveTo(-38, 6);
      ctx.lineTo(38, 6);
      ctx.lineTo(24, 28);
      ctx.lineTo(-24, 28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      ctx.fillRect(-30, 12, 60, 5);
      // Mast & twin sails
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-4, 6);
      ctx.lineTo(-4, -34);
      ctx.stroke();
      ctx.lineWidth = 2.6;
      ctx.fillStyle = verticalGrad(ctx, -32, 2, '#FFFDF7', 6, -18);
      ctx.beginPath();
      ctx.moveTo(-4, -32);
      ctx.lineTo(28, 2);
      ctx.lineTo(-4, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFD166';
      ctx.beginPath();
      ctx.moveTo(-4, -26);
      ctx.lineTo(-24, 2);
      ctx.lineTo(-4, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
  }

  ctx.restore();
}
