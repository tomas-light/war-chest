import type {
  BattlefieldControlPoint,
  BattlefieldUnit,
} from './Battlefield.js';
import type { TurnActionOptions } from './getTurnActionOptions.js';
import type { GameTeam } from './state.js';
import type { UnitId } from './UnitId.js';

export interface UnitTacticOptions {
  canSave: boolean;
  captures: TurnActionOptions['captures'];
  controlPoints: BattlefieldControlPoint[];
  isComplete: boolean;
  maneuverLimit: number;
  moves: TurnActionOptions['moves'];
  unitId: UnitId;
  units: BattlefieldUnit[];
  winnerTeam: GameTeam | null;
}
