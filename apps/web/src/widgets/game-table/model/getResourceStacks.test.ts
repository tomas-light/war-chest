import type { GameViewPlayerBattlefieldResources } from '@war-chest/game-engine';
import { describe, expect, test } from 'vitest';
import { getResourceStacks } from './getResourceStacks';

const EMPTY_RESOURCES: GameViewPlayerBattlefieldResources = {
  bagCount: null,
  discard: [],
  eliminated: [],
  hand: null,
  handCount: 0,
  playerId: 'player-one',
  supply: [],
};

describe('getResourceStacks', () => {
  test('groups all face-down discards before public coins without revealing their faces', () => {
    const { discard } = getResourceStacks({
      ...EMPTY_RESOURCES,
      discard: [
        { coin: { kind: 'unit', unitId: 'archer' }, faceUp: true },
        { coin: { kind: 'unit', unitId: 'archer' }, faceUp: false },
        { coin: { kind: 'royal' }, faceUp: true },
        { coin: null, faceUp: false },
        { coin: { kind: 'unit', unitId: 'archer' }, faceUp: true },
      ],
    });

    expect(discard).toEqual([
      { coin: null, count: 2, key: 'hidden' },
      { coin: { kind: 'unit', unitId: 'archer' }, count: 2, key: 'archer' },
      { coin: { kind: 'royal' }, count: 1, key: 'royal' },
    ]);
  });

  test('omits exhausted supplies and preserves the original total for each remaining unit', () => {
    const { supply } = getResourceStacks({
      ...EMPTY_RESOURCES,
      supply: [
        { count: 0, total: 5, unitId: 'archer' },
        { count: 2, total: 4, unitId: 'knight' },
      ],
    });

    expect(supply).toEqual([
      {
        coin: { kind: 'unit', unitId: 'knight' },
        count: 2,
        key: 'knight',
        total: 4,
      },
    ]);
  });

  test('keeps eliminated units grouped even after their supply runs out', () => {
    const { eliminated } = getResourceStacks({
      ...EMPTY_RESOURCES,
      eliminated: ['archer', 'knight', 'archer'],
    });

    expect(eliminated).toEqual([
      { coin: { kind: 'unit', unitId: 'archer' }, count: 2, key: 'archer' },
      { coin: { kind: 'unit', unitId: 'knight' }, count: 1, key: 'knight' },
    ]);
  });
});
