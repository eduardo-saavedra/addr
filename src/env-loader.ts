/**
 * Environment variable loader and validator
 */

import * as dotenv from 'dotenv';
import * as path from 'path';
import * as os from 'os';

/**
 * Load environment variables from .env file
 */
export function loadEnv(): void {
  dotenv.config();
}

/**
 * Get Deluge credentials from environment variables
 */
export function getDelugeCredentials(): { url: string; password: string } {
  const url = process.env.DELUGE_URL;
  const password = process.env.DELUGE_PASSWORD;

  if (!url) {
    throw new Error(
      'DELUGE_URL environment variable is required.\n' +
      'Create a .env file with: DELUGE_URL=http://192.168.0.20:8112\n' +
      'See .env.example for reference.'
    );
  }

  if (!password) {
    throw new Error(
      'DELUGE_PASSWORD environment variable is required.\n' +
      'Add to .env file: DELUGE_PASSWORD=your_password\n' +
      'See .env.example for reference.'
    );
  }

  return { url, password };
}

/**
 * Expand tilde (~) to user home directory
 * Works on both Linux and macOS
 */
export function expandTilde(filepath: string): string {
  if (filepath.startsWith('~/')) {
    const home = os.homedir();
    return path.join(home, filepath.slice(2));
  }
  return filepath;
}

/**
 * Get the default cache path (~/Downloads/magnets-cache.json)
 */
export function getDefaultCachePath(): string {
  return expandTilde('~/Downloads/magnets-cache.json');
}
