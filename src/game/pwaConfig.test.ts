import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

interface ManifestIcon {
  src: string;
  sizes: string;
  type: string;
  purpose?: string;
}

interface WebManifest {
  id: string;
  name: string;
  short_name: string;
  description: string;
  start_url: string;
  scope: string;
  display: string;
  orientation: string;
  background_color: string;
  theme_color: string;
  icons: ManifestIcon[];
}

const ROOT = process.cwd();

function readPngDimensions(filePath: string): { width: number; height: number } {
  const buf = fs.readFileSync(filePath);
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  for (let i = 0; i < sig.length; i++) {
    assert.equal(buf[i], sig[i], `Invalid PNG signature in ${filePath}`);
  }
  assert.equal(buf.toString('ascii', 12, 16), 'IHDR', `Missing IHDR chunk in ${filePath}`);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

test('manifest.json satisfies PWABuilder and user requirements', () => {
  const manifestPath = path.join(ROOT, 'public/manifest.json');
  assert.ok(fs.existsSync(manifestPath), 'public/manifest.json must exist');

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as WebManifest;
  assert.equal(manifest.id, '/');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.display, 'fullscreen');
  assert.equal(manifest.orientation, 'any');
  assert.ok(manifest.name.length > 0);
  assert.ok(manifest.short_name.length > 0 && manifest.short_name.length <= 12);
  assert.ok(manifest.description.length > 10);
  assert.match(manifest.background_color, /^#[0-9a-fA-F]{6}$/);
  assert.match(manifest.theme_color, /^#[0-9a-fA-F]{6}$/);

  const sizes = manifest.icons.map((i) => i.sizes);
  assert.ok(sizes.includes('192x192'), 'Manifest must define a 192x192 icon');
  assert.ok(sizes.includes('512x512'), 'Manifest must define a 512x512 icon');

  for (const icon of manifest.icons) {
    assert.notEqual(icon.purpose, 'any maskable', 'Never combine any and maskable in one icon entry');
    const diskPath = path.join(ROOT, 'public', icon.src.replace(/^\//, ''));
    assert.ok(fs.existsSync(diskPath), `Icon asset missing: ${icon.src}`);

    if (icon.type === 'image/png') {
      const [w, h] = icon.sizes.split('x').map(Number);
      const dims = readPngDimensions(diskPath);
      assert.equal(dims.width, w, `${icon.src} width mismatch`);
      assert.equal(dims.height, h, `${icon.src} height mismatch`);
    }
  }

  const appleTouch = path.join(ROOT, 'public/apple-touch-icon.png');
  assert.ok(fs.existsSync(appleTouch), 'apple-touch-icon.png must exist');
  const appleDims = readPngDimensions(appleTouch);
  assert.deepEqual(appleDims, { width: 180, height: 180 });
});

test('service worker and index.html registration are wired correctly', () => {
  const swPath = path.join(ROOT, 'public/sw.js');
  assert.ok(fs.existsSync(swPath), 'public/sw.js must exist');
  const swCode = fs.readFileSync(swPath, 'utf8');
  assert.match(swCode, /addEventListener\(\s*['"]install['"]/);
  assert.match(swCode, /addEventListener\(\s*['"]activate['"]/);
  assert.match(swCode, /addEventListener\(\s*['"]fetch['"]/);
  assert.match(swCode, /\/manifest\.json/);

  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.match(html, /<link\s+rel=["']manifest["']\s+href=["']\/manifest\.json["']/);
  assert.match(html, /<link\s+rel=["']apple-touch-icon["']\s+href=["']\/apple-touch-icon\.png["']/);
  assert.match(html, /navigator\.serviceWorker\.register\(\s*['"]\/sw\.js['"]/);
});
