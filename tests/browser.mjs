// The browser the page checks drive: Edge on Windows, the system's Chromium on Linux (CHROMIUM overrides the path).
import { chromium } from 'playwright-core';

/**
 * Pages draw the map at half resolution: without a graphics card a full frame takes seconds. Page layout, which the
 * checks measure, is the same. HG_SCALE=1 gives sharp screenshots.
 */
const deviceScaleFactor = Number(process.env.HG_SCALE || 0.5);

export async function launch() {
  const browser = await chromium.launch({
    ...(process.platform === 'win32' ? { channel: 'msedge' } : { executablePath: process.env.CHROMIUM || '/usr/bin/chromium' }),
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  const newPage = browser.newPage.bind(browser);
  browser.newPage = (options = {}) => newPage({ deviceScaleFactor, ...options });
  return browser;
}

/** Checks in independent parts take the wanted ones as arguments (none: all of them). */
export const wanted = (part) => {
  const parts = process.argv.slice(2).filter((a) => !a.startsWith('-'));
  return !parts.length || parts.includes(part);
};
