import type { GameCoin } from '@war-chest/game-engine';
import { RoyalToken, UnitToken } from '#/entities/game-assets';

interface Props {
  coin: GameCoin;
}

export function CoinToken(props: Props) {
  const { coin } = props;

  if (coin.kind === 'royal') {
    return <RoyalToken />;
  }

  return <UnitToken color="brass" size="regular" unit={coin.unitId} />;
}
