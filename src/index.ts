#!/usr/bin/env node

/**
 * CLI entry point for Deluge Magnet Automation
 */

import { Command } from 'commander';
import * as path from 'path';
import { ConfigLoader } from './config-loader';
import { Automation } from './automation';
import { CacheManager } from './cache-manager';
import { Logger } from './logger';
import { loadEnv } from './env-loader';
import { CLIOptions } from './types';

const program = new Command();

program
  .name('deluge-magnet-automation')
  .description('Two-phase magnet link automation: extract from browser tabs and add to Deluge')
  .version('2.0.0')
  .option('-c, --config <path>', 'Path to config file', './config/config.json')
  .option('-v, --verbose', 'Enable verbose logging', false)
  .option('-p, --port <number>', 'Chrome debugging port (overrides config)')
  .option('--extract-only', 'Only extract magnet links to cache (no Deluge interaction)', false)
  .option('--add-only', 'Only add cached links to Deluge (no browser interaction)', false)
  .option('--cache-stats', 'Display cache statistics and exit', false)
  .option('--cache-report <path>', 'Export detailed cache report to file and exit')
  .action(async (options) => {
    try {
      // Load environment variables
      loadEnv();

      // Handle cache-only operations
      if (options.cacheStats || options.cacheReport) {
        await handleCacheOperations(options);
        return;
      }

      // Validate mutually exclusive options
      if (options.extractOnly && options.addOnly) {
        console.error('Error: --extract-only and --add-only are mutually exclusive');
        process.exit(1);
      }

      // Load configuration
      const configLoader = new ConfigLoader();
      const configPath = path.resolve(options.config);
      
      let config;
      try {
        config = await configLoader.load(configPath);
      } catch (error) {
        console.error('Error loading configuration:');
        console.error(error instanceof Error ? error.message : 'Unknown error');
        process.exit(1);
      }

      // Override port if specified via CLI
      if (options.port) {
        const port = parseInt(options.port, 10);
        if (isNaN(port) || port < 1024 || port > 65535) {
          console.error('Invalid port number. Must be between 1024 and 65535.');
          process.exit(1);
        }
        config.browser.debuggingPort = port;
      }

      // Build CLI options object
      const cliOptions: CLIOptions = {
        config: configPath,
        verbose: options.verbose || false,
        dryRun: false, // Removed dry-run support in v2
        extractOnly: options.extractOnly || false,
        addOnly: options.addOnly || false,
        cacheStats: false,
        cacheReport: undefined,
        port: options.port ? parseInt(options.port, 10) : undefined,
      };

      // Create and run automation
      const automation = new Automation(config, cliOptions);
      await automation.run();

    } catch (error) {
      console.error('\nError:');
      console.error(error instanceof Error ? error.message : 'Unknown error');
      
      if (options.verbose && error instanceof Error && error.stack) {
        console.error('\nStack trace:');
        console.error(error.stack);
      }
      
      process.exit(1);
    }
  });

/**
 * Handle cache-only operations (stats and reports)
 */
async function handleCacheOperations(options: any): Promise<void> {
  try {
    // Load config to get cache path
    const configLoader = new ConfigLoader();
    const configPath = path.resolve(options.config);
    const config = await configLoader.load(configPath);

    const logger = new Logger(options.verbose);
    const cacheManager = new CacheManager(config.cache.path, logger);

    // Load cache
    await cacheManager.load();

    // Display stats
    if (options.cacheStats) {
      const stats = cacheManager.getStats();
      
      console.log('\n=== CACHE STATISTICS ===\n');
      console.log(`Cache file: ${cacheManager.getCachePath()}`);
      console.log(`Total links: ${stats.total}`);
      console.log(`  Pending:   ${stats.pending}`);
      console.log(`  Added:     ${stats.added}`);
      console.log(`  Failed:    ${stats.failed}`);
      console.log(`  Skipped:   ${stats.skipped}`);
      console.log('');
    }

    // Export report
    if (options.cacheReport) {
      await cacheManager.exportReport(options.cacheReport);
      console.log(`Report exported to: ${options.cacheReport}`);
    }

  } catch (error) {
    console.error('Error handling cache operation:');
    console.error(error instanceof Error ? error.message : 'Unknown error');
    process.exit(1);
  }
}

// Parse command line arguments
program.parse();
