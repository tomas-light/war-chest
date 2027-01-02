import {
  type TurnActionPerformedEventData,
  createViewEventFor,
  GAME_EVENT_VERSION,
  parseGameEventData,
} from '@war-chest/game-engine';
import { beforeEach, describe, expect, test } from 'vitest';
import { gameViewEventSchema } from '../src/schemas.js';

describe('completed turn action events', () => {
  let event: TurnActionPerformedEventData;

  beforeEach(() => {
    event = {
      type: 'TurnActionPerformed',
      sequence: 12,
      version: GAME_EVENT_VERSION,
      payload: {
        action: {
          type: 'tactic',
          unitId: 'footman',
          maneuvers: [
            { battlefieldUnitId: 'first', cellId: 'D2', type: 'capture' },
          ],
        },
        battlefield: {
          controlPoints: [
            { cellId: 'B1', fortified: false, ownerTeam: 'white' },
            { cellId: 'A3', fortified: false, ownerTeam: 'white' },
            { cellId: 'D2', fortified: false, ownerTeam: 'white' },
            { cellId: 'D6', fortified: false, ownerTeam: 'white' },
            { cellId: 'B5', fortified: false, ownerTeam: 'white' },
            { cellId: 'C4', fortified: false, ownerTeam: 'white' },
            { cellId: 'E4', fortified: false, ownerTeam: null },
            { cellId: 'F3', fortified: false, ownerTeam: null },
            { cellId: 'F7', fortified: false, ownerTeam: 'black' },
            { cellId: 'G5', fortified: false, ownerTeam: 'black' },
          ],
          playerResources: ['one', 'two'].map((playerId) => ({
            bag: [],
            discard: [],
            eliminated: [],
            hand: [],
            playerId,
            supply: [],
          })),
          round: 3,
          units: [
            {
              id: 'first',
              cellId: 'D2',
              bolstered: 0,
              ownerId: 'one',
              unitId: 'footman',
            },
            {
              id: 'second',
              cellId: 'C2',
              bolstered: 0,
              ownerId: 'one',
              unitId: 'footman',
            },
          ],
        },
        coin: { kind: 'unit', unitId: 'footman' },
        moveNumber: 10,
        nextPlayerId: null,
        playerId: 'one',
      },
    };
  });

  test('accepts the public event for a winning first capture', () => {
    const viewEvent = createViewEventFor(event, { role: 'spectator' });

    expect(gameViewEventSchema.safeParse(viewEvent).success).toBe(true);
  });

  describe('two captures in a footman tactic', () => {
    beforeEach(() => {
      const { action, battlefield } = event.payload;
      const [, second] = battlefield.units;

      if (action.type !== 'tactic') {
        throw new Error('Expected a footman tactic.');
      }

      second.cellId = 'D6';
      action.maneuvers.push({
        battlefieldUnitId: second.id,
        cellId: second.cellId,
        type: 'capture',
      });
    });

    test('accepts victory on the second capture from four points', () => {
      const viewEvent = createViewEventFor(event, { role: 'spectator' });

      expect(gameViewEventSchema.safeParse(viewEvent).success).toBe(true);
    });

    test('rejects a seventh point after victory in stored history', () => {
      setScore(7);

      expect(() => parseGameEventData(event)).toThrow();
    });

    test('rejects a seventh point after victory in public history', () => {
      setScore(7);
      const viewEvent = createViewEventFor(event, { role: 'spectator' });

      expect(gameViewEventSchema.safeParse(viewEvent).success).toBe(false);
    });
  });

  test('does not count duplicate cells toward victory', () => {
    const [first, second] = event.payload.battlefield.controlPoints;
    second.cellId = first.cellId;

    expect(() => parseGameEventData(event)).toThrow();
  });

  test('rejects a control point replaced with a ground cell', () => {
    const [point] = event.payload.battlefield.controlPoints;
    point.cellId = 'A1';

    expect(() => parseGameEventData(event)).toThrow();
  });

  test('requires two own footmen even if the first one wins', () => {
    const [, second] = event.payload.battlefield.units;
    second.ownerId = 'two';
    const viewEvent = createViewEventFor(event, { role: 'spectator' });

    expect(gameViewEventSchema.safeParse(viewEvent).success).toBe(false);
  });

  test('rejects a royal coin as payment for capture', () => {
    event.payload.coin = { kind: 'royal' };

    expect(() => parseGameEventData(event)).toThrow();
  });

  test('rejects a scout acting in a footman tactic', () => {
    const [unit] = event.payload.battlefield.units;
    unit.unitId = 'scout';

    expect(() => parseGameEventData(event)).toThrow();
  });

  test('rejects a footman tactic in a team game', () => {
    const { battlefield } = event.payload;
    const [resources] = battlefield.playerResources;
    battlefield.playerResources.push(
      { ...resources, playerId: 'three' },
      { ...resources, playerId: 'four' }
    );
    battlefield.controlPoints.push(
      { cellId: 'C7', fortified: false, ownerTeam: 'white' },
      { cellId: 'E1', fortified: false, ownerTeam: 'white' },
      { cellId: 'A6', fortified: false, ownerTeam: null },
      { cellId: 'G2', fortified: false, ownerTeam: null }
    );

    expect(() => parseGameEventData(event)).toThrow();
  });

  test('rejects a premature victory in persisted history', () => {
    setScore(3);

    expect(() => parseGameEventData(event)).toThrow();
  });

  test('rejects a premature victory in public history', () => {
    setScore(3);
    const viewEvent = createViewEventFor(event, { role: 'spectator' });

    expect(gameViewEventSchema.safeParse(viewEvent).success).toBe(false);
  });

  test('rejects an unfinished tactic passed to another player', () => {
    event.payload.nextPlayerId = 'two';
    setScore(3);
    const viewEvent = createViewEventFor(event, { role: 'spectator' });

    expect(gameViewEventSchema.safeParse(viewEvent).success).toBe(false);
  });

  test.each([
    { type: 'move', battlefieldUnitId: 'first', cellId: 'D2' },
    { type: 'deploy', cellId: 'D2' },
  ] as const)('rejects $type without a next player', (action) => {
    event.payload.action = action;
    const viewEvent = createViewEventFor(event, { role: 'spectator' });

    expect(gameViewEventSchema.safeParse(viewEvent).success).toBe(false);
  });

  function setScore(score: number): void {
    for (const [
      index,
      point,
    ] of event.payload.battlefield.controlPoints.entries()) {
      if (point.ownerTeam !== 'black') {
        point.ownerTeam = index < score ? 'white' : null;
      }
    }
  }
});
