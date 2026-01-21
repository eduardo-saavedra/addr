/**
 * Browser connector - Connects to running Chrome instance via CDP
 */

import { chromium, BrowserContext } from 'playwright';
import { Logger } from './logger';

export class BrowserConnector {
  constructor(private logger: Logger) {}

  /**
   * Connect to a running Chrome instance via Chrome DevTools Protocol
   */
  async connect(port: number = 9222): Promise<BrowserContext> {
    try {
      this.logger.debug(`Attempting to connect to Chrome on port ${port}...`);

      const browser = await chromium.connectOverCDP(`http://localhost:${port}`);
      
      // Get the default context (existing browser context)
      const contexts = browser.contexts();
      
      if (contexts.length === 0) {
        throw new Error('No browser contexts found. Make sure Chrome is running with tabs open.');
      }

      const context = contexts[0];
      
      this.logger.debug(`Connected successfully. Found ${context.pages().length} open tabs.`);
      
      return context;
    } catch (error) {
      if (error instanceof Error) {
        if (error.message.includes('ECONNREFUSED') || error.message.includes('connect')) {
          throw new Error(
            `Failed to connect to Chrome on port ${port}.\n` +
            `  Make sure Chrome is running with remote debugging enabled:\n` +
            `  \n` +
            `  Mac:\n` +
            `    /Applications/Google\\ Chrome.app/Contents/MacOS/Google\\ Chrome \\\n` +
            `      --remote-debugging-port=${port} \\\n` +
            `      --user-data-dir=/tmp/chrome-debug\n` +
            `  \n` +
            `  Linux:\n` +
            `    google-chrome --remote-debugging-port=${port} --user-data-dir=/tmp/chrome-debug\n` +
            `  \n` +
            `  Windows:\n` +
            `    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" \\\n` +
            `      --remote-debugging-port=${port} \\\n` +
            `      --user-data-dir=C:\\temp\\chrome-debug`
          );
        }
      }
      throw error;
    }
  }
}
