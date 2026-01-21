/**
 * Cache manager for storing and managing magnet links
 */

import * as fs from 'fs';
import * as path from 'path';
import { CachedMagnetLink, CacheData, CacheStats } from './types';
import { Logger } from './logger';
import { expandTilde } from './env-loader';

const CACHE_VERSION = '1.0';

export class CacheManager {
  private cache: CacheData;
  private cachePath: string;

  constructor(
    cachePath: string,
    private logger: Logger
  ) {
    this.cachePath = expandTilde(cachePath);
    this.cache = {
      version: CACHE_VERSION,
      lastUpdated: new Date().toISOString(),
      links: [],
    };
  }

  /**
   * Load cache from disk or create new if doesn't exist
   */
  async load(): Promise<CacheData> {
    try {
      // Ensure directory exists
      const dir = path.dirname(this.cachePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      // Check if cache file exists
      if (!fs.existsSync(this.cachePath)) {
        this.logger.debug('Cache file not found, creating new cache');
        this.cache = {
          version: CACHE_VERSION,
          lastUpdated: new Date().toISOString(),
          links: [],
        };
        return this.cache;
      }

      // Read and parse cache file
      const fileContent = fs.readFileSync(this.cachePath, 'utf-8');
      const data = JSON.parse(fileContent) as CacheData;

      // Validate cache version
      if (data.version !== CACHE_VERSION) {
        this.logger.warn(`Cache version mismatch (${data.version} vs ${CACHE_VERSION}), creating new cache`);
        this.cache = {
          version: CACHE_VERSION,
          lastUpdated: new Date().toISOString(),
          links: [],
        };
        return this.cache;
      }

      this.cache = data;
      this.logger.debug(`Loaded cache with ${data.links.length} links`);
      return this.cache;

    } catch (error) {
      this.logger.warn(`Failed to load cache: ${error instanceof Error ? error.message : 'Unknown error'}`);
      this.cache = {
        version: CACHE_VERSION,
        lastUpdated: new Date().toISOString(),
        links: [],
      };
      return this.cache;
    }
  }

  /**
   * Save cache to disk
   */
  async save(): Promise<void> {
    try {
      // Ensure directory exists
      const dir = path.dirname(this.cachePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      // Update timestamp
      this.cache.lastUpdated = new Date().toISOString();

      // Write to temp file first (atomic write)
      const tempPath = `${this.cachePath}.tmp`;
      fs.writeFileSync(tempPath, JSON.stringify(this.cache, null, 2), 'utf-8');

      // Rename temp to actual (atomic on most filesystems)
      fs.renameSync(tempPath, this.cachePath);

      this.logger.debug(`Cache saved to ${this.cachePath}`);

    } catch (error) {
      throw new Error(`Failed to save cache: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Add a new magnet link to cache
   */
  addLink(magnetLink: string, hash: string, sourceUrl: string): void {
    const link: CachedMagnetLink = {
      magnetLink,
      hash,
      sourceUrl,
      extractedAt: new Date().toISOString(),
      status: 'pending',
      addedToDeluge: false,
    };
    this.cache.links.push(link);
  }

  /**
   * Check if cache has link with given hash
   */
  hasLink(hash: string): boolean {
    return this.cache.links.some(l => l.hash === hash);
  }

  /**
   * Mark a link as successfully added to Deluge
   */
  markAsAdded(hash: string, timestamp?: string): void {
    const link = this.cache.links.find(l => l.hash === hash);
    if (link) {
      link.status = 'added';
      link.addedToDeluge = true;
      link.addedAt = timestamp || new Date().toISOString();
    }
  }

  /**
   * Mark a link as failed
   */
  markAsFailed(hash: string, error: string): void {
    const link = this.cache.links.find(l => l.hash === hash);
    if (link) {
      link.status = 'failed';
      link.error = error;
    }
  }

  /**
   * Mark a link as skipped (already exists)
   */
  markAsSkipped(hash: string, reason: string): void {
    const link = this.cache.links.find(l => l.hash === hash);
    if (link) {
      link.status = 'skipped';
      link.error = reason;
    }
  }

  /**
   * Get all links with status='pending'
   */
  getPendingLinks(): CachedMagnetLink[] {
    return this.cache.links.filter(l => l.status === 'pending');
  }

  /**
   * Find a link by hash
   */
  getLinkByHash(hash: string): CachedMagnetLink | null {
    return this.cache.links.find(l => l.hash === hash) || null;
  }

  /**
   * Get cache statistics
   */
  getStats(): CacheStats {
    const stats: CacheStats = {
      total: this.cache.links.length,
      pending: 0,
      added: 0,
      failed: 0,
      skipped: 0,
    };

    for (const link of this.cache.links) {
      switch (link.status) {
        case 'pending':
          stats.pending++;
          break;
        case 'added':
          stats.added++;
          break;
        case 'failed':
          stats.failed++;
          break;
        case 'skipped':
          stats.skipped++;
          break;
      }
    }

    return stats;
  }

  /**
   * Export cache report to text file
   */
  async exportReport(outputPath: string): Promise<void> {
    const stats = this.getStats();
    const lines: string[] = [];

    lines.push('Magnet Link Cache Report');
    lines.push('='.repeat(50));
    lines.push('');
    lines.push(`Generated: ${new Date().toISOString()}`);
    lines.push(`Cache file: ${this.cachePath}`);
    lines.push(`Cache version: ${this.cache.version}`);
    lines.push(`Last updated: ${this.cache.lastUpdated}`);
    lines.push('');
    lines.push('Statistics:');
    lines.push(`  Total links:    ${stats.total}`);
    lines.push(`  Pending:        ${stats.pending}`);
    lines.push(`  Added:          ${stats.added}`);
    lines.push(`  Failed:         ${stats.failed}`);
    lines.push(`  Skipped:        ${stats.skipped}`);
    lines.push('');
    lines.push('='.repeat(50));
    lines.push('');

    // Group by status
    const byStatus = {
      pending: this.cache.links.filter(l => l.status === 'pending'),
      added: this.cache.links.filter(l => l.status === 'added'),
      failed: this.cache.links.filter(l => l.status === 'failed'),
      skipped: this.cache.links.filter(l => l.status === 'skipped'),
    };

    for (const [status, links] of Object.entries(byStatus)) {
      if (links.length > 0) {
        lines.push('');
        lines.push(`${status.toUpperCase()} (${links.length}):`);
        lines.push('-'.repeat(50));
        
        for (const link of links) {
          lines.push('');
          lines.push(`Hash: ${link.hash}`);
          lines.push(`Source: ${link.sourceUrl}`);
          lines.push(`Extracted: ${link.extractedAt}`);
          if (link.addedAt) {
            lines.push(`Added: ${link.addedAt}`);
          }
          if (link.error) {
            lines.push(`Error: ${link.error}`);
          }
          lines.push(`Link: ${link.magnetLink.substring(0, 100)}...`);
        }
      }
    }

    const report = lines.join('\n');
    const expandedPath = expandTilde(outputPath);
    fs.writeFileSync(expandedPath, report, 'utf-8');
    this.logger.success(`Report exported to ${expandedPath}`);
  }

  /**
   * Normalize magnet hash to lowercase hex (40 chars)
   */
  normalizeHash(magnetLink: string): string | null {
    // Extract hash from: magnet:?xt=urn:btih:HASH
    const match = magnetLink.match(/urn:btih:([a-fA-F0-9]{40}|[a-zA-Z2-7]{32})/i);
    
    if (!match) {
      return null;
    }

    const hash = match[1];

    // If base32 (32 chars), convert to hex (40 chars)
    if (hash.length === 32) {
      return this.base32ToHex(hash).toLowerCase();
    }

    // Already hex, just lowercase
    return hash.toLowerCase();
  }

  /**
   * Convert base32 hash to hex
   * Base32 alphabet: A-Z, 2-7
   */
  private base32ToHex(base32: string): string {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    const base32Upper = base32.toUpperCase();
    
    let bits = '';
    
    // Convert each base32 character to 5 bits
    for (const char of base32Upper) {
      const value = alphabet.indexOf(char);
      if (value === -1) {
        throw new Error(`Invalid base32 character: ${char}`);
      }
      bits += value.toString(2).padStart(5, '0');
    }

    // Convert bits to hex (4 bits per hex digit)
    let hex = '';
    for (let i = 0; i < bits.length; i += 4) {
      const nibble = bits.substr(i, 4);
      hex += parseInt(nibble, 2).toString(16);
    }

    return hex;
  }

  /**
   * Get the cache path
   */
  getCachePath(): string {
    return this.cachePath;
  }
}
