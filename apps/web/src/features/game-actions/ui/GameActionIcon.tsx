import type { GameCoin } from '@war-chest/game-engine';
import { Heart, InitiativeToken } from '#/entities/game-assets';
import { getUnitUiStrategy } from '#/entities/unit';
import captureIcon from '../assets/captureIcon.png';
import deployIcon from '../assets/deployIcon.png';
import maneuverIcon from '../assets/maneuverIcon.png';
import passIcon from '../assets/passIcon.png';
import recruitIcon from '../assets/recruitIcon.png';
import type { GameWheelAction } from '../model/GameWheelAction';

interface Props {
  actionId: GameWheelAction['id'];
  coin: GameCoin;
}

export function GameActionIcon(props: Props) {
  const { actionId, coin } = props;

  if (coin.kind === 'unit') {
    const artwork = getUnitUiStrategy(coin.unitId).getActionArtwork(actionId);

    if (artwork !== null) {
      return <img alt="" src={artwork} />;
    }
  }

  if (actionId === 'move') {
    return <img alt="" src={maneuverIcon} />;
  }

  if (actionId === 'capture') {
    return <img alt="" src={captureIcon} />;
  }

  if (actionId === 'deploy') {
    return <img alt="" src={deployIcon} />;
  }

  if (actionId === 'recruit') {
    return <img alt="" src={recruitIcon} />;
  }

  if (actionId === 'reinforce') {
    return <Heart size="large" state="intact" />;
  }

  if (actionId === 'initiative') {
    return <InitiativeToken size="small" />;
  }

  if (actionId === 'maneuver') {
    return <img alt="" src={maneuverIcon} />;
  }

  return <img alt="" src={passIcon} />;
}
