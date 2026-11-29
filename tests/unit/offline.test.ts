import { describe, expect, it } from 'vitest';
import { serviceWorkerSource } from '../../tools/offline/sw-plugin';

describe('service worker', () => {
  const source = serviceWorkerSource('abc123', ['index.html', 'assets/brain.glb']);

  it('precaches the shell and the listed files under a versioned cache', () => {
    expect(source).toContain("const CACHE = 'hb-abc123';");
    expect(source).toContain('["./","index.html","assets/brain.glb"]');
  });

  it('waits for the page before taking over', () => {
    expect(source).toContain("event.data === 'skip-waiting'");
    expect(source.indexOf('self.skipWaiting()')).toBeGreaterThan(source.indexOf("'message'"));
  });

  it('parses as JavaScript', () => {
    expect(() => new Function(source)).not.toThrow();
  });
});
