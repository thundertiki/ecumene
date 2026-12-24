// The browser the page checks drive: Edge on Windows, the system's Chromium on Linux (CHROMIUM overrides the path).
import { chromium } from 'playwright-core';

export const launch = () =>
  chromium.launch({
    ...(process.platform === 'win32' ? { channel: 'msedge' } : { executablePath: process.env.CHROMIUM || '/usr/bin/chromium' }),
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
