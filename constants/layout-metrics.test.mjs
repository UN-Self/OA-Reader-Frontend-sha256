import test from 'node:test';
import assert from 'node:assert/strict';

import {
  BOTTOM_DOCK_LAYOUT,
  TOP_BAR_LAYOUT,
  getBottomDockHeight,
  getTabContentBottomPadding,
} from './layout-metrics.ts';

test('layout metrics keep top bar and dock more compact than previous oversized values', () => {
  assert.equal(TOP_BAR_LAYOUT.exploreTopPadding < 44, true);
  assert.equal(BOTTOM_DOCK_LAYOUT.bottomOffset < 24, true);
});

test('bottom dock helpers reserve enough space for scroll content', () => {
  const dockHeight = getBottomDockHeight();

  assert.equal(dockHeight, 56);
  assert.equal(getTabContentBottomPadding() > dockHeight, true);
});
