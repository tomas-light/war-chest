import type { TurnAction } from './command-data/TurnCommandData.js';
import { getUnitActionStrategy } from './getUnitActionStrategy.js';
import type {
  UnitTacticContext,
  UnitTacticValidationMode,
} from './UnitTacticInput.js';

type TacticAction = Extract<TurnAction, { type: 'tactic' }>;

export function isUnitTacticActionValid(
  action: TacticAction,
  mode: UnitTacticValidationMode,
  context?: UnitTacticContext
): boolean {
  return getUnitActionStrategy(action.unitId).isTacticActionValid(
    action.maneuvers,
    mode,
    context
  );
}
