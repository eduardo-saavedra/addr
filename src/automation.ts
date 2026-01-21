/**
 * Main automation orchestrator - Two-phase workflow
 */

import { BrowserContext, Page } from 'playwright';
import { Config, CLIOptions } from './types';
import { Logger } from './logger';
import { BrowserConnector } from './browser-connector';
import { TabFinder } from './tab-finder';
import { MagnetExtractor } from './magnet-extractor';
import { CacheManager } from './cache-manager';
import { DelugeClient } from './deluge-client';
import { getDelugeCredentials } from './env-loader';

export class Automation {
  private logger: Logger;
  private browserConnector: BrowserConnector;
  private tabFinder: TabFinder;
  private magnetExtractor: MagnetExtractor;
  private cacheManager: CacheManager;
  private delugeClient: DelugeClient | null = null;

  constructor(
    private config: Config,
    private options: CLIOptions
  ) {
    this.logger = new Logger(options.verbose);
    this.browserConnector = new BrowserConnector(this.logger);
    this.tabFinder = new TabFinder(this.logger);
    this.magnetExtractor = new MagnetExtractor(this.logger);
    this.cacheManager = new CacheManager(this.config.cache.path, this.logger);
  }

  /**
   * Run the automation workflow based on CLI options
   */
  async run(): Promise<void> {
    this.logger.header('Deluge Magnet Link Automation');

    try {
      // Determine which phases to run
      const runExtract = !this.options.addOnly;
      const runAdd = !this.options.extractOnly && this.config.deluge.enabled;

      if (this.options.extractOnly) {
        this.logger.info('Running in EXTRACT-ONLY mode');
      } else if (this.options.addOnly) {
        this.logger.info('Running in ADD-ONLY mode');
      } else {
        this.logger.info('Running in FULL mode (extract + add)');
      }

      this.logger.separator();

      // Phase 1: Extract magnet links from browser tabs
      if (runExtract) {
        await this.extractPhase();
      }

      // Phase 2: Add cached magnet links to Deluge
      if (runAdd) {
        await this.addPhase();
      }

      // Display final summary
      this.displayFinalSummary();

    } catch (error) {
      this.logger.error(`Fatal error: ${error instanceof Error ? error.message : 'Unknown error'}`);
      if (this.options.verbose && error instanceof Error && error.stack) {
        console.error(error.stack);
      }
      throw error;
    } finally {
      // Cleanup
      if (this.delugeClient) {
        try {
          await this.delugeClient.disconnect();
        } catch (error) {
          this.logger.debug('Error disconnecting from Deluge (ignoring)');
        }
      }
    }
  }

  /**
   * Phase 1: Extract magnet links from browser tabs and cache them
   */
  private async extractPhase(): Promise<void> {
    this.logger.info('\n=== PHASE 1: EXTRACT MAGNET LINKS ===\n');

    // 1. Connect to Chrome
    this.logger.info(`Connecting to Chrome on port ${this.config.browser.debuggingPort}...`);
    const context = await this.browserConnector.connect(this.config.browser.debuggingPort);
    this.logger.success('Connected to Chrome');

    // 2. Find all source tabs
    this.logger.info('Finding source tabs...');
    const sourceTabs = await this.tabFinder.findByPatterns(
      context,
      this.config.sourceTabs.urlPatterns
    );

    if (sourceTabs.length === 0) {
      this.logger.warn('No source tabs found matching the URL patterns:');
      this.config.sourceTabs.urlPatterns.forEach(pattern => {
        this.logger.info(`  - ${pattern}`);
      });
      this.logger.info('\nMake sure you have the source pages open in Chrome.');
      return;
    }

    this.logger.success(`Found ${sourceTabs.length} source tab${sourceTabs.length !== 1 ? 's' : ''}`);

    if (this.options.verbose) {
      sourceTabs.forEach((tab, i) => {
        this.logger.debug(`  [${i + 1}] ${tab.url()}`);
      });
    }

    // 3. Load existing cache
    this.logger.info('\nLoading cache...');
    await this.cacheManager.load();
    const stats = this.cacheManager.getStats();
    this.logger.info(`Cache loaded: ${stats.total} total links`);

    // 4. Process each source tab
    this.logger.info('\nExtracting magnet links...');
    this.logger.separator();

    let extractedCount = 0;
    let skippedCount = 0;
    let failedCount = 0;

    for (let i = 0; i < sourceTabs.length; i++) {
      const sourceTab = sourceTabs[i];
      const num = `[${i + 1}/${sourceTabs.length}]`;
      const url = sourceTab.url();

      try {
        this.logger.info(`\n${num} ${url}`);

        // Bring source tab to front
        await sourceTab.bringToFront();
        await this.delay(300);

        // Extract magnet link
        this.logger.debug('Extracting magnet link...');
        const magnetLink = await this.magnetExtractor.extract(
          sourceTab,
          this.config.sourceTabs.copyButtonSelector
        );

        if (!magnetLink) {
          this.logger.warn('  No magnet link found');
          failedCount++;
          continue;
        }

        // Validate magnet link
        if (!this.magnetExtractor.isValidMagnetLink(magnetLink)) {
          this.logger.warn('  Invalid magnet link format');
          failedCount++;
          continue;
        }

        const shortMagnet = magnetLink.substring(0, 60) + '...';
        this.logger.success(`  Extracted: ${shortMagnet}`);

        // Extract and normalize hash
        const hash = this.magnetExtractor.extractHash(magnetLink);
        if (!hash) {
          this.logger.warn('  Could not extract hash from magnet link');
          failedCount++;
          continue;
        }

        this.logger.debug(`  Hash: ${hash}`);

        // Check for duplicates in cache
        if (this.cacheManager.hasLink(hash)) {
          this.logger.info('  Already in cache - skipping');
          skippedCount++;
          continue;
        }

        // Add to cache
        this.cacheManager.addLink(magnetLink, hash, url);
        this.logger.success('  Added to cache');
        extractedCount++;

        // Delay before processing next link
        await this.delay(this.config.options.delayBetweenLinks);

      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : 'Unknown error';
        this.logger.error(`  Failed: ${errorMsg}`);

        if (this.options.verbose && error instanceof Error && error.stack) {
          console.error(error.stack);
        }

        failedCount++;

        // Stop if continueOnError is false
        if (!this.config.options.continueOnError) {
          this.logger.error('\nStopping due to error (continueOnError is false)');
          break;
        }
      }
    }

    // 5. Save cache
    this.logger.info('\nSaving cache...');
    await this.cacheManager.save();
    this.logger.success('Cache saved');

    // 6. Display extract summary
    this.logger.separator();
    this.logger.summary(`\nExtract Phase: ${extractedCount} new, ${skippedCount} duplicates, ${failedCount} failed`);
  }

  /**
   * Phase 2: Add cached magnet links to Deluge via API
   */
  private async addPhase(): Promise<void> {
    this.logger.info('\n=== PHASE 2: ADD TO DELUGE ===\n');

    // 1. Load cache
    this.logger.info('Loading cache...');
    await this.cacheManager.load();
    const pendingLinks = this.cacheManager.getPendingLinks();

    if (pendingLinks.length === 0) {
      this.logger.info('No pending links to add');
      return;
    }

    this.logger.success(`Found ${pendingLinks.length} pending link${pendingLinks.length !== 1 ? 's' : ''}`);

    // 2. Connect to Deluge
    this.logger.info('\nConnecting to Deluge...');
    const credentials = getDelugeCredentials();
    this.delugeClient = new DelugeClient(credentials, this.logger);
    
    await this.delugeClient.connect();
    this.logger.success('Connected to Deluge');

    // 3. Get existing torrents if duplicate checking is enabled
    let existingHashes = new Set<string>();
    if (this.config.deluge.checkDuplicates) {
      this.logger.info('Checking for existing torrents...');
      const existingTorrents = await this.delugeClient.getAllTorrents();
      existingHashes = new Set(existingTorrents.map(t => t.hash.toLowerCase()));
      this.logger.info(`Found ${existingHashes.size} existing torrent${existingHashes.size !== 1 ? 's' : ''}`);
    }

    // 4. Filter out duplicates
    const linksToAdd = pendingLinks.filter(link => {
      if (this.config.deluge.checkDuplicates && existingHashes.has(link.hash)) {
        this.logger.info(`Skipping duplicate: ${link.hash.substring(0, 16)}...`);
        this.cacheManager.markAsSkipped(link.hash, 'Already exists in Deluge');
        return false;
      }
      return true;
    });

    if (linksToAdd.length === 0) {
      this.logger.info('\nAll links already exist in Deluge');
      await this.cacheManager.save();
      return;
    }

    this.logger.info(`\nAdding ${linksToAdd.length} magnet link${linksToAdd.length !== 1 ? 's' : ''} to Deluge...`);
    this.logger.separator();

    // 5. Add all magnets at once
    const magnetLinks = linksToAdd.map(link => link.magnetLink);
    const results = await this.delugeClient.addMagnets(magnetLinks);

    // 6. Update cache with results
    let addedCount = 0;
    let failedCount = 0;

    results.forEach((result, index) => {
      const cachedLink = linksToAdd[index];
      const shortHash = cachedLink.hash.substring(0, 16) + '...';

      if (result.success) {
        this.logger.success(`Added: ${shortHash}`);
        this.cacheManager.markAsAdded(cachedLink.hash);
        addedCount++;
      } else {
        this.logger.error(`Failed: ${shortHash}`);
        this.logger.error(`  Error: ${result.error}`);
        this.cacheManager.markAsFailed(cachedLink.hash, result.error || 'Unknown error');
        failedCount++;
      }
    });

    // 7. Save cache
    this.logger.info('\nSaving cache...');
    await this.cacheManager.save();
    this.logger.success('Cache saved');

    // 8. Display add summary
    this.logger.separator();
    this.logger.summary(`\nAdd Phase: ${addedCount} added, ${failedCount} failed`);
  }

  /**
   * Display final summary of cache state
   */
  private displayFinalSummary(): void {
    this.logger.separator();
    const stats = this.cacheManager.getStats();
    
    this.logger.summary('\n=== FINAL SUMMARY ===');
    this.logger.info(`Total links in cache: ${stats.total}`);
    this.logger.info(`  Pending: ${stats.pending}`);
    this.logger.info(`  Added: ${stats.added}`);
    this.logger.info(`  Failed: ${stats.failed}`);
    this.logger.info(`  Skipped: ${stats.skipped}`);
    
    this.logger.separator();
  }

  /**
   * Utility delay function
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
