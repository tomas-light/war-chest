import { type Locator, expect } from '@playwright/test';

export async function monitorHandVisibility(hand: Locator) {
  const monitor = await hand.evaluateHandle((element) => {
    const state = { appeared: element.getClientRects().length > 0 };
    const observer = new MutationObserver(() => {
      state.appeared ||= element.getClientRects().length > 0;
    });
    if (!element.parentElement) {
      throw new Error('Missing hand container');
    }

    observer.observe(element.parentElement, { childList: true });

    return { observer, state };
  });

  return async function expectHandStayedHidden() {
    const appeared = await monitor.evaluate(({ observer, state }) => {
      observer.disconnect();
      return state.appeared;
    });
    expect(appeared).toBe(false);
  };
}
