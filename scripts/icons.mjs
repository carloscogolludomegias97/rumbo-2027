// Genera los iconos PWA, el icono de la app y las pantallas de carga de iOS.
// Uso: node scripts/icons.mjs
// Requiere Playwright (Chromium) resoluble desde este directorio.

import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ICONS_DIR = path.join(ROOT, "public", "icons");
const SPLASH_DIR = path.join(ROOT, "public", "splash");
const APP_ICON = path.join(ROOT, "src", "app", "icon.svg");

const COLORS = {
  cobaltTop: "#1d3fa8",
  cobaltBottom: "#2f62e0",
  brick: "#e0662c",
  eucalyptus: "#0aa588",
  white: "#ffffff",
  splash: "#e9edf3",
};

// Pantallas de carga: [ancho CSS, alto CSS, densidad]. Debe coincidir con src/lib/splash.ts.
const SPLASH = [
  [430, 932, 3],
  [393, 852, 3],
  [390, 844, 3],
  [440, 956, 3],
  [402, 874, 3],
  [375, 812, 3],
  [375, 667, 2],
  [820, 1180, 2],
  [1024, 1366, 2],
];

/** Un punto de parada: relleno de color y anillo blanco. */
function stop(x, y, fill) {
  return `<circle cx="${x}" cy="${y}" r="36" fill="${fill}" stroke="${COLORS.white}" stroke-width="8"/>`;
}

/** Variante monocroma para la insignia: anillo y punto blancos, transparente lo demás. */
function monoStop(x, y) {
  return `<circle cx="${x}" cy="${y}" r="36" fill="none" stroke="${COLORS.white}" stroke-width="8"/>` +
    `<circle cx="${x}" cy="${y}" r="20" fill="${COLORS.white}"/>`;
}

/**
 * Arte del icono en viewBox 512×512.
 * @param {object} o
 * @param {number} o.size      Tamaño en píxeles del SVG.
 * @param {boolean} o.rounded  Esquinas redondeadas (solo iconos normales).
 * @param {number} o.art       Escala del arte; 0.8 deja el arte dentro de la zona segura maskable.
 * @param {boolean} o.mono     Silueta blanca sobre fondo transparente (insignia).
 */
function iconSvg({ size, rounded = false, art = 1, mono = false }) {
  const offset = 256 * (1 - art);
  const background = mono
    ? ""
    : `<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0" stop-color="${COLORS.cobaltTop}"/>` +
      `<stop offset="1" stop-color="${COLORS.cobaltBottom}"/></linearGradient></defs>` +
      `<rect width="512" height="512" rx="${rounded ? 112 : 0}" fill="url(#bg)"/>`;
  const route = `<path d="M128 384 C192 352 200 256 256 256 C312 256 320 160 384 128" fill="none" ` +
    `stroke="${COLORS.white}" stroke-width="24" stroke-linecap="round"/>`;
  const stops = mono
    ? monoStop(128, 384) + monoStop(256, 256) + monoStop(384, 128)
    : stop(128, 384, COLORS.white) + stop(256, 256, COLORS.brick) + stop(384, 128, COLORS.eucalyptus);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">` +
    background +
    `<g transform="translate(${offset} ${offset}) scale(${art})">${route}${stops}</g>` +
    `</svg>`
  );
}

function pageFor(body, style) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>` +
    `html,body{margin:0;padding:0;overflow:hidden;background:transparent}` +
    `svg{display:block}${style}</style></head><body>${body}</body></html>`;
}

async function main() {
  mkdirSync(ICONS_DIR, { recursive: true });
  mkdirSync(SPLASH_DIR, { recursive: true });

  writeFileSync(APP_ICON, iconSvg({ size: 512, rounded: true }));

  const browser = await chromium.launch();
  try {
    const renderIcon = async (file, size, opts) => {
      const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
      await page.setContent(pageFor(iconSvg({ size, ...opts }), ""));
      // Las esquinas redondeadas y la insignia necesitan fondo transparente; el resto, opaco.
      const transparent = opts.mono === true || opts.rounded === true;
      await page.screenshot({ path: path.join(ICONS_DIR, file), omitBackground: transparent, clip: { x: 0, y: 0, width: size, height: size } });
      await page.close();
    };

    await renderIcon("icon-192.png", 192, { rounded: true });
    await renderIcon("icon-512.png", 512, { rounded: true });
    await renderIcon("maskable-512.png", 512, { rounded: false, art: 0.8 });
    await renderIcon("apple-touch-icon.png", 180, { rounded: false });
    await renderIcon("badge-96.png", 96, { mono: true });

    for (const [w, h, ratio] of SPLASH) {
      const iconPx = Math.round(w * 0.24);
      const body =
        `<div style="width:${w}px;height:${h}px;display:flex;align-items:center;justify-content:center;background:${COLORS.splash}">` +
        iconSvg({ size: iconPx, rounded: true }) +
        `</div>`;
      const page = await browser.newPage({
        viewport: { width: w, height: h },
        deviceScaleFactor: ratio,
      });
      await page.setContent(pageFor(body, ""));
      await page.screenshot({ path: path.join(SPLASH_DIR, `${w * ratio}x${h * ratio}.png`), clip: { x: 0, y: 0, width: w, height: h } });
      await page.close();
    }
  } finally {
    await browser.close();
  }
  console.log("Iconos y pantallas de carga generados.");
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
