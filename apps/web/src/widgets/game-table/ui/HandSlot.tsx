import type { GameCoin } from '@war-chest/game-engine';
import { GameTokenBack } from '#/entities/game-assets';
import { useTranslation } from '#/shared/i18n/useTranslation';
import emptyHandSlot from '../assets/emptyHandSlot.png';
import type { HandCoinClickInput } from './../model/HandCoinClickInput';
import { CoinToken } from './CoinToken';
import classes from './HandSlot.module.scss';

interface Props {
  coin: GameCoin | undefined;
  index: number;
  isPrivate: boolean;
  onCoinClick?(this: void, input: HandCoinClickInput): void;
  selected: boolean;
  visibleCount: number;
}

export function HandSlot(props: Props) {
  const { coin, index, isPrivate, onCoinClick, selected, visibleCount } = props;

  const { t } = useTranslation('widgets/game-table', {
    keyPrefix: 'PlayerPanel',
  });

  if (coin !== undefined) {
    if (onCoinClick === undefined) {
      return <CoinToken coin={coin} />;
    }

    return (
      <button
        aria-label={getCoinLabel()}
        aria-pressed={selected}
        className={classes.handCoinButton}
        onClick={(event) =>
          onCoinClick({
            anchorElement: event.currentTarget,
            coin,
            index,
          })
        }
        type="button"
      >
        <CoinToken coin={coin} />
      </button>
    );
  }

  if (!isPrivate && index < visibleCount) {
    return <GameTokenBack />;
  }

  return <img alt="" className={classes.emptyHandSlot} src={emptyHandSlot} />;

  function getCoinLabel(): string {
    if (coin?.kind === 'royal') {
      return t('royalCoin', { number: index + 1 });
    }

    return t('unitCoin', { number: index + 1, unitId: coin?.unitId ?? '' });
  }
}
