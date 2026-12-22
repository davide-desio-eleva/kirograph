import { describe, it, expect } from 'vitest';
import { computeRiskScore } from '../src/security/vuln/client';
import { parseKevFeed } from '../src/security/vuln/kev-client';

describe('computeRiskScore with CISA KEV', () => {
  it('is unchanged for a CVE not listed in KEV: the EPSS term is used', () => {
    // reachability 1.0 × (0.4 × 0.75 + 0.6 × 0.2) = 0.42 → 4.2
    expect(computeRiskScore(7.5, 0.2, 'affected', 0)).toBeCloseTo(4.2, 10);
    expect(computeRiskScore(7.5, 0.2, 'affected', 0, false)).toBeCloseTo(4.2, 10);
  });

  it('treats a KEV-listed CVE as exploited: the exploitation term is 1.0', () => {
    // reachability 1.0 × (0.4 × 0.5 + 0.6 × 1.0) = 0.8 → 8.0
    expect(computeRiskScore(5.0, 0.01, 'affected', 0, true)).toBeCloseTo(8.0, 10);
  });

  it('ranks a KEV-listed CVE above the same CVE without KEV', () => {
    const without = computeRiskScore(5.0, 0.01, 'affected', 0, false);
    const withKev = computeRiskScore(5.0, 0.01, 'affected', 0, true);
    expect(withKev).toBeGreaterThan(without);
  });

  it('keeps the 0–10 scale', () => {
    expect(computeRiskScore(10, 1, 'affected', 1, true)).toBeLessThanOrEqual(10);
  });

  it('a KEV CVE that is not reachable is still scored by its reachability', () => {
    const notAffected = computeRiskScore(5.0, 0.01, 'not_affected', 0, true);
    const affected = computeRiskScore(5.0, 0.01, 'affected', 0, true);
    expect(notAffected).toBeCloseTo(affected * 0.1, 10);
  });
});

describe('parseKevFeed', () => {
  it('reads the CVE id and the date added of each entry', () => {
    const feed = {
      title: 'CISA KEV',
      vulnerabilities: [
        { cveID: 'CVE-2021-44228', dateAdded: '2021-12-10', vendorProject: 'Apache' },
        { cveID: 'cve-2023-0001', dateAdded: '2023-02-01' },
      ],
    };
    const map = parseKevFeed(feed);
    expect(map.size).toBe(2);
    expect(map.get('CVE-2021-44228')).toEqual({ dateAdded: '2021-12-10' });
    // ids are matched in upper case
    expect(map.get('CVE-2023-0001')).toEqual({ dateAdded: '2023-02-01' });
  });

  it('skips entries without a CVE id or with a malformed date', () => {
    const map = parseKevFeed({
      vulnerabilities: [
        { dateAdded: '2021-12-10' },
        { cveID: 'CVE-2020-0001', dateAdded: 'not a date' },
        { cveID: 'CVE-2020-0002' },
        { cveID: 'CVE-2020-0003', dateAdded: '2020-01-01' },
      ],
    });
    expect([...map.keys()]).toEqual(['CVE-2020-0003']);
  });

  it('returns an empty map for anything that is not a KEV feed', () => {
    expect(parseKevFeed(null).size).toBe(0);
    expect(parseKevFeed({}).size).toBe(0);
    expect(parseKevFeed({ vulnerabilities: 'x' }).size).toBe(0);
  });
});
