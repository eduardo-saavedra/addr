/**
 * Configuration loader with Zod validation
 */

import { z } from 'zod';
import * as fs from 'fs';
import * as path from 'path';
import { Config } from './types';

// Zod schema for configuration validation
const ConfigSchema = z.object({
  browser: z.object({
    debuggingPort: z.number().min(1024).max(65535).default(9222),
    timeout: z.number().min(1000).default(10000),
  }),
  sourceTabs: z.object({
    urlPatterns: z.array(z.string()).min(1),
    copyButtonSelector: z.string(),
    description: z.string().optional(),
  }),
  deluge: z.object({
    enabled: z.boolean().default(true),
    checkDuplicates: z.boolean().default(true),
  }),
  cache: z.object({
    path: z.string(),
  }),
  options: z.object({
    continueOnError: z.boolean().default(true),
    delayBetweenLinks: z.number().min(0).default(1000),
  }),
});

export class ConfigLoader {
  /**
   * Load and validate configuration from a JSON file
   */
  async load(configPath: string): Promise<Config> {
    try {
      // Resolve absolute path
      const absolutePath = path.resolve(configPath);

      // Check if file exists
      if (!fs.existsSync(absolutePath)) {
        throw new Error(`Config file not found: ${absolutePath}`);
      }

      // Read file
      const fileContent = fs.readFileSync(absolutePath, 'utf-8');

      // Parse JSON
      let jsonData: any;
      try {
        jsonData = JSON.parse(fileContent);
      } catch (error) {
        throw new Error(`Invalid JSON in config file: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }

      // Validate with Zod
      const validatedConfig = ConfigSchema.parse(jsonData);

      return validatedConfig as Config;
    } catch (error) {
      if (error instanceof z.ZodError) {
        const issues = error.issues.map(issue => 
          `  - ${issue.path.join('.')}: ${issue.message}`
        ).join('\n');
        throw new Error(`Configuration validation failed:\n${issues}`);
      }
      throw error;
    }
  }

  /**
   * Validate configuration object (useful for testing)
   */
  validate(config: unknown): Config {
    return ConfigSchema.parse(config) as Config;
  }
}
