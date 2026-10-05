import type { GameCoin } from '@war-chest/game-engine';
import { RoyalToken, UnitToken } from '#/entities/game-assets';

interface Props {
  coin: GameCoin;
}

export function Coin(props: Props) {
  const { coin } = props;

  if (coin.kind === 'royal') {
    return <RoyalToken size="compact" />;
  }

  return <UnitToken color="brass" size="compact" unit={coin.unitId} />;
}
