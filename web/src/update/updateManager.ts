export interface LocalVersionInfo {
  isAndroidApp: boolean;
  appVersionCode: number;
  appVersionName: string;
  bundledWebPatchVersion: number;
  webPatchVersion: number;
  otaActive: boolean;
  githubRepo: string;
  manifestUrl: string;
  canInstallPackages: boolean;
  downloadedApkReady: boolean;
}

export interface RemoteUpdateManifest {
  appVersionCode: number;
  appVersionName: string;
  minAppVersionCode?: number;
  webPatchVersion: number;
  webPatchUrl?: string;
  webPatchSha256?: string;
  webPatchNotes?: string;
  apkUrl?: string;
  apkSha256?: string;
  apkNotes?: string;
  latestTag?: string;
  releasePageUrl?: string;
  forceMajorUpdate?: boolean;
  updatedAt?: string;
}

export interface UpdateEvaluation {
  kind: 'up_to_date' | 'minor' | 'major';
  hasMajorUpdate: boolean;
  hasMinorUpdate: boolean;
}

export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'up_to_date'
  | 'available'
  | 'downloading_patch'
  | 'patch_ready'
  | 'downloading_apk'
  | 'apk_ready'
  | 'need_install_permission'
  | 'error';

export interface UpdateSnapshot {
  status: UpdateStatus;
  progress: number;
  message: string;
  local: LocalVersionInfo;
  remote: RemoteUpdateManifest | null;
  evaluation: UpdateEvaluation;
  lastCheckedAt: number | null;
  silent: boolean;
}

interface UpdateBridge {
  getUpdateInfo?: () => string;
  checkForUpdates?: (manifestUrl: string) => void;
  downloadWebPatch?: (
    url: string,
    patchVersion: number,
    expectedSha256: string,
    targetAppVersionCode: number
  ) => void;
  downloadAndInstallApk?: (apkUrl: string, expectedSha256: string) => void;
  installDownloadedApk?: () => void;
  clearWebPatch?: () => boolean;
  reloadApp?: () => void;
  openExternalUrl?: (url: string) => void;
}

function getBridge(): UpdateBridge | null {
  if (typeof window === 'undefined') return null;
  return (window as unknown as { AndroidBridge?: UpdateBridge }).AndroidBridge ?? null;
}

function getFallbackMeta(): {
  appVersionCode: number;
  appVersionName: string;
  webPatchVersion: number;
  githubRepo: string;
} {
  const code = typeof __APP_VERSION_CODE__ !== 'undefined' ? __APP_VERSION_CODE__ : 1;
  const name = typeof __APP_VERSION_NAME__ !== 'undefined' ? __APP_VERSION_NAME__ : '1.0.0';
  const patch = typeof __WEB_PATCH_VERSION__ !== 'undefined' ? __WEB_PATCH_VERSION__ : 1;
  const repo = typeof __GITHUB_REPO__ !== 'undefined' ? __GITHUB_REPO__ : 'thanhsusan/BeKhamPha';
  return { appVersionCode: code, appVersionName: name, webPatchVersion: patch, githubRepo: repo };
}

export function evaluateUpdate(
  local: Pick<LocalVersionInfo, 'appVersionCode' | 'webPatchVersion'>,
  remote: RemoteUpdateManifest | null
): UpdateEvaluation {
  if (!remote) {
    return { kind: 'up_to_date', hasMajorUpdate: false, hasMinorUpdate: false };
  }
  const hasMajorUpdate = remote.appVersionCode > local.appVersionCode;
  const minApp = remote.minAppVersionCode ?? 1;
  const patchCompatible = minApp <= local.appVersionCode;
  const hasMinorUpdate =
    !hasMajorUpdate && patchCompatible && remote.webPatchVersion > local.webPatchVersion;

  if (hasMajorUpdate) {
    return { kind: 'major', hasMajorUpdate: true, hasMinorUpdate: false };
  }
  if (hasMinorUpdate) {
    return { kind: 'minor', hasMajorUpdate: false, hasMinorUpdate: true };
  }
  return { kind: 'up_to_date', hasMajorUpdate: false, hasMinorUpdate: false };
}

export function canHotPatchRelease(
  local: Pick<LocalVersionInfo, 'appVersionCode' | 'webPatchVersion'>,
  remote: RemoteUpdateManifest | null
): boolean {
  if (!remote || !remote.webPatchUrl) return false;
  const minApp = remote.minAppVersionCode ?? 1;
  return minApp <= local.appVersionCode && remote.webPatchVersion > local.webPatchVersion;
}

class UpdateManager {
  private listeners = new Set<() => void>();
  private state: UpdateSnapshot;
  private boundNativeEvents = false;
  private autoChecked = false;

  constructor() {
    const local = this.readLocalInfo();
    this.state = {
      status: 'idle',
      progress: 0,
      message: '',
      local,
      remote: null,
      evaluation: { kind: 'up_to_date', hasMajorUpdate: false, hasMinorUpdate: false },
      lastCheckedAt: null,
      silent: false,
    };
    this.bindNativeEvents();
  }

  private readLocalInfo(): LocalVersionInfo {
    const fb = getFallbackMeta();
    const manifestUrl = `https://raw.githubusercontent.com/${fb.githubRepo}/main/remote/update.json`;
    const bridge = getBridge();
    if (bridge?.getUpdateInfo) {
      try {
        const parsed = JSON.parse(bridge.getUpdateInfo()) as Partial<LocalVersionInfo>;
        return {
          isAndroidApp: true,
          appVersionCode: parsed.appVersionCode ?? fb.appVersionCode,
          appVersionName: parsed.appVersionName ?? fb.appVersionName,
          bundledWebPatchVersion: parsed.bundledWebPatchVersion ?? fb.webPatchVersion,
          webPatchVersion: Math.max(parsed.webPatchVersion ?? 0, fb.webPatchVersion),
          otaActive: Boolean(parsed.otaActive),
          githubRepo: parsed.githubRepo ?? fb.githubRepo,
          manifestUrl: parsed.manifestUrl ?? manifestUrl,
          canInstallPackages: Boolean(parsed.canInstallPackages),
          downloadedApkReady: Boolean(parsed.downloadedApkReady),
        };
      } catch {
        // Fallback below
      }
    }
    return {
      isAndroidApp: false,
      appVersionCode: fb.appVersionCode,
      appVersionName: fb.appVersionName,
      bundledWebPatchVersion: fb.webPatchVersion,
      webPatchVersion: fb.webPatchVersion,
      otaActive: false,
      githubRepo: fb.githubRepo,
      manifestUrl,
      canInstallPackages: false,
      downloadedApkReady: false,
    };
  }

  private bindNativeEvents(): void {
    if (typeof window === 'undefined' || this.boundNativeEvents) return;
    this.boundNativeEvents = true;
    const w = window as unknown as {
      __onUpdateEvent?: (rawJson: string) => void;
    };
    w.__onUpdateEvent = (rawJson: string) => {
      try {
        const ev = JSON.parse(rawJson) as {
          type: string;
          percent?: number;
          message?: string;
          manifest?: RemoteUpdateManifest;
          webPatchVersion?: number;
        };
        this.handleNativeEvent(ev);
      } catch {
        // ignore malformed event
      }
    };
  }

  private handleNativeEvent(ev: {
    type: string;
    percent?: number;
    message?: string;
    manifest?: RemoteUpdateManifest;
    webPatchVersion?: number;
  }): void {
    switch (ev.type) {
      case 'checking':
        if (!this.state.silent) {
          this.patch({ status: 'checking', message: 'Đang kiểm tra bản mới trên GitHub...' });
        }
        break;
      case 'check_result':
        if (ev.manifest) {
          this.applyManifest(ev.manifest);
        }
        break;
      case 'check_error':
        if (this.state.silent) {
          this.patch({ status: 'idle', message: '', silent: false });
        } else {
          this.patch({
            status: 'error',
            message: ev.message || 'Chưa kết nối được GitHub (máy đang offline?).',
            lastCheckedAt: Date.now(),
          });
        }
        break;
      case 'patch_progress':
        this.patch({
          status: 'downloading_patch',
          progress: ev.percent ?? 0,
          message: `Đang tải bản cập nhật nhỏ (${ev.percent ?? 0}%)...`,
        });
        break;
      case 'patch_ready':
        this.patch({
          status: 'patch_ready',
          progress: 100,
          message: 'Đã cập nhật xong! Đang mở lại app...',
        });
        window.setTimeout(() => {
          const b = getBridge();
          if (b?.reloadApp) b.reloadApp();
          else window.location.reload();
        }, 700);
        break;
      case 'patch_error':
        this.patch({
          status: 'error',
          message: ev.message || 'Không tải được bản cập nhật nhỏ.',
        });
        break;
      case 'apk_progress':
        this.patch({
          status: 'downloading_apk',
          progress: ev.percent ?? 0,
          message: `Đang tải bản cài đặt mới (${ev.percent ?? 0}%)...`,
        });
        break;
      case 'apk_ready':
        this.patch({
          status: 'apk_ready',
          progress: 100,
          local: this.readLocalInfo(),
          message: 'Đã tải xong APK mới! Đang mở trình cài đặt Android...',
        });
        break;
      case 'need_install_permission':
        this.patch({
          status: 'need_install_permission',
          local: this.readLocalInfo(),
          message:
            ev.message ||
            'Bật quyền cài đặt từ ứng dụng này trong Cài đặt, sau đó bấm "Cài đặt ngay".',
        });
        break;
      case 'apk_error':
        this.patch({
          status: 'error',
          message: ev.message || 'Không tải được file APK mới.',
        });
        break;
    }
  }

  private applyManifest(manifest: RemoteUpdateManifest): void {
    const local = this.readLocalInfo();
    const evaluation = evaluateUpdate(local, manifest);
    this.patch({
      local,
      remote: manifest,
      evaluation,
      lastCheckedAt: Date.now(),
      silent: false,
      progress: 0,
      status: evaluation.kind === 'up_to_date' ? 'up_to_date' : 'available',
      message:
        evaluation.kind === 'major'
          ? `Có phiên bản lớn mới v${manifest.appVersionName}!`
          : evaluation.kind === 'minor'
            ? `Có bản cập nhật nhỏ mới (#${manifest.webPatchVersion})!`
            : 'Bé đang chơi phiên bản mới nhất rồi!',
    });
  }

  private patch(partial: Partial<UpdateSnapshot>): void {
    this.state = { ...this.state, ...partial };
    this.listeners.forEach((fn) => fn());
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  getSnapshot(): UpdateSnapshot {
    return this.state;
  }

  hasUpdate(): boolean {
    return this.state.evaluation.hasMajorUpdate || this.state.evaluation.hasMinorUpdate;
  }

  refreshLocal(): void {
    const local = this.readLocalInfo();
    const evaluation = evaluateUpdate(local, this.state.remote);
    this.patch({ local, evaluation });
  }

  silentAutoCheck(): void {
    if (this.autoChecked || typeof window === 'undefined') return;
    this.autoChecked = true;
    window.setTimeout(() => {
      if (navigator.onLine === false) return;
      this.checkNow(true);
    }, 2600);
  }

  checkNow(silent = false): void {
    if (this.state.status === 'checking' || this.state.status === 'downloading_apk' || this.state.status === 'downloading_patch') {
      return;
    }
    const local = this.readLocalInfo();
    this.patch({ local, silent });

    const bridge = getBridge();
    if (bridge?.checkForUpdates) {
      bridge.checkForUpdates(local.manifestUrl);
      return;
    }

    // Standalone Web browser check
    if (!silent) {
      this.patch({ status: 'checking', message: 'Đang kiểm tra bản mới trên GitHub...' });
    }
    const url = `${local.manifestUrl}${local.manifestUrl.includes('?') ? '&' : '?'}t=${Date.now()}`;
    fetch(url, { cache: 'no-store' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<RemoteUpdateManifest>;
      })
      .then((manifest) => {
        this.applyManifest(manifest);
      })
      .catch(() => {
        if (silent) {
          this.patch({ status: 'idle', message: '', silent: false });
        } else {
          this.patch({
            status: 'error',
            lastCheckedAt: Date.now(),
            message: 'Chưa kết nối được GitHub (có thể đang offline hoặc chưa xuất bản bản đầu tiên).',
          });
        }
      });
  }

  applyMinorPatch(): void {
    const remote = this.state.remote;
    if (!remote?.webPatchUrl) return;
    const bridge = getBridge();
    if (bridge?.downloadWebPatch) {
      this.patch({ status: 'downloading_patch', progress: 0, message: 'Đang bắt đầu tải bản vá nhỏ...' });
      bridge.downloadWebPatch(
        remote.webPatchUrl,
        remote.webPatchVersion,
        remote.webPatchSha256 ?? '',
        remote.appVersionCode
      );
      return;
    }
    // Web standalone fallback: open latest HTML download link
    this.openUrl(remote.webPatchUrl);
  }

  downloadMajorApk(): void {
    const remote = this.state.remote;
    if (!remote?.apkUrl) {
      this.openReleasePage();
      return;
    }
    const bridge = getBridge();
    if (bridge?.downloadAndInstallApk) {
      this.patch({ status: 'downloading_apk', progress: 0, message: 'Đang bắt đầu tải APK mới...' });
      bridge.downloadAndInstallApk(remote.apkUrl, remote.apkSha256 ?? '');
      return;
    }
    this.openUrl(remote.apkUrl);
  }

  installDownloadedApk(): void {
    const bridge = getBridge();
    if (bridge?.installDownloadedApk) {
      bridge.installDownloadedApk();
    } else if (this.state.remote?.apkUrl) {
      this.openUrl(this.state.remote.apkUrl);
    }
  }

  rollbackPatch(): void {
    const bridge = getBridge();
    if (bridge?.clearWebPatch) {
      bridge.clearWebPatch();
      if (bridge.reloadApp) bridge.reloadApp();
      else window.location.reload();
    }
  }

  openReleasePage(): void {
    const remote = this.state.remote;
    const fallback = `https://github.com/${this.state.local.githubRepo}/releases/latest`;
    this.openUrl(remote?.releasePageUrl || fallback);
  }

  private openUrl(url: string): void {
    const bridge = getBridge();
    if (bridge?.openExternalUrl) {
      bridge.openExternalUrl(url);
    } else if (typeof window !== 'undefined') {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  }
}

export const updateManager = new UpdateManager();
