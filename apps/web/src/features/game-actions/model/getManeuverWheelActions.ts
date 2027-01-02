import type { GameCoin } from '@war-chest/game-engine';
import { getUnitUiStrategy } from '#/entities/unit';
import type { GameWheelAction } from './GameWheelAction';

interface Options {
  canCapture: boolean;
  canMove: boolean;
  canUseTactic: boolean;
}

export function getManeuverWheelActions(
  coin: GameCoin,
  options: Options
): GameWheelAction[] {
  if (coin.kind === 'royal') {
    return [];
  }

  return getUnitUiStrategy(coin.unitId).getManeuverActions(options);
}
