import * as THREE from 'three';

export const ATLAS_COLS = 16;
export const ATLAS_ROWS = 8;

/**
 * 128 diverse printable ASCII glyphs (16x8 grid) organized by visual role:
 *   0..31 : Pine foliage (dense evergreen trunks/needles & varied botanical texture)
 *  32..55 : Spiraling garlands & ribbons (wavy, ornate, looping symbols)
 *  56..71 : Glowing ornament bulbs (round, faceted, bold symbols)
 *  72..87 : Mini stars, sparks, fireworks & galaxy stars
 *  88..103: Wooden stump bark grain (vertical, structural, rugged symbols)
 * 104..119: Gift boxes & ribbons (heavy high-ink block symbols for solid non-transparent look)
 * 120..127: Drifting snowflakes & fine frost
 */
export const ASCII_GLYPHS: string[] = [
  // 0..31 Foliage (32 diverse characters)
  '@', '#', '%', '&', '*', '+', '^', '~', '=', ':', ';', '/', '\\', '|', '!', 'W',
  'M', 'Y', 'V', 'A', 'T', 'v', 'y', 'x', 'k', 't', 'f', 'r', 'i', 'l', ',', "'",
  // 32..55 Garlands & ribbons (24 diverse characters)
  '~', '=', '*', '+', 'o', 'O', '@', '#', '$', '%', '&', '^', 'S', '8', 'C', 'G',
  'U', 'Z', 'z', 's', 'c', 'e', 'a', 'w',
  // 56..71 Ornament bulbs (16 diverse characters)
  'O', '0', '@', 'Q', '8', 'D', 'B', '6', '9', 'G', 'P', 'R', '#', '*', 'o', 'C',
  // 72..87 Mini stars, sparks, topper & galaxy (16 diverse characters)
  '*', '+', 'x', 'X', '^', 'A', 'K', 'V', 'Y', '!', '?', ':', '.', "'", '`', '~',
  // 88..103 Wooden stump bark (16 diverse characters)
  '|', 'H', '#', 'I', '[', ']', '{', '}', '(', ')', '/', '\\', ':', '=', 'M', 'N',
  // 104..119 Gift boxes & ribbons — high-ink-density characters (16 diverse characters)
  '#', '@', 'W', 'M', 'B', '8', '%', '&', '$', 'H', '+', '=', 'X', '[', ']', '0',
  // 120..127 Snowflakes & frost (8 diverse characters)
  '*', '+', '.', 'o', 'x', '`', '~', ',',
];

export const GLYPH_RANGES = {
  foliage: { start: 0, count: 32 },
  garland: { start: 32, count: 24 },
  bulb: { start: 56, count: 16 },
  star: { start: 72, count: 16 },
  stump: { start: 88, count: 16 },
  gift: { start: 104, count: 16 },
  snow: { start: 120, count: 8 },
} as const;

export interface AsciiAtlasResult {
  texture: THREE.CanvasTexture;
  cols: number;
  rows: number;
}

export function createAsciiAtlasTexture(maxAnisotropy: number): AsciiAtlasResult {
  const cellSize = 128;
  const width = ATLAS_COLS * cellSize;
  const height = ATLAS_ROWS * cellSize;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  const drawGlyphs = () => {
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < ASCII_GLYPHS.length; i++) {
      const col = i % ATLAS_COLS;
      const row = Math.floor(i / ATLAS_COLS);
      const cx = col * cellSize + cellSize * 0.5;
      const cy = row * cellSize + cellSize * 0.53;
      const ch = ASCII_GLYPHS[i];

      // Slightly bolder weight for high-ink gift & foliage readability
      const isHeavy = i >= 104 && i < 120;
      const fontSize = isHeavy ? 96 : 86;

      ctx.save();
      ctx.font = `700 ${fontSize}px "JetBrains Mono", ui-monospace, Menlo, Consolas, monospace`;
      ctx.shadowColor = 'rgba(255, 255, 255, 0.55)';
      ctx.shadowBlur = isHeavy ? 12 : 9;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.fillText(ch, cx, cy);
      ctx.restore();

      ctx.save();
      ctx.font = `700 ${fontSize}px "JetBrains Mono", ui-monospace, Menlo, Consolas, monospace`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(ch, cx, cy);
      if (isHeavy) {
        // Subtle stroke thickening for gift-box glyphs so parcels look solid & opaque
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#ffffff';
        ctx.strokeText(ch, cx, cy);
      }
      ctx.restore();
    }
  };

  drawGlyphs();

  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = Math.max(1, Math.min(maxAnisotropy, 8));
  texture.generateMipmaps = true;
  texture.needsUpdate = true;

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    void document.fonts.ready.then(() => {
      drawGlyphs();
      texture.needsUpdate = true;
    });
  }

  return {
    texture,
    cols: ATLAS_COLS,
    rows: ATLAS_ROWS,
  };
}
