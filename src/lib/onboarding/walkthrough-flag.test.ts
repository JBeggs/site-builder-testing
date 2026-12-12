import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { markWalkthroughSeen, walkthroughSeen, WALKTHROUGH_STORAGE_KEY } from './walkthrough-flag';

function memoryStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => (m.has(k) ? (m.get(k) as string) : null),
    setItem: (k: string, v: string) => void m.set(k, v),
  };
}

describe('walkthrough show-once flag', () => {
  it('uses the agreed key', () => {
    assert.equal(WALKTHROUGH_STORAGE_KEY, 'sb_walkthrough_v1');
  });
  it('is unseen until skipped or completed', () => {
    const s = memoryStorage();
    assert.equal(walkthroughSeen(s), false);
    markWalkthroughSeen(s, 'skipped');
    assert.equal(walkthroughSeen(s), true);
    assert.equal(JSON.parse(s.getItem(WALKTHROUGH_STORAGE_KEY) as string).exit, 'skipped');
  });
  it('records completion', () => {
    const s = memoryStorage();
    markWalkthroughSeen(s, 'completed');
    assert.equal(JSON.parse(s.getItem(WALKTHROUGH_STORAGE_KEY) as string).exit, 'completed');
  });
});
