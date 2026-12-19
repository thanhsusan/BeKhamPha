import { describe, expect, it } from 'vitest';
import { evaluateUpdate } from '../update/updateManager';

describe('Dual-tier OTA Update evaluation', () => {
  it('returns up_to_date when remote matches local or is null', () => {
    expect(evaluateUpdate({ appVersionCode: 1, webPatchVersion: 1 }, null)).toEqual({
      kind: 'up_to_date',
      hasMajorUpdate: false,
      hasMinorUpdate: false,
    });

    expect(
      evaluateUpdate(
        { appVersionCode: 1, webPatchVersion: 2 },
        { appVersionCode: 1, appVersionName: '1.0.0', webPatchVersion: 2 }
      )
    ).toEqual({
      kind: 'up_to_date',
      hasMajorUpdate: false,
      hasMinorUpdate: false,
    });
  });

  it('detects minor OTA update when webPatchVersion increases on same appVersionCode', () => {
    expect(
      evaluateUpdate(
        { appVersionCode: 1, webPatchVersion: 1 },
        { appVersionCode: 1, appVersionName: '1.0.0', webPatchVersion: 2, minAppVersionCode: 1 }
      )
    ).toEqual({
      kind: 'minor',
      hasMajorUpdate: false,
      hasMinorUpdate: true,
    });
  });

  it('blocks incompatible minor patch when minAppVersionCode exceeds local appVersionCode', () => {
    expect(
      evaluateUpdate(
        { appVersionCode: 1, webPatchVersion: 1 },
        { appVersionCode: 1, appVersionName: '1.0.0', webPatchVersion: 2, minAppVersionCode: 2 }
      )
    ).toEqual({
      kind: 'up_to_date',
      hasMajorUpdate: false,
      hasMinorUpdate: false,
    });
  });

  it('prioritizes major APK update when remote appVersionCode is higher', () => {
    expect(
      evaluateUpdate(
        { appVersionCode: 1, webPatchVersion: 3 },
        { appVersionCode: 2, appVersionName: '1.1.0', webPatchVersion: 4 }
      )
    ).toEqual({
      kind: 'major',
      hasMajorUpdate: true,
      hasMinorUpdate: false,
    });
  });
});
