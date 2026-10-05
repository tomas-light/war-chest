import {
  type TacticPromptOptions,
  StandardUnitUiStrategy,
} from './StandardUnitUiStrategy';
import type { UnitTargetPrompt } from './UnitTargetPrompt';

export class FootmanUiStrategy extends StandardUnitUiStrategy {
  constructor() {
    super('footman');
  }

  override getTacticPrompt(options: TacticPromptOptions): UnitTargetPrompt {
    return {
      key: 'chooseTacticUnit',
      number: options.completedManeuvers + 1,
      total: options.maneuverLimit,
      unitId: this.unitId,
    };
  }
}
