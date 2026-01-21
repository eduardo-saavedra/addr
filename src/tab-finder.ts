/**
 * Tab finder - Find browser tabs by URL patterns
 */

import { BrowserContext, Page } from 'playwright';
import { Logger } from './logger';

export class TabFinder {
  constructor(private logger: Logger) {}

  /**
   * Find all tabs matching the given URL patterns
   */
  async findByPatterns(context: BrowserContext, patterns: string[]): Promise<Page[]> {
    const allPages = context.pages();
    const matchedPages: Page[] = [];

    for (const pattern of patterns) {
      const regex = this.patternToRegex(pattern);
      
      for (const page of allPages) {
        const url = page.url();
        if (regex.test(url) && !matchedPages.includes(page)) {
          matchedPages.push(page);
          this.logger.debug(`Matched tab: ${url} (pattern: ${pattern})`);
        }
      }
    }

    return matchedPages;
  }

  /**
   * Find the first tab matching the given URL pattern
   */
  async findByPattern(context: BrowserContext, pattern: string): Promise<Page | null> {
    const allPages = context.pages();
    const regex = this.patternToRegex(pattern);

    for (const page of allPages) {
      const url = page.url();
      if (regex.test(url)) {
        this.logger.debug(`Matched tab: ${url} (pattern: ${pattern})`);
        return page;
      }
    }

    this.logger.debug(`No tab matched pattern: ${pattern}`);
    return null;
  }

  /**
   * Get all open tabs
   */
  getAllTabs(context: BrowserContext): Page[] {
    return context.pages();
  }

  /**
   * Convert a URL pattern with wildcards to a RegExp
   * Supports:
   * - * for any characters within a segment
   * - ** for any characters including slashes
   * - Literal URLs
   */
  private patternToRegex(pattern: string): RegExp {
    // Escape special regex characters except * and ?
    let regexPattern = pattern
      .replace(/[.+^${}()|[\]\\]/g, '\\$&')  // Escape special chars
      .replace(/\*\*/g, '___DOUBLESTAR___')  // Temp placeholder for **
      .replace(/\*/g, '[^/]*')               // * matches anything except /
      .replace(/___DOUBLESTAR___/g, '.*')    // ** matches anything including /
      .replace(/\?/g, '.');                  // ? matches single char

    return new RegExp(`^${regexPattern}$`, 'i');
  }
}
