import { GameApp, PointerEventData } from '../engine/appShell';
import { soundEngine } from '../audio/soundEngine';
import { narration } from '../audio/narration';
import {
  VEHICLE_BODIES,
  VEHICLE_DECALS,
  VEHICLE_PAINTS,
  VEHICLE_ROOFS,
  VEHICLE_WHEELS,
  randomFunnyVehicle,
} from '../data/vehicleWorldData';
import { DINO_SPECIES } from '../data/dinoWorldData';
import { AdventureSave } from './adventureData';
import {
  FONT_DISPLAY,
  FunnyHatId,
  INK,
  drawCrispText,
  drawCustomVehicle,
  drawDinoSpecies,
  drawFunnyHat,
  drawGarageOptionIcon,
  drawRoundedCard,
  drawTownActionIcon,
  roundRectPath,
} from '../graphics/painter';

type PitStopTab = 'body' | 'paint_wheel' | 'roof_decal' | 'dino';

const FUNNY_HATS: Array<{ id: FunnyHatId; label: string }> = [
  { id: 'none', label: 'Không' },
  { id: 'crown', label: 'Vương Miện' },
  { id: 'cowboy', label: 'Cao Bồi' },
  { id: 'party', label: 'Tiệc Vui' },
  { id: 'propeller', label: 'Chong Chóng' },
  { id: 'chef', label: 'Đầu Bếp' },
];

export class PitStopOverlay {
  private open = false;
  private tab: PitStopTab = 'body';
  private hornBounce = 0;
  private dinoBounce = 0;
  private onChange: () => void;
  private onClose: () => void;

  constructor(callbacks: { onChange: () => void; onClose: () => void }) {
    this.onChange = callbacks.onChange;
    this.onClose = callbacks.onClose;
  }

  isOpen(): boolean {
    return this.open;
  }

  show(): void {
    this.open = true;
    this.hornBounce = 0;
    this.dinoBounce = 0;
    narration.speak('Trạm độ xe nè! Chọn kiểu xe, bánh xe và bạn khủng long rồi bấm lái tiếp nha!', {
      clipId: 'adv_pitstop_intro',
      priority: 'intro',
    });
  }

  hide(): void {
    this.open = false;
  }

  update(dt: number): void {
    if (!this.open) return;
    if (this.hornBounce > 0) this.hornBounce = Math.max(0, this.hornBounce - dt * 3.5);
    if (this.dinoBounce > 0) this.dinoBounce = Math.max(0, this.dinoBounce - dt * 3.2);
  }

  render(ctx: CanvasRenderingContext2D, save: AdventureSave, time: number): void {
    if (!this.open) return;

    // Warm translucent backdrop
    ctx.save();
    ctx.fillStyle = 'rgba(28, 36, 52, 0.42)';
    ctx.fillRect(-160, -100, 1600, 920);
    ctx.restore();

    // Main panel card (safe zones respected)
    drawRoundedCard(ctx, 96, 134, 1088, 554, 30, '#FFF8E8', INK, 8);

    // Header title
    drawCrispText(ctx, 'TRẠM ĐỘ XE & BẠN KHỦNG LONG', 300, 168, {
      size: 22,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#B54836',
    });

    // Close X button
    drawRoundedCard(ctx, 1112, 148, 54, 50, 18, '#FFD6D6', INK, 4);
    drawCrispText(ctx, '✕', 1139, 174, {
      size: 24,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#B54836',
    });

    // Left Preview Stage (x=116..470, y=194..582)
    drawRoundedCard(ctx, 116, 196, 354, 386, 26, '#E8F7FF', '#5AA9E6', 5);
    // Floor podium
    ctx.save();
    ctx.fillStyle = '#FFE4A3';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(293, 522, 146, 32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Dino buddy preview
    const dBounce = Math.sin(this.dinoBounce * Math.PI) * 34;
    drawDinoSpecies(ctx, save.dino, 210, 424, 0.72, time, dBounce, {
      hat: save.dinoHat,
      shades: save.dinoShades,
      happy: this.dinoBounce > 0.05,
    });

    // Vehicle preview
    const vBounce = Math.sin(this.hornBounce * Math.PI) * 18;
    drawCustomVehicle(ctx, save.vehicle, 336, 488 - vBounce, 1.04, time, {
      wheelSpin: time * 2.2,
      headlights: true,
      suspY: Math.sin(time * 4) * 2.5,
    });

    drawCrispText(ctx, 'Chạm xe hoặc khủng long để chơi!', 293, 560, {
      size: 14,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#6C5D52',
    });

    // Right column tabs (x=490..1100, y=196..256)
    const tabs: Array<{ id: PitStopTab; label: string; color: string }> = [
      { id: 'body', label: 'Kiểu Xe', color: '#FFCAD4' },
      { id: 'paint_wheel', label: 'Màu & Bánh', color: '#FFE599' },
      { id: 'roof_decal', label: 'Nóc & Hình', color: '#BDE0FE' },
      { id: 'dino', label: 'Khủng Long', color: '#C7F2CE' },
    ];
    tabs.forEach((t, i) => {
      const tx = 490 + i * 168;
      const active = this.tab === t.id;
      drawRoundedCard(
        ctx,
        tx,
        active ? 192 : 198,
        158,
        active ? 56 : 50,
        18,
        active ? t.color : '#F4EBDC',
        active ? '#E07A22' : INK,
        active ? 5 : 3
      );
      drawCrispText(ctx, t.label, tx + 79, active ? 221 : 224, {
        size: 18,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });
    });

    // Options grid area (x=490..1160, y=264..582)
    drawRoundedCard(ctx, 490, 264, 670, 318, 24, '#FFFDF7', '#D9CBB6', 4);
    this.renderTabContent(ctx, save, time);

    // Bottom buttons (y=600..672)
    // Dice random button
    drawRoundedCard(ctx, 116, 600, 354, 70, 22, '#FFE08A', INK, 5);
    drawTownActionIcon(ctx, 'dice', 176, 635, 0.92, time);
    drawCrispText(ctx, 'ĐỔI NGẪU NHIÊN VUI', 322, 636, {
      size: 20,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });

    // Big Green Drive CTA
    drawRoundedCard(ctx, 822, 598, 338, 72, 24, '#6BCB77', INK, 6);
    drawTownActionIcon(ctx, 'drive_go', 886, 634, 0.95, time);
    drawCrispText(ctx, 'LÁI TIẾP ▶', 1020, 635, {
      size: 26,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#FFFDF7',
      outlineColor: INK,
      outlineWidth: 4,
    });
  }

  private renderTabContent(ctx: CanvasRenderingContext2D, save: AdventureSave, time: number): void {
    if (this.tab === 'body') {
      drawCrispText(ctx, 'Chọn kiểu xe con thích nha:', 825, 294, {
        size: 18,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#6C5D52',
      });
      VEHICLE_BODIES.forEach((b, i) => {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const cx = 524 + col * 210;
        const cy = 324 + row * 124;
        const active = save.vehicle.body === b.id;
        drawRoundedCard(
          ctx,
          cx,
          cy,
          184,
          106,
          20,
          active ? '#FFF1B8' : '#FBF6EC',
          active ? '#FF9F1C' : INK,
          active ? 6 : 3
        );
        drawGarageOptionIcon(ctx, 'body', b.id, cx + 92, cy + 44, 1.0, time);
        drawCrispText(ctx, b.label, cx + 92, cy + 88, {
          size: 16,
          weight: 800,
          font: FONT_DISPLAY,
          color: INK,
        });
      });
      return;
    }

    if (this.tab === 'paint_wheel') {
      drawCrispText(ctx, 'Màu sơn xe:', 566, 294, {
        size: 18,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#6C5D52',
        align: 'left',
      });
      VEHICLE_PAINTS.forEach((p, i) => {
        const px = 562 + i * 102;
        const py = 352;
        const active = save.vehicle.paint === p.id;
        ctx.save();
        if (active) {
          ctx.fillStyle = '#FFE066';
          ctx.strokeStyle = '#FF9F1C';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(px, py, 39, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        if (p.id === 'rainbow') {
          const g = ctx.createLinearGradient(px - 28, py - 28, px + 28, py + 28);
          g.addColorStop(0, '#FF595E');
          g.addColorStop(0.25, '#FFCA3A');
          g.addColorStop(0.5, '#6BCB77');
          g.addColorStop(0.75, '#5AA9E6');
          g.addColorStop(1, '#9B7EDE');
          ctx.fillStyle = g;
        } else {
          ctx.fillStyle = p.swatch;
        }
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(px, py, 30, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        drawCrispText(ctx, p.label, px, py + 48, {
          size: 14,
          weight: 800,
          font: FONT_DISPLAY,
          color: INK,
        });
      });

      drawCrispText(ctx, 'Kiểu bánh xe (đổi cách nhún & bám bùn!):', 514, 434, {
        size: 18,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#6C5D52',
        align: 'left',
      });
      VEHICLE_WHEELS.forEach((w, i) => {
        const wx = 514 + i * 158;
        const wy = 456;
        const active = save.vehicle.wheel === w.id;
        drawRoundedCard(
          ctx,
          wx,
          wy,
          144,
          106,
          20,
          active ? '#D8F3DC' : '#FBF6EC',
          active ? '#2A9D8F' : INK,
          active ? 6 : 3
        );
        drawGarageOptionIcon(ctx, 'wheel', w.id, wx + 72, wy + 44, 0.96, time);
        drawCrispText(ctx, w.label, wx + 72, wy + 88, {
          size: 15,
          weight: 800,
          font: FONT_DISPLAY,
          color: INK,
        });
      });
      return;
    }

    if (this.tab === 'roof_decal') {
      drawCrispText(ctx, 'Phụ kiện nóc xe:', 514, 294, {
        size: 18,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#6C5D52',
        align: 'left',
      });
      VEHICLE_ROOFS.forEach((r, i) => {
        const rx = 514 + i * 105;
        const ry = 314;
        const active = save.vehicle.roof === r.id;
        drawRoundedCard(
          ctx,
          rx,
          ry,
          96,
          100,
          18,
          active ? '#D8F0FF' : '#FBF6EC',
          active ? '#5AA9E6' : INK,
          active ? 5 : 3
        );
        drawGarageOptionIcon(ctx, 'roof', r.id, rx + 48, ry + 40, 0.88, time);
        drawCrispText(ctx, r.label, rx + 48, ry + 84, {
          size: 12,
          weight: 800,
          font: FONT_DISPLAY,
          color: INK,
        });
      });

      drawCrispText(ctx, 'Hình trang trí trên cửa xe:', 514, 434, {
        size: 18,
        weight: 800,
        font: FONT_DISPLAY,
        color: '#6C5D52',
        align: 'left',
      });
      VEHICLE_DECALS.forEach((d, i) => {
        const dx = 514 + i * 126;
        const dy = 456;
        const active = save.vehicle.decal === d.id;
        drawRoundedCard(
          ctx,
          dx,
          dy,
          114,
          104,
          18,
          active ? '#FFF1B8' : '#FBF6EC',
          active ? '#FF9F1C' : INK,
          active ? 5 : 3
        );
        drawGarageOptionIcon(ctx, 'decal', d.id, dx + 57, dy + 42, 0.92, time);
        drawCrispText(ctx, d.label, dx + 57, dy + 86, {
          size: 14,
          weight: 800,
          font: FONT_DISPLAY,
          color: INK,
        });
      });
      return;
    }

    // Dino tab
    drawCrispText(ctx, 'Chọn bạn Khủng Long đồng hành:', 514, 294, {
      size: 18,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#6C5D52',
      align: 'left',
    });
    DINO_SPECIES.forEach((sp, i) => {
      const sx = 514 + i * 126;
      const sy = 314;
      const active = save.dino === sp.id;
      drawRoundedCard(
        ctx,
        sx,
        sy,
        116,
        106,
        18,
        active ? '#D8F3DC' : '#FBF6EC',
        active ? '#2A9D8F' : INK,
        active ? 5 : 3
      );
      drawDinoSpecies(ctx, sp.id, sx + 58, sy + 52, 0.36, time, 0, { happy: active });
      drawCrispText(ctx, sp.shortName, sx + 58, sy + 90, {
        size: 13,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });
    });

    drawCrispText(ctx, 'Đội nón vui cho bạn:', 514, 434, {
      size: 18,
      weight: 800,
      font: FONT_DISPLAY,
      color: '#6C5D52',
      align: 'left',
    });
    FUNNY_HATS.forEach((h, i) => {
      const hx = 514 + i * 94;
      const hy = 456;
      const active = save.dinoHat === h.id;
      drawRoundedCard(
        ctx,
        hx,
        hy,
        86,
        102,
        18,
        active ? '#FFE599' : '#FBF6EC',
        active ? '#E07A22' : INK,
        active ? 5 : 3
      );
      if (h.id === 'none') {
        ctx.save();
        ctx.strokeStyle = '#9C8A76';
        ctx.lineWidth = 3;
        roundRectPath(ctx, hx + 27, hy + 26, 32, 32, 16);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(hx + 32, hy + 31);
        ctx.lineTo(hx + 54, hy + 53);
        ctx.stroke();
        ctx.restore();
      } else {
        drawFunnyHat(ctx, h.id, hx + 43, hy + 46, 0.92, time);
      }
      drawCrispText(ctx, h.label, hx + 43, hy + 86, {
        size: 11,
        weight: 800,
        font: FONT_DISPLAY,
        color: INK,
      });
    });

    // Shades toggle pill
    const shX = 1078;
    const shY = 456;
    drawRoundedCard(
      ctx,
      shX,
      shY,
      64,
      102,
      18,
      save.dinoShades ? '#BDE0FE' : '#FBF6EC',
      save.dinoShades ? '#5AA9E6' : INK,
      save.dinoShades ? 5 : 3
    );
    drawCrispText(ctx, 'Kính', shX + 32, shY + 42, {
      size: 14,
      weight: 800,
      font: FONT_DISPLAY,
      color: INK,
    });
    drawCrispText(ctx, save.dinoShades ? 'BẬT' : 'TẮT', shX + 32, shY + 72, {
      size: 13,
      weight: 800,
      font: FONT_DISPLAY,
      color: save.dinoShades ? '#1D6FA5' : '#8A7B6D',
    });
  }

  onPointerDown(ev: PointerEventData, save: AdventureSave, app: GameApp): boolean {
    if (!this.open) return false;

    // Close X
    if (ev.x >= 1112 && ev.x <= 1166 && ev.y >= 148 && ev.y <= 198) {
      soundEngine.playWoodClack(0.7, 1.15);
      this.open = false;
      this.onClose();
      return true;
    }

    // Drive CTA
    if (ev.x >= 822 && ev.x <= 1160 && ev.y >= 598 && ev.y <= 670) {
      soundEngine.playCarHorn();
      app.particles.burstStars(990, 634, 10);
      this.open = false;
      this.onClose();
      return true;
    }

    // Randomize Dice
    if (ev.x >= 116 && ev.x <= 470 && ev.y >= 600 && ev.y <= 670) {
      save.vehicle = randomFunnyVehicle();
      const sp = DINO_SPECIES[Math.floor(Math.random() * DINO_SPECIES.length)];
      save.dino = sp.id;
      save.dinoHat = FUNNY_HATS[Math.floor(Math.random() * FUNNY_HATS.length)].id;
      save.dinoShades = Math.random() > 0.5;
      this.hornBounce = 1;
      this.dinoBounce = 1;
      soundEngine.playPartyHorn();
      app.particles.burstConfetti(310, 440, 22);
      this.onChange();
      return true;
    }

    // Preview taps
    if (ev.x >= 120 && ev.x <= 265 && ev.y >= 310 && ev.y <= 530) {
      this.dinoBounce = 1;
      soundEngine.playDinoRoar();
      return true;
    }
    if (ev.x >= 265 && ev.x <= 465 && ev.y >= 390 && ev.y <= 535) {
      this.hornBounce = 1;
      soundEngine.playCarHorn();
      return true;
    }

    // Tabs
    const tabIds: PitStopTab[] = ['body', 'paint_wheel', 'roof_decal', 'dino'];
    for (let i = 0; i < 4; i++) {
      const tx = 490 + i * 168;
      if (ev.x >= tx && ev.x <= tx + 158 && ev.y >= 190 && ev.y <= 252) {
        this.tab = tabIds[i];
        soundEngine.playPop(1.05 + i * 0.08);
        return true;
      }
    }

    // Tab content hits
    if (this.tab === 'body') {
      for (let i = 0; i < VEHICLE_BODIES.length; i++) {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const cx = 524 + col * 210;
        const cy = 324 + row * 124;
        if (ev.x >= cx && ev.x <= cx + 184 && ev.y >= cy && ev.y <= cy + 106) {
          save.vehicle.body = VEHICLE_BODIES[i].id;
          this.hornBounce = 1;
          soundEngine.playSnap();
          app.particles.burstStars(336, 460, 8);
          this.onChange();
          return true;
        }
      }
    } else if (this.tab === 'paint_wheel') {
      for (let i = 0; i < VEHICLE_PAINTS.length; i++) {
        const px = 562 + i * 102;
        if (Math.hypot(ev.x - px, ev.y - 352) <= 38) {
          save.vehicle.paint = VEHICLE_PAINTS[i].id;
          soundEngine.playBubble();
          app.particles.burstStars(336, 460, 7);
          this.onChange();
          return true;
        }
      }
      for (let i = 0; i < VEHICLE_WHEELS.length; i++) {
        const wx = 514 + i * 158;
        if (ev.x >= wx && ev.x <= wx + 144 && ev.y >= 456 && ev.y <= 562) {
          save.vehicle.wheel = VEHICLE_WHEELS[i].id;
          this.hornBounce = 1;
          soundEngine.playBoing();
          this.onChange();
          return true;
        }
      }
    } else if (this.tab === 'roof_decal') {
      for (let i = 0; i < VEHICLE_ROOFS.length; i++) {
        const rx = 514 + i * 105;
        if (ev.x >= rx && ev.x <= rx + 96 && ev.y >= 314 && ev.y <= 414) {
          save.vehicle.roof = VEHICLE_ROOFS[i].id;
          this.hornBounce = 1;
          soundEngine.playSnap();
          this.onChange();
          return true;
        }
      }
      for (let i = 0; i < VEHICLE_DECALS.length; i++) {
        const dx = 514 + i * 126;
        if (ev.x >= dx && ev.x <= dx + 114 && ev.y >= 456 && ev.y <= 560) {
          save.vehicle.decal = VEHICLE_DECALS[i].id;
          soundEngine.playPop(1.2);
          this.onChange();
          return true;
        }
      }
    } else {
      for (let i = 0; i < DINO_SPECIES.length; i++) {
        const sx = 514 + i * 126;
        if (ev.x >= sx && ev.x <= sx + 116 && ev.y >= 314 && ev.y <= 420) {
          save.dino = DINO_SPECIES[i].id;
          if (!save.rescuedDinos.includes(spId(save.dino))) {
            save.rescuedDinos.push(save.dino);
          }
          this.dinoBounce = 1;
          soundEngine.playDinoRoar();
          this.onChange();
          return true;
        }
      }
      for (let i = 0; i < FUNNY_HATS.length; i++) {
        const hx = 514 + i * 94;
        if (ev.x >= hx && ev.x <= hx + 86 && ev.y >= 456 && ev.y <= 558) {
          save.dinoHat = FUNNY_HATS[i].id;
          this.dinoBounce = 0.85;
          soundEngine.playPop(1.25);
          this.onChange();
          return true;
        }
      }
      if (ev.x >= 1078 && ev.x <= 1142 && ev.y >= 456 && ev.y <= 558) {
        save.dinoShades = !save.dinoShades;
        this.dinoBounce = 0.7;
        soundEngine.playSnap();
        this.onChange();
        return true;
      }
    }

    return true;
  }
}

function spId(id: AdventureSave['dino']): AdventureSave['dino'] {
  return id;
}
