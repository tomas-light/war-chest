import { type UnitId, UNIT_IDS } from '@war-chest/game-engine';
import { FootmanUiStrategy } from './FootmanUiStrategy';
import { StandardUnitUiStrategy } from './StandardUnitUiStrategy';

const UNIT_UI_STRATEGIES = new Map<UnitId, StandardUnitUiStrategy>(
  UNIT_IDS.map((unitId) => [unitId, new StandardUnitUiStrategy(unitId)])
);

UNIT_UI_STRATEGIES.set('footman', new FootmanUiStrategy());

export function getUnitUiStrategy(unitId: UnitId): StandardUnitUiStrategy {
  const strategy = UNIT_UI_STRATEGIES.get(unitId);

  if (strategy === undefined) {
    throw new Error(`Missing UI strategy for unit ${unitId}.`);
  }

  return strategy;
}
