import type { UnitId } from '@war-chest/game-engine';

export type UnitTargetPrompt =
  | { key: 'chooseMoveUnit' }
  | {
      key: 'chooseTacticUnit';
      number: number;
      total: number;
      unitId: UnitId;
    };
