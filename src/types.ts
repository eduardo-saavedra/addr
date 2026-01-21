/**
 * Type definitions for Deluge Magnet Automation
 */

export interface BrowserConfig {
  debuggingPort: number;
  timeout: number;
}

export interface SourceTabsConfig {
  urlPatterns: string[];
  copyButtonSelector: string;
  description?: string;
}

export interface DelugeConfig {
  enabled: boolean;
  checkDuplicates: boolean;
}

export interface CacheConfig {
  path: string;
}

export interface AutomationOptions {
  continueOnError: boolean;
  delayBetweenLinks: number;
}

export interface Config {
  browser: BrowserConfig;
  sourceTabs: SourceTabsConfig;
  deluge: DelugeConfig;
  cache: CacheConfig;
  options: AutomationOptions;
}

export interface CLIOptions {
  config: string;
  verbose: boolean;
  dryRun: boolean;
  extractOnly: boolean;
  addOnly: boolean;
  cacheStats: boolean;
  cacheReport?: string;
  port?: number;
}

export interface ProcessingResult {
  success: boolean;
  url: string;
  magnetLink?: string;
  error?: string;
}

// Cache-related types
export interface CachedMagnetLink {
  magnetLink: string;
  hash: string;
  sourceUrl: string;
  extractedAt: string;
  addedToDeluge: boolean;
  addedAt?: string;
  status: 'pending' | 'added' | 'failed' | 'skipped';
  error?: string;
}

export interface CacheData {
  version: string;
  lastUpdated: string;
  links: CachedMagnetLink[];
}

export interface CacheStats {
  total: number;
  pending: number;
  added: number;
  failed: number;
  skipped: number;
}

// Deluge API types
export interface AddResult {
  success: boolean;
  magnetLink: string;
  hash?: string;
  error?: string;
}

export interface DelugeCredentials {
  url: string;
  password: string;
}
