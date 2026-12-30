/**
 * Pantallas de carga de iOS. Cada una es un PNG en `public/splash/{width*ratio}x{height*ratio}.png`.
 * `width` y `height` son píxeles CSS; `ratio` es la densidad (píxeles de dispositivo por px CSS).
 */

export interface SplashScreen {
  /** Ancho en píxeles CSS. */
  width: number;
  /** Alto en píxeles CSS. */
  height: number;
  /** Píxeles de dispositivo por píxel CSS. */
  ratio: number;
}

export const SPLASH_SCREENS: SplashScreen[] = [
  { width: 430, height: 932, ratio: 3 }, // 1290x2796
  { width: 393, height: 852, ratio: 3 }, // 1179x2556
  { width: 390, height: 844, ratio: 3 }, // 1170x2532
  { width: 440, height: 956, ratio: 3 }, // 1320x2868
  { width: 402, height: 874, ratio: 3 }, // 1206x2622
  { width: 375, height: 812, ratio: 3 }, // 1125x2436
  { width: 375, height: 667, ratio: 2 }, // 750x1334
  { width: 820, height: 1180, ratio: 2 }, // 1640x2360
  { width: 1024, height: 1366, ratio: 2 }, // 2048x2732
];
