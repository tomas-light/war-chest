import { type UnitId, getUnitDefinition } from '@war-chest/game-engine';
import attackIcon from '../assets/attackIcon.png';
import tacticIcon from '../assets/tacticIcon.png';
import type { UnitTargetPrompt } from './UnitTargetPrompt';
import type { UnitWheelAction } from './UnitWheelAction';

interface ManeuverOptions {
  canCapture: boolean;
  canMove: boolean;
  canUseTactic: boolean;
}

export interface TacticPromptOptions {
  completedManeuvers: number;
  maneuverLimit: number;
}

export class StandardUnitUiStrategy {
  constructor(readonly unitId: UnitId) {}

  getManeuverActions(options: ManeuverOptions): UnitWheelAction[] {
    const definition = getUnitDefinition(this.unitId);
    const actions: UnitWheelAction[] = [
      { enabled: options.canMove, id: 'move' },
      { enabled: options.canCapture, id: 'capture' },
      { enabled: false, id: 'reinforce' },
    ];

    // These maneuvers remain disabled until the engine can validate and perform them.
    if (definition.canAttack) {
      actions.push({ enabled: false, id: 'attack' });
    }

    if (definition.hasTactic) {
      actions.push({ enabled: options.canUseTactic, id: 'tactic' });
    }

    return actions;
  }

  getActionArtwork(actionId: UnitWheelAction['id']): string | null {
    if (actionId === 'attack') {
      return attackIcon;
    }

    if (actionId === 'tactic') {
      return tacticIcon;
    }

    return null;
  }

  getTacticPrompt(options: TacticPromptOptions): UnitTargetPrompt {
    // The default maneuver flow selects one unit; specialized tactics describe their own steps.
    void options;
    return { key: 'chooseMoveUnit' };
  }
}
