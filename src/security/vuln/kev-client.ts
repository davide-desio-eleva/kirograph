/**
 * CISA KEV (Known Exploited Vulnerabilities) client
 *
 * Downloads the KEV catalog: the CVEs CISA knows to be exploited in the wild, with the date each
 * was added. KEV is non-critical, like EPSS: on error, an empty map is returned and the caller
 * continues without it.
 *
 * Feed: https://www.cisa.gov/known-exploited-vulnerabilities-catalog
 */

import { logWarn } from '../../errors';

export const KEV_FEED_URL = 'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json';
const TIMEOUT_MS = 30000;

/** A CVE listed in KEV: the date CISA added it (YYYY-MM-DD). */
export interface KevEntry {
  dateAdded: string;
}

interface KevFeed {
  vulnerabilities?: Array<{ cveID?: unknown; dateAdded?: unknown }>;
}

/**
 * The entries of a KEV feed as a map from CVE id. Entries without a CVE id or a date are skipped.
 * Exported for the tests: no network.
 */
export function parseKevFeed(feed: unknown): Map<string, KevEntry> {
  const result = new Map<string, KevEntry>();
  const list = (feed as KevFeed | null)?.vulnerabilities;
  if (!Array.isArray(list)) return result;
  for (const item of list) {
    const cve = typeof item?.cveID === 'string' ? item.cveID.trim().toUpperCase() : '';
    const dateAdded = typeof item?.dateAdded === 'string' ? item.dateAdded : '';
    if (cve && /^\d{4}-\d{2}-\d{2}$/.test(dateAdded)) result.set(cve, { dateAdded });
  }
  return result;
}

export class KevClient {
  /** Fetch the whole KEV catalog. Returns an empty map when it cannot be read. */
  async fetchCatalog(): Promise<Map<string, KevEntry>> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await fetch(KEV_FEED_URL, { signal: controller.signal });
      if (!response.ok) {
        logWarn(`[sec:kev] KEV feed returned HTTP ${response.status}`);
        return new Map();
      }
      return parseKevFeed(await response.json());
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error);
      logWarn(`[sec:kev] KEV enrichment failed (non-critical): ${msg}`);
      return new Map();
    } finally {
      clearTimeout(timeout);
    }
  }
}
