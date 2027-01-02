import { describe, expect, test } from 'vitest';
import { getUnitUiStrategy } from './getUnitUiStrategy';

describe('unit maneuver presentation', () => {
  test.each([
    {
      unitId: 'cavalry',
      actions: ['move', 'capture', 'reinforce', 'attack', 'tactic'],
    },
    {
      unitId: 'swordsman',
      actions: ['move', 'capture', 'reinforce', 'attack'],
    },
    { unitId: 'archer', actions: ['move', 'capture', 'reinforce', 'tactic'] },
  ] as const)(
    'shows the maneuver composition for $unitId',
    ({ unitId, actions }) => {
      expect(
        getUnitUiStrategy(unitId)
          .getManeuverActions({
            canCapture: false,
            canMove: true,
            canUseTactic: false,
          })
          .map((action) => action.id)
      ).toEqual(actions);
    }
  );

  test('keeps an unsupported attack disabled', () => {
    const actions = getUnitUiStrategy('cavalry').getManeuverActions({
      canCapture: false,
      canMove: true,
      canUseTactic: true,
    });

    expect(actions.find((action) => action.id === 'attack')?.enabled).toBe(
      false
    );
  });

  test.each([true, false])(
    'sets capture availability to %s independently of movement',
    (canCapture) => {
      const actions = getUnitUiStrategy('footman').getManeuverActions({
        canCapture,
        canMove: !canCapture,
        canUseTactic: false,
      });

      expect(actions.find((action) => action.id === 'capture')?.enabled).toBe(
        canCapture
      );
    }
  );

  test('uses the engine availability for movement', () => {
    const actions = getUnitUiStrategy('footman').getManeuverActions({
      canCapture: false,
      canMove: false,
      canUseTactic: true,
    });

    expect(actions.find((action) => action.id === 'move')?.enabled).toBe(false);
  });

  test('uses the engine availability for a tactic', () => {
    const actions = getUnitUiStrategy('footman').getManeuverActions({
      canCapture: false,
      canMove: true,
      canUseTactic: false,
    });

    expect(actions.find((action) => action.id === 'tactic')?.enabled).toBe(
      false
    );
  });
});

describe('footman tactic presentation', () => {
  test.each([0, 1])(
    'describes the next maneuver after %i completed maneuvers',
    (completedManeuvers) => {
      expect(
        getUnitUiStrategy('footman').getTacticPrompt({
          completedManeuvers,
          maneuverLimit: 2,
        })
      ).toEqual({
        key: 'chooseTacticUnit',
        number: completedManeuvers + 1,
        total: 2,
        unitId: 'footman',
      });
    }
  );
});
