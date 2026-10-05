import type { GameCoin } from '@war-chest/game-engine';
import { getUnitUiStrategy } from '#/entities/unit';
import type { GameWheelAction } from './GameWheelAction';

export function getManeuverWheelActions(
  coin: GameCoin,
  canMove: boolean,
  canUseTactic: boolean
): GameWheelAction[] {
  if (coin.kind === 'royal') {
    return [];
  }

  return getUnitUiStrategy(coin.unitId).getManeuverActions({
    canMove,
    canUseTactic,
  });
}
