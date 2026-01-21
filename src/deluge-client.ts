/**
 * Deluge API client wrapper
 * Uses @ctrl/deluge to interact with Deluge programmatically
 */

import { Deluge } from '@ctrl/deluge';
import { DelugeCredentials, AddResult } from './types';
import { Logger } from './logger';

export class DelugeClient {
  private client: Deluge;
  private connected: boolean = false;

  constructor(
    private credentials: DelugeCredentials,
    private logger: Logger
  ) {
    this.client = new Deluge({
      baseUrl: credentials.url,
      password: credentials.password,
    });
  }

  /**
   * Connect and authenticate with Deluge
   */
  async connect(): Promise<void> {
    try {
      this.logger.debug(`Attempting to connect to Deluge at ${this.credentials.url}...`);
      
      // Test connection by calling auth.login
      await this.client.login();
      
      this.connected = true;
      this.logger.success('Connected to Deluge API');
      
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      throw new Error(
        `Failed to connect to Deluge at ${this.credentials.url}\n` +
        `Error: ${errorMsg}\n\n` +
        `Please check:\n` +
        `  1. Deluge web UI is running\n` +
        `  2. URL is correct in .env (DELUGE_URL=${this.credentials.url})\n` +
        `  3. Password is correct in .env (DELUGE_PASSWORD)\n` +
        `  4. Network connectivity to the Deluge server`
      );
    }
  }

  /**
   * Disconnect from Deluge
   */
  async disconnect(): Promise<void> {
    this.connected = false;
    this.logger.debug('Disconnected from Deluge');
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.connected;
  }

  /**
   * Add a single magnet link to Deluge
   */
  async addMagnet(magnetLink: string): Promise<boolean> {
    try {
      if (!this.connected) {
        throw new Error('Not connected to Deluge. Call connect() first.');
      }

      await this.client.addTorrentMagnet(magnetLink);
      return true;

    } catch (error) {
      this.logger.debug(`Failed to add magnet: ${error instanceof Error ? error.message : 'Unknown error'}`);
      return false;
    }
  }

  /**
   * Add multiple magnet links at once
   * Returns array of results for each link
   */
  async addMagnets(magnetLinks: string[]): Promise<AddResult[]> {
    if (!this.connected) {
      throw new Error('Not connected to Deluge. Call connect() first.');
    }

    this.logger.debug(`Adding ${magnetLinks.length} magnet links to Deluge...`);

    // Add all torrents in parallel
    const results = await Promise.all(
      magnetLinks.map(async (link) => {
        try {
          await this.client.addTorrentMagnet(link);
          return { 
            success: true, 
            magnetLink: link 
          };
        } catch (error) {
          return { 
            success: false, 
            magnetLink: link, 
            error: error instanceof Error ? error.message : 'Unknown error'
          };
        }
      })
    );

    const successCount = results.filter(r => r.success).length;
    this.logger.debug(`Successfully added ${successCount}/${magnetLinks.length} torrents`);

    return results;
  }

  /**
   * Get all torrents currently in Deluge
   * Returns array of torrents with at least hash property
   */
  async getAllTorrents(): Promise<Array<{ hash: string }>> {
    if (!this.connected) {
      throw new Error('Not connected to Deluge. Call connect() first.');
    }

    try {
      const data = await this.client.getAllData();
      // getAllData returns { torrents: { [id: string]: torrent } }
      // Convert to array
      const torrents = Object.values(data.torrents || {});
      return torrents as Array<{ hash: string }>;
    } catch (error) {
      throw new Error(`Failed to get torrents: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Check if a torrent with the given hash already exists in Deluge
   */
  async hasTorrent(hash: string): Promise<boolean> {
    if (!this.connected) {
      throw new Error('Not connected to Deluge. Call connect() first.');
    }

    try {
      const data = await this.client.getAllData();
      const normalizedHash = hash.toLowerCase();
      
      // Check if any torrent has matching hash
      return data.torrents.some((t: any) => 
        t.hash && t.hash.toLowerCase() === normalizedHash
      );

    } catch (error) {
      this.logger.debug(`Failed to check torrent existence: ${error instanceof Error ? error.message : 'Unknown error'}`);
      return false;
    }
  }
}
