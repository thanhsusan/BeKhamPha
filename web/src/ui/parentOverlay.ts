import { DifficultyLevel, LEVEL_META, store, VoiceMode, WorldId } from '../state/store';
import { parentRecorder, VOICE_SLOTS, VoiceSlotId } from '../audio/parentRecorder';
import { narration } from '../audio/narration';
import { soundEngine } from '../audio/soundEngine';
import { musicEngine } from '../audio/musicEngine';
import { updateManager } from '../update/updateManager';

const WORLD_LABELS: Array<{ id: WorldId; name: string }> = [
  { id: 'town', name: 'Lái Xe & Thám Hiểm' },
  { id: 'dino', name: 'Khủng Long & Thiên Nhiên' },
  { id: 'letters', name: 'Chữ Cái & Ghép Từ' },
  { id: 'math', name: 'Toán Đếm & Thăng Bằng' },
  { id: 'logic', name: 'Đào Kho Báu & Cứu Hỏa' },
  { id: 'family', name: 'Gia Đình & Gắn Kết' },
];

export class ParentOverlay {
  private container: HTMLElement;
  private mode: 'closed' | 'gate' | 'zone' | 'sleep' = 'closed';
  private activeTab: 'settings' | 'voices' | 'progress' | 'updates' = 'settings';
  private gateQuestion = { a: 7, b: 6, answer: 13, choices: [11, 13, 15, 12] };
  private recordingSlot: VoiceSlotId | null = null;
  private recSeconds = 0;
  private recTimerId = 0;
  private slotPresence: Record<VoiceSlotId, boolean> = {
    praise: false,
    praise_2: false,
    level_up: false,
    encourage: false,
    welcome: false,
    math_good: false,
    hello_family: false,
    rest: false,
  };
  private pendingUnlockAfterGate = false;

  constructor(container: HTMLElement) {
    this.container = container;
    parentRecorder.onEvent((ev) => {
      if (ev.type === 'recording_stopped') {
        this.stopRecTimer();
        this.recordingSlot = null;
        void this.refreshVoices();
      } else if (ev.type === 'error') {
        this.stopRecTimer();
        this.recordingSlot = null;
        this.render();
        if (ev.message) {
          window.alert(ev.message);
        }
      }
    });

    store.onSleepTrigger(() => {
      this.openSleep();
    });

    updateManager.subscribe(() => {
      if (this.mode === 'zone') {
        this.render();
      }
    });
  }

  isOpen(): boolean {
    return this.mode !== 'closed';
  }

  close(): void {
    if (this.mode === 'sleep') return;
    this.stopActiveRecordingIfAny();
    this.mode = 'closed';
    this.render();
  }

  openGate(unlockSleep = false): void {
    this.pendingUnlockAfterGate = unlockSleep;
    const a = 4 + Math.floor(Math.random() * 6);
    const b = 3 + Math.floor(Math.random() * 7);
    const ans = a + b;
    const set = new Set<number>([ans]);
    while (set.size < 4) {
      set.add(Math.max(2, ans + Math.floor(Math.random() * 7) - 3));
    }
    this.gateQuestion = {
      a,
      b,
      answer: ans,
      choices: Array.from(set).sort((x, y) => x - y),
    };
    this.mode = 'gate';
    this.render();
  }

  openSleep(): void {
    this.mode = 'sleep';
    soundEngine.playLullabyChime();
    void narration.speakSlotOrFallback(
      'rest',
      'Tới giờ cho mắt nghỉ rồi, ra ôm {dad} {mom} nha con!',
      'rest_lullaby',
      'essential'
    );
    this.render();
  }

  private async refreshVoices(): Promise<void> {
    this.slotPresence = await parentRecorder.refreshCache();
    this.render();
  }

  private stopRecTimer(): void {
    if (this.recTimerId) {
      window.clearInterval(this.recTimerId);
      this.recTimerId = 0;
    }
  }

  private stopActiveRecordingIfAny(): void {
    if (this.recordingSlot) {
      parentRecorder.stopRecording(this.recordingSlot);
      this.recordingSlot = null;
      this.stopRecTimer();
    }
  }

  private render(): void {
    this.container.innerHTML = '';
    if (this.mode === 'closed') return;

    if (this.mode === 'sleep') {
      const overlay = document.createElement('div');
      overlay.className = 'sleep-overlay';
      overlay.innerHTML = `
        <div class="sleep-stars">🌙 ⭐ ✨</div>
        <h2 class="sleep-title">Giờ Cho Mắt Nghỉ Ngơi</h2>
        <p class="sleep-desc">
          ${this.escapeHtml(
            store.formatPrompt(
              '{name} đã chơi thật ngoan rồi! Bibo đi ngủ đây, hẹn gặp con buổi sau nha!'
            )
          )}
        </p>
        <button class="action-btn" id="sleep-unlock-btn">Phụ huynh mở thêm +15 phút</button>
      `;
      overlay.querySelector('#sleep-unlock-btn')?.addEventListener('click', () => {
        this.openGate(true);
      });
      this.container.appendChild(overlay);
      return;
    }

    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    const card = document.createElement('div');
    card.className = 'modal-card';

    if (this.mode === 'gate') {
      card.style.maxWidth = '520px';
      card.innerHTML = `
        <div class="modal-header">
          <h3 class="modal-title">Góc Phụ Huynh — Xác nhận người lớn</h3>
          <button class="btn-close" id="gate-close">✕</button>
        </div>
        <p style="text-align:center;font-size:17px;font-weight:800;margin:6px 0;">
          Ba Má giải phép tính nhỏ để mở khóa nha:
        </p>
        <div style="text-align:center;font-size:36px;font-weight:900;color:#E07A22;margin:8px 0;">
          ${this.gateQuestion.a} + ${this.gateQuestion.b} = ?
        </div>
        <div class="gate-choices">
          ${this.gateQuestion.choices
            .map((c) => `<button class="gate-choice" data-val="${c}">${c}</button>`)
            .join('')}
        </div>
      `;
      card.querySelector('#gate-close')?.addEventListener('click', () => {
        if (this.pendingUnlockAfterGate) {
          this.mode = 'sleep';
          this.render();
        } else {
          this.close();
        }
      });
      card.querySelectorAll('.gate-choice').forEach((btn) => {
        btn.addEventListener('click', () => {
          const val = Number((btn as HTMLElement).dataset.val);
          if (val === this.gateQuestion.answer) {
            soundEngine.playSnap();
            if (this.pendingUnlockAfterGate) {
              this.pendingUnlockAfterGate = false;
              store.extendSession(15);
              this.mode = 'closed';
              this.render();
            } else {
              this.mode = 'zone';
              void this.refreshVoices();
            }
          } else {
            soundEngine.playGentleTryAgain();
            this.openGate(this.pendingUnlockAfterGate);
          }
        });
      });
      backdrop.appendChild(card);
      this.container.appendChild(backdrop);
      return;
    }

    const st = store.getState();
    const recCount = VOICE_SLOTS.filter((s) => this.slotPresence[s.id]).length;
    const hasUpdate = updateManager.hasUpdate();
    card.innerHTML = `
      <div class="modal-header" style="margin-bottom:12px;">
        <h3 class="modal-title">Khu Vực Của Ba Má</h3>
        <button class="btn-close" id="zone-close">✕</button>
      </div>
      <div class="tab-bar" style="margin-bottom:12px;">
        <button class="tab-btn ${this.activeTab === 'settings' ? 'active' : ''}" data-tab="settings">Bé Yêu & Cài Đặt</button>
        <button class="tab-btn ${this.activeTab === 'voices' ? 'active' : ''}" data-tab="voices">Giọng Ghi Âm (${recCount}/8)</button>
        <button class="tab-btn ${this.activeTab === 'progress' ? 'active' : ''}" data-tab="progress">Tiến Độ & Cấp Độ</button>
        <button class="tab-btn ${this.activeTab === 'updates' ? 'active' : ''}" data-tab="updates">Cập Nhật${hasUpdate ? '<span class="tab-dot"></span>' : ''}</button>
      </div>
      <div id="zone-body"></div>
    `;

    card.querySelector('#zone-close')?.addEventListener('click', () => this.close());
    card.querySelectorAll('.tab-btn').forEach((b) => {
      b.addEventListener('click', () => {
        this.stopActiveRecordingIfAny();
        this.activeTab = (b as HTMLElement).dataset.tab as 'settings' | 'voices' | 'progress' | 'updates';
        if (this.activeTab === 'updates') {
          updateManager.refreshLocal();
        }
        this.render();
      });
    });

    const body = card.querySelector('#zone-body') as HTMLElement;
    if (this.activeTab === 'settings') {
      const voiceModes: Array<{ id: VoiceMode; label: string }> = [
        { id: 'parent_priority', label: 'Ưu tiên ghi âm' },
        { id: 'recorded_only', label: 'Chỉ ghi âm' },
        { id: 'bot_light', label: 'Bot miền Nam' },
        { id: 'sfx_only', label: 'Chỉ âm thanh' },
      ];
      body.innerHTML = `
        <div class="two-col-grid">
          <div class="setting-group" style="margin-bottom:0;">
            <div class="setting-row">
              <div>
                <div class="setting-label">Tên gọi của bé</div>
                <div class="setting-sub">Hiện trên tiêu đề & lời khen</div>
              </div>
              <input class="text-input" style="width:140px;" id="inp-child-name" maxlength="20" value="${this.escapeHtml(st.childName)}" />
            </div>
            <div class="setting-row">
              <div class="setting-label">Độ tuổi</div>
              <div class="pill-group">
                <button class="pill-btn ${st.ageGroup === '3-4' ? 'active' : ''}" data-age="3-4">3–4 tuổi</button>
                <button class="pill-btn ${st.ageGroup === '5-6' ? 'active' : ''}" data-age="5-6">5–6 tuổi</button>
              </div>
            </div>
            <div class="setting-row">
              <div class="setting-label">Xưng hô</div>
              <div class="pill-group" style="gap:5px;">
                <button class="pill-btn ${st.dadLabel === 'Ba' ? 'active' : ''}" data-dad="Ba">Ba</button>
                <button class="pill-btn ${st.dadLabel === 'Bố' ? 'active' : ''}" data-dad="Bố">Bố</button>
                <button class="pill-btn ${st.momLabel === 'Má' ? 'active' : ''}" data-mom="Má">Má</button>
                <button class="pill-btn ${st.momLabel === 'Mẹ' ? 'active' : ''}" data-mom="Mẹ">Mẹ</button>
              </div>
            </div>
            <div class="setting-row">
              <div class="setting-label">Hẹn giờ mắt</div>
              <div class="pill-group" style="gap:5px;">
                ${([15, 20, 30, 0] as const)
                  .map(
                    (m) =>
                      `<button class="pill-btn ${st.sessionLimitMinutes === m ? 'active' : ''}" data-limit="${m}">${m === 0 ? 'Tắt' : `${m}p`}</button>`
                  )
                  .join('')}
              </div>
            </div>
            <div class="setting-row">
              <div class="setting-label">Rung nhẹ (Haptics)</div>
              <button class="switch-btn ${st.hapticsEnabled ? 'on' : ''}" id="sw-haptic">${st.hapticsEnabled ? 'BẬT' : 'TẮT'}</button>
            </div>
          </div>

          <div class="setting-group" style="margin-bottom:0;">
            <div class="setting-row" style="flex-direction:column;align-items:flex-start;gap:6px;">
              <div>
                <div class="setting-label">Chế độ giọng nói (gần gũi với bé)</div>
                <div class="setting-sub">Đã thu ${recCount}/8 câu • Giọng bot mặc định: Nữ miền Nam</div>
              </div>
              <div class="pill-group" style="gap:6px;">
                ${voiceModes
                  .map(
                    (vm) =>
                      `<button class="pill-btn ${st.voiceMode === vm.id ? 'active' : ''}" data-vmode="${vm.id}">${vm.label}</button>`
                  )
                  .join('')}
              </div>
            </div>
            <div class="setting-row">
              <div>
                <div class="setting-label">Tần suất nói của Bot</div>
                <div class="setting-sub">Bỏ lời chào dài khi chuyển màn</div>
              </div>
              <div class="pill-group" style="gap:5px;">
                <button class="pill-btn ${st.voiceChatter === 'minimal' ? 'active' : ''}" data-chatter="minimal">Ít nói</button>
                <button class="pill-btn ${st.voiceChatter === 'normal' ? 'active' : ''}" data-chatter="normal">Đủ câu</button>
              </div>
            </div>
            <div class="setting-row">
              <div>
                <div class="setting-label">Âm lượng giọng Bot <span id="lbl-voice-vol" class="voice-cat-pill">${Math.round(st.voiceVolume * 100)}%</span></div>
                <div class="setting-sub">Chỉnh độ to nhỏ khi bot thuyết minh</div>
              </div>
              <input type="range" min="0" max="100" value="${Math.round(st.voiceVolume * 100)}" class="volume-slider" style="width:130px;" id="rng-voice-vol" />
            </div>
            <div class="setting-row">
              <div class="setting-label">Nghe thử giọng bot miền Nam</div>
              <button class="action-btn play sm" id="btn-test-voice">Nghe thử</button>
            </div>
            <div class="setting-row">
              <div class="setting-label">Âm thanh đồ chơi (SFX)</div>
              <button class="switch-btn ${st.soundEnabled ? 'on' : ''}" id="sw-sound">${st.soundEnabled ? 'BẬT' : 'TẮT'}</button>
            </div>
            <div class="setting-row">
              <div class="setting-label">Nhạc nền kalimba nhẹ</div>
              <button class="switch-btn ${st.musicEnabled ? 'on' : ''}" id="sw-music">${st.musicEnabled ? 'BẬT' : 'TẮT'}</button>
            </div>
            <div class="setting-row">
              <div class="setting-label">Âm lượng nhạc nền <span id="lbl-music-vol" class="voice-cat-pill">${Math.round(st.musicVolume * 100)}%</span></div>
              <input type="range" min="0" max="100" value="${Math.round(st.musicVolume * 100)}" class="volume-slider" style="width:130px;" id="rng-music-vol" />
            </div>
          </div>
        </div>
      `;

      const nameInp = body.querySelector('#inp-child-name') as HTMLInputElement;
      nameInp?.addEventListener('change', () => {
        store.update({ childName: nameInp.value.trim() || 'Bé yêu' });
      });
      body.querySelectorAll('[data-age]').forEach((el) => {
        el.addEventListener('click', () => {
          store.update({ ageGroup: (el as HTMLElement).dataset.age as '3-4' | '5-6' });
          this.render();
        });
      });
      body.querySelectorAll('[data-dad]').forEach((el) => {
        el.addEventListener('click', () => {
          store.update({ dadLabel: (el as HTMLElement).dataset.dad as 'Bố' | 'Ba' });
          this.render();
        });
      });
      body.querySelectorAll('[data-mom]').forEach((el) => {
        el.addEventListener('click', () => {
          store.update({ momLabel: (el as HTMLElement).dataset.mom as 'Mẹ' | 'Má' });
          this.render();
        });
      });
      body.querySelectorAll('[data-vmode]').forEach((el) => {
        el.addEventListener('click', () => {
          store.update({ voiceMode: (el as HTMLElement).dataset.vmode as VoiceMode });
          this.render();
        });
      });
      body.querySelectorAll('[data-chatter]').forEach((el) => {
        el.addEventListener('click', () => {
          store.update({
            voiceChatter: (el as HTMLElement).dataset.chatter as 'minimal' | 'normal',
          });
          this.render();
        });
      });
      body.querySelector('#sw-sound')?.addEventListener('click', () => {
        store.update({ soundEnabled: !store.getState().soundEnabled });
        this.render();
      });
      body.querySelector('#sw-music')?.addEventListener('click', () => {
        const next = !store.getState().musicEnabled;
        store.update({ musicEnabled: next });
        if (next) musicEngine.unlockAndStart();
        this.render();
      });
      const voiceVolSlider = body.querySelector('#rng-voice-vol') as HTMLInputElement | null;
      const voiceVolLbl = body.querySelector('#lbl-voice-vol');
      voiceVolSlider?.addEventListener('input', () => {
        const pct = Number(voiceVolSlider.value);
        if (voiceVolLbl) voiceVolLbl.textContent = `${pct}%`;
        store.update({ voiceVolume: pct / 100 });
      });
      const volSlider = body.querySelector('#rng-music-vol') as HTMLInputElement | null;
      const musicVolLbl = body.querySelector('#lbl-music-vol');
      volSlider?.addEventListener('input', () => {
        const pct = Number(volSlider.value);
        if (musicVolLbl) musicVolLbl.textContent = `${pct}%`;
        store.update({ musicVolume: pct / 100 });
      });
      body.querySelector('#btn-test-voice')?.addEventListener('click', () => {
        if (store.getState().voiceVolume <= 0.01) {
          window.alert('Âm lượng giọng Bot đang ở 0%. Ba Má kéo thanh trượt lên để nghe thử nha!');
          return;
        }
        const prevMode = store.getState().voiceMode;
        if (prevMode === 'sfx_only' || prevMode === 'recorded_only') {
          store.update({ voiceMode: 'parent_priority' });
        }
        narration.speak('Chào con nha! Mình chơi chút xíu hông?', {
          clipId: 'home_welcome',
          interrupt: true,
          priority: 'essential',
        });
        if (prevMode === 'sfx_only' || prevMode === 'recorded_only') {
          store.update({ voiceMode: prevMode });
        }
      });
      body.querySelector('#sw-haptic')?.addEventListener('click', () => {
        store.update({ hapticsEnabled: !store.getState().hapticsEnabled });
        this.render();
      });
      body.querySelectorAll('[data-limit]').forEach((el) => {
        el.addEventListener('click', () => {
          store.update({
            sessionLimitMinutes: Number((el as HTMLElement).dataset.limit) as 0 | 15 | 20 | 30,
          });
          this.render();
        });
      });
    } else if (this.activeTab === 'voices') {
      const banner = document.createElement('div');
      banner.className = 'voice-banner';
      banner.innerHTML = `
        <span>Đã thu <b>${recCount}/8</b> giọng thật của Ba Má — gần gũi với bé hơn giọng bot! (Tối đa 10s/câu hoặc tải file MP3/M4A/WAV)</span>
        <button class="pill-btn ${st.voiceMode === 'recorded_only' ? 'active' : ''}" id="btn-toggle-rec-only">
          ${st.voiceMode === 'recorded_only' ? 'Đang bật: Chỉ ghi âm' : 'Chỉ dùng giọng ghi âm'}
        </button>
      `;
      banner.querySelector('#btn-toggle-rec-only')?.addEventListener('click', () => {
        const next: VoiceMode =
          store.getState().voiceMode === 'recorded_only' ? 'parent_priority' : 'recorded_only';
        store.update({ voiceMode: next });
        this.render();
      });
      body.appendChild(banner);

      const grid = document.createElement('div');
      grid.className = 'voice-grid';

      for (const slot of VOICE_SLOTS) {
        const isRec = this.recordingSlot === slot.id;
        const hasRec = this.slotPresence[slot.id];
        const enabled = store.isParentSlotEnabled(slot.id);
        const cardEl = document.createElement('div');
        cardEl.className = `voice-card ${hasRec ? 'has-rec' : ''}`;
        cardEl.innerHTML = `
          <div>
            <div class="voice-card-head">
              <div class="setting-label" style="font-size:14px;">${slot.label} ${hasRec ? '✅' : ''}</div>
              <span class="voice-cat-pill">${slot.category}</span>
            </div>
            <div class="setting-sub" style="margin-top:3px;">${slot.suggestion}</div>
          </div>
          <div class="voice-actions" style="flex-wrap:wrap;">
            <button class="action-btn sm ${isRec ? 'recording' : ''}" data-rec="${slot.id}">
              ${isRec ? `Dừng (${this.recSeconds}s)` : hasRec ? 'Thu lại' : 'Ghi âm'}
            </button>
            <label class="action-btn sm play" style="display:inline-flex;align-items:center;">
              Tải file
              <input type="file" accept="audio/*" data-upload="${slot.id}" style="display:none;" />
            </label>
            ${
              hasRec
                ? `<button class="action-btn sm play" data-play="${slot.id}">Nghe</button>
                   <button class="pill-btn ${enabled ? 'active' : ''}" style="padding:4px 9px;font-size:11px;" data-slot-tog="${slot.id}">${enabled ? 'Đang dùng' : 'Tắt'}</button>
                   <button class="action-btn sm danger" data-del="${slot.id}">Xóa</button>`
                : ''
            }
          </div>
        `;
        grid.appendChild(cardEl);
      }
      body.appendChild(grid);

      body.querySelectorAll('[data-rec]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const slotId = (btn as HTMLElement).dataset.rec as VoiceSlotId;
          if (this.recordingSlot === slotId) {
            parentRecorder.stopRecording(slotId);
            this.recordingSlot = null;
            this.stopRecTimer();
            this.render();
          } else {
            this.stopActiveRecordingIfAny();
            this.recordingSlot = slotId;
            this.recSeconds = 0;
            this.stopRecTimer();
            this.recTimerId = window.setInterval(() => {
              this.recSeconds += 1;
              if (this.recSeconds >= 10) {
                parentRecorder.stopRecording(slotId);
                this.recordingSlot = null;
                this.stopRecTimer();
              }
              this.render();
            }, 1000);
            void parentRecorder.startRecording(slotId);
            this.render();
          }
        });
      });

      body.querySelectorAll('[data-upload]').forEach((inp) => {
        inp.addEventListener('change', async () => {
          const inputEl = inp as HTMLInputElement;
          const file = inputEl.files?.[0];
          const slotId = inputEl.dataset.upload as VoiceSlotId;
          if (file) {
            const ok = await parentRecorder.importAudioFile(slotId, file);
            if (ok) await this.refreshVoices();
          }
        });
      });

      body.querySelectorAll('[data-slot-tog]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const slotId = (btn as HTMLElement).dataset.slotTog as VoiceSlotId;
          store.setParentSlotEnabled(slotId, !store.isParentSlotEnabled(slotId));
          this.render();
        });
      });

      body.querySelectorAll('[data-play]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const slotId = (btn as HTMLElement).dataset.play as VoiceSlotId;
          void parentRecorder.playRecording(slotId);
        });
      });

      body.querySelectorAll('[data-del]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const slotId = (btn as HTMLElement).dataset.del as VoiceSlotId;
          await parentRecorder.deleteRecording(slotId);
          await this.refreshVoices();
        });
      });
    } else if (this.activeTab === 'progress') {
      const mins = Math.floor(st.todayPlaySeconds / 60);
      body.innerHTML = `
        <div class="stat-grid">
          <div class="stat-box"><div class="stat-value">⭐ ${store.getTotalStars()}</div><div class="stat-name">Tổng số sao</div></div>
          <div class="stat-box"><div class="stat-value">${st.tracedLetters.length}/29</div><div class="stat-name">Chữ cái đã tô</div></div>
          <div class="stat-box"><div class="stat-value">❤️ ${st.bondingCompleted}</div><div class="stat-name">Hoạt động gắn kết</div></div>
          <div class="stat-box"><div class="stat-value">${mins} phút</div><div class="stat-name">Hôm nay</div></div>
        </div>
        <div class="setting-group">
          <div class="two-col-grid">
            ${WORLD_LABELS.map((w) => {
              const prog = store.getWorldProgress(w.id);
              const pct = Math.round((prog.done / Math.max(1, prog.needed)) * 100);
              return `
                <div class="setting-row" style="border-bottom:1.5px dashed #EBDDC6;padding:6px 4px;">
                  <div>
                    <div class="setting-label" style="font-size:14px;">${w.name}</div>
                    <div style="display:flex;align-items:center;gap:8px;margin-top:4px;">
                      <span class="setting-sub">⭐ ${st.stars[w.id]}</span>
                      <div class="level-mini-bar"><div class="level-mini-fill" style="width:${pct}%;background:${LEVEL_META[prog.level].color};"></div></div>
                    </div>
                  </div>
                  <div class="pill-group" style="gap:4px;">
                    ${([1, 2, 3] as DifficultyLevel[])
                      .map(
                        (lv) =>
                          `<button class="pill-btn ${prog.level === lv ? 'active' : ''}" style="padding:4px 9px;font-size:12px;" data-wlv="${w.id}:${lv}">L${lv}</button>`
                      )
                      .join('')}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
        <div style="text-align:right;">
          <button class="action-btn sm danger" id="btn-reset-progress">Đặt lại tiến độ & cấp độ</button>
        </div>
      `;
      body.querySelectorAll('[data-wlv]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const [wId, lvStr] = ((btn as HTMLElement).dataset.wlv ?? '').split(':');
          store.setWorldLevel(wId as WorldId, Number(lvStr) as DifficultyLevel);
          this.render();
        });
      });
      body.querySelector('#btn-reset-progress')?.addEventListener('click', () => {
        if (window.confirm('Đặt lại toàn bộ số sao, cấp độ và chữ đã tô của bé?')) {
          store.resetProgress();
          this.render();
        }
      });
    } else {
      this.renderUpdatesTab(body);
    }

    backdrop.appendChild(card);
    this.container.appendChild(backdrop);
  }

  private renderUpdatesTab(body: HTMLElement): void {
    const snap = updateManager.getSnapshot();
    const { local, remote, evaluation, status, progress, message } = snap;
    const isBusy =
      status === 'checking' || status === 'downloading_patch' || status === 'downloading_apk';
    const platformText = local.isAndroidApp ? 'Android APK' : 'Bản Web Offline';
    const lastCheckedText = snap.lastCheckedAt
      ? `Kiểm tra lúc ${new Date(snap.lastCheckedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`
      : 'Chưa kiểm tra trực tuyến';
    const statusColor =
      status === 'error'
        ? '#B33A2E'
        : evaluation.hasMajorUpdate
          ? '#C84B31'
          : evaluation.hasMinorUpdate
            ? '#0E7C7B'
            : '#2F6F3E';

    body.innerHTML = `
      <div class="update-hero">
        <div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="setting-label" style="font-size:18px;">Bé Khám Phá v${this.escapeHtml(local.appVersionName)}</span>
            <span class="update-badge">${platformText}</span>
            <span class="update-badge">Build ${local.appVersionCode} • Patch #${local.webPatchVersion}</span>
            ${local.otaActive ? '<span class="update-badge minor">Đang chạy bản vá OTA</span>' : ''}
          </div>
          <div class="setting-sub" style="margin-top:4px;color:${statusColor};font-weight:700;">
            ${this.escapeHtml(message || 'Ứng dụng chơi 100% offline. Chỉ cần Wi-Fi khi Ba Má kiểm tra bản cập nhật từ GitHub.')}
          </div>
          <div class="setting-sub" style="margin-top:2px;">Nguồn: github.com/${this.escapeHtml(local.githubRepo)} • ${lastCheckedText}</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="action-btn play" id="btn-check-update" ${isBusy ? 'disabled' : ''}>
            ${status === 'checking' ? 'Đang kiểm tra...' : 'Kiểm tra cập nhật'}
          </button>
          ${
            local.isAndroidApp && local.otaActive
              ? `<button class="action-btn sm danger" id="btn-rollback-ota" ${isBusy ? 'disabled' : ''}>Khôi phục bản gốc</button>`
              : ''
          }
        </div>
      </div>

      ${
        status === 'downloading_patch' || status === 'downloading_apk'
          ? `
        <div class="setting-group" style="padding:10px 14px;">
          <div class="setting-sub" style="margin-bottom:6px;font-weight:800;">
            ${this.escapeHtml(message)}
          </div>
          <div class="update-progress-track">
            <div class="update-progress-fill ${status === 'downloading_apk' ? 'major' : ''}" style="width:${progress}%"></div>
          </div>
        </div>`
          : ''
      }

      <div class="two-col-grid">
        <div class="update-card ${evaluation.hasMinorUpdate ? 'highlight-minor' : ''}">
          <div class="voice-card-head">
            <span class="setting-label">Cập nhật nhỏ (trong app)</span>
            <span class="update-badge minor">${remote ? `Patch #${remote.webPatchVersion}` : 'OTA nhanh'}</span>
          </div>
          <div class="setting-sub">
            ${this.escapeHtml(
              evaluation.hasMinorUpdate && remote?.webPatchNotes
                ? remote.webPatchNotes
                : 'Cập nhật nhanh nội dung game, chữ cái, toán, âm thanh và giao diện (~1.6 MB) — không cần cài lại APK, giữ nguyên sao và giọng ghi âm.'
            )}
          </div>
          <div style="margin-top:auto;display:flex;gap:8px;flex-wrap:wrap;">
            ${
              evaluation.hasMinorUpdate
                ? `<button class="action-btn primary" id="btn-apply-minor" ${isBusy ? 'disabled' : ''}>Update ngay</button>`
                : `<button class="action-btn sm" disabled>${evaluation.hasMajorUpdate ? 'Cần bản lớn trước' : 'Đã mới nhất'}</button>`
            }
          </div>
        </div>

        <div class="update-card ${evaluation.hasMajorUpdate ? 'highlight-major' : ''}">
          <div class="voice-card-head">
            <span class="setting-label">Cập nhật lớn (APK mới)</span>
            <span class="update-badge major">${remote ? `v${this.escapeHtml(remote.appVersionName)}` : 'Bản cài đầy đủ'}</span>
          </div>
          <div class="setting-sub">
            ${this.escapeHtml(
              evaluation.hasMajorUpdate && remote?.apkNotes
                ? remote.apkNotes
                : 'Nâng cấp lõi ứng dụng Android, quyền mới hoặc hiệu năng đồ họa. Nhấn tải để cập nhật trực tiếp trên máy tính bảng.'
            )}
          </div>
          <div style="margin-top:auto;display:flex;gap:8px;flex-wrap:wrap;">
            ${
              evaluation.hasMajorUpdate
                ? `<button class="action-btn major-cta" id="btn-download-major" ${isBusy ? 'disabled' : ''}>Tải bản cập nhật mới ngay</button>`
                : `<button class="action-btn sm" disabled>Đã mới nhất</button>`
            }
            ${
              local.isAndroidApp && (status === 'need_install_permission' || status === 'apk_ready' || local.downloadedApkReady)
                ? `<button class="action-btn primary" id="btn-install-apk" ${isBusy ? 'disabled' : ''}>Cài đặt ngay</button>`
                : ''
            }
            <button class="action-btn sm play" id="btn-open-releases">Mở GitHub Releases</button>
          </div>
        </div>
      </div>
    `;

    body.querySelector('#btn-check-update')?.addEventListener('click', () => {
      updateManager.checkNow(false);
    });
    body.querySelector('#btn-apply-minor')?.addEventListener('click', () => {
      updateManager.applyMinorPatch();
    });
    body.querySelector('#btn-download-major')?.addEventListener('click', () => {
      updateManager.downloadMajorApk();
    });
    body.querySelector('#btn-install-apk')?.addEventListener('click', () => {
      updateManager.installDownloadedApk();
    });
    body.querySelector('#btn-rollback-ota')?.addEventListener('click', () => {
      if (window.confirm('Khôi phục về giao diện gốc đi kèm trong APK?')) {
        updateManager.rollbackPatch();
      }
    });
    body.querySelector('#btn-open-releases')?.addEventListener('click', () => {
      updateManager.openReleasePage();
    });
  }

  private escapeHtml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}
