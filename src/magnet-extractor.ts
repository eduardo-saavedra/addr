/**
 * Magnet link extractor - Extracts magnet links from copy buttons
 */

import { Page } from 'playwright';
import { Logger } from './logger';

export class MagnetExtractor {
  constructor(private logger: Logger) {}

  /**
   * Extract magnet link from a copy button's onclick attribute
   * Expects onclick format: copy('magnet:?...')
   */
  async extract(page: Page, selector: string): Promise<string | null> {
    try {
      this.logger.debug(`Looking for button with selector: ${selector}`);

      // Find the button
      const button = page.locator(selector).first();
      
      // Check if button exists
      const count = await button.count();
      if (count === 0) {
        this.logger.debug('Button not found');
        return null;
      }

      // Get the onclick attribute
      const onclick = await button.getAttribute('onclick');
      
      if (!onclick) {
        this.logger.debug('No onclick attribute found on button');
        return null;
      }

      this.logger.debug(`Found onclick: ${onclick.substring(0, 80)}...`);

      // Extract magnet link from various patterns:
      // - copy('magnet:?...')
      // - copy("magnet:?...")
      // - navigator.clipboard.writeText('magnet:?...')
      const patterns = [
        /copy\s*\(\s*['"]?(magnet:\?[^'")\s]+)['"]?\s*\)/i,
        /writeText\s*\(\s*['"]?(magnet:\?[^'")\s]+)['"]?\s*\)/i,
        /['"]?(magnet:\?[^'")\s]+)['"]?/i,  // Fallback: any magnet link
      ];

      for (const pattern of patterns) {
        const match = onclick.match(pattern);
        if (match && match[1]) {
          const magnetLink = match[1];
          this.logger.debug(`Extracted magnet link: ${magnetLink.substring(0, 60)}...`);
          return magnetLink;
        }
      }

      this.logger.debug('Could not extract magnet link from onclick attribute');
      return null;

    } catch (error) {
      this.logger.debug(`Error extracting magnet link: ${error instanceof Error ? error.message : 'Unknown error'}`);
      return null;
    }
  }

  /**
   * Alternative method: Click the button and read from clipboard
   * (More complex, requires CDP access)
   */
  async extractViaClipboard(page: Page, selector: string): Promise<string | null> {
    try {
      this.logger.debug('Attempting to extract via clipboard...');
      
      // Click the copy button
      await page.click(selector);
      
      // Wait a bit for copy to complete
      await page.waitForTimeout(200);
      
      // Evaluate clipboard content in browser context
      const clipboardContent = await page.evaluate(async () => {
        try {
          // @ts-ignore - clipboard API exists in browser context
          return await navigator.clipboard.readText();
        } catch (e) {
          return null;
        }
      });

      if (clipboardContent && clipboardContent.startsWith('magnet:?')) {
        this.logger.debug(`Extracted from clipboard: ${clipboardContent.substring(0, 60)}...`);
        return clipboardContent;
      }

      this.logger.debug('Clipboard does not contain a magnet link');
      return null;

    } catch (error) {
      this.logger.debug(`Error reading clipboard: ${error instanceof Error ? error.message : 'Unknown error'}`);
      return null;
    }
  }

  /**
   * Validate that a string is a valid magnet link
   */
  isValidMagnetLink(link: string): boolean {
    return link.startsWith('magnet:?') && link.includes('xt=urn:btih:');
  }

  /**
   * Extract and normalize hash from magnet link
   * Returns lowercase hex hash (40 characters)
   * Handles both hex (40 chars) and base32 (32 chars) formats
   */
  extractHash(magnetLink: string): string | null {
    try {
      // Extract btih value from magnet link
      const btihMatch = magnetLink.match(/xt=urn:btih:([a-zA-Z0-9]+)/i);
      if (!btihMatch || !btihMatch[1]) {
        return null;
      }

      const hash = btihMatch[1];

      // If it's already 40 chars, it's hex - just lowercase it
      if (hash.length === 40) {
        return hash.toLowerCase();
      }

      // If it's 32 chars, it's base32 - convert to hex
      if (hash.length === 32) {
        return this.base32ToHex(hash);
      }

      // Unknown format
      this.logger.debug(`Unknown hash format (length ${hash.length}): ${hash}`);
      return null;
    } catch (error) {
      this.logger.debug(`Error extracting hash: ${error instanceof Error ? error.message : 'Unknown error'}`);
      return null;
    }
  }

  /**
   * Convert base32 hash to hex (BitTorrent v1 format)
   * Base32 uses alphabet: A-Z, 2-7
   */
  private base32ToHex(base32: string): string {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    const base32Upper = base32.toUpperCase();
    
    // Convert base32 to binary string
    let binary = '';
    for (const char of base32Upper) {
      const value = alphabet.indexOf(char);
      if (value === -1) {
        throw new Error(`Invalid base32 character: ${char}`);
      }
      binary += value.toString(2).padStart(5, '0');
    }

    // Convert binary to hex (160 bits = 40 hex chars)
    let hex = '';
    for (let i = 0; i < binary.length; i += 4) {
      const chunk = binary.substring(i, i + 4);
      if (chunk.length === 4) {
        hex += parseInt(chunk, 2).toString(16);
      }
    }

    return hex.toLowerCase();
  }
}
