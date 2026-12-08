import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

interface StorybookAssetEntry {
  id: string;
  publicUrl: string;
  width: number;
  height: number;
  bytes: number;
  sha256: string;
}

describe('Wave 11 storybook-v3 Asset & Manifest Integrity', () => {
  const root = process.cwd();
  const baseDir = path.join(root, 'public/visual-v2/storybook-v3');

  it('1. manifest.json 列出的全部 14 项绘本 WebP 资产实存、尺寸达标、SHA-256 严格一致且 >= 10KB', () => {
    const manifestPath = path.join(baseDir, 'manifest.json');
    expect(fs.existsSync(manifestPath)).toBe(true);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
      version: string;
      totalAssets: number;
      assets: StorybookAssetEntry[];
    };

    expect(manifest.totalAssets).toBe(14);
    expect(manifest.assets).toHaveLength(14);

    for (const entry of manifest.assets) {
      const diskPath = path.join(root, 'public', entry.publicUrl.replace(/^\//, ''));
      expect(fs.existsSync(diskPath), `Missing asset: ${entry.publicUrl}`).toBe(true);

      const buf = fs.readFileSync(diskPath);
      expect(buf.byteLength).toBe(entry.bytes);
      expect(buf.byteLength).toBeGreaterThanOrEqual(10_000);
      expect(entry.width).toBeGreaterThanOrEqual(256);
      expect(entry.height).toBeGreaterThanOrEqual(256);

      // Verify WebP RIFF magic header
      expect(buf.subarray(0, 4).toString('ascii')).toBe('RIFF');
      expect(buf.subarray(8, 12).toString('ascii')).toBe('WEBP');

      const sha = createHash('sha256').update(buf).digest('hex');
      expect(sha).toBe(entry.sha256);
    }

    // Verify cold-press paper texture and fallback prop file exist on disk too
    expect(fs.existsSync(path.join(baseDir, 'textures/paper_noise_lowfreq.webp'))).toBe(true);
    expect(fs.existsSync(path.join(baseDir, 'props/fallback_portrait_calm.webp'))).toBe(true);
    expect(fs.existsSync(path.join(baseDir, 'storybook-v3-manifest.json'))).toBe(true);
  });

  it('2. scene-stage 既定 20 张 2.5D 舞台资产与 SCENE_STAGE_MANIFEST.json 零篡改', () => {
    const stageManifestPath = path.join(root, 'public/visual-v2/scene-stage/SCENE_STAGE_MANIFEST.json');
    expect(fs.existsSync(stageManifestPath)).toBe(true);
    const stageManifest = JSON.parse(fs.readFileSync(stageManifestPath, 'utf8')) as {
      totalAssets?: number;
      assets?: Array<{ fileName: string; sha256: string; bytes: number }>;
    };
    const items = stageManifest.assets || [];
    expect(items.length).toBe(20);

    for (const item of items) {
      const p = path.join(root, 'public/visual-v2/scene-stage', item.fileName);
      const buf = fs.readFileSync(p);
      expect(buf.byteLength).toBe(item.bytes);
      expect(createHash('sha256').update(buf).digest('hex')).toBe(item.sha256);
    }
  });
});
