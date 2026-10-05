import type { GameCoin, GameViewDiscardedCoin } from '@war-chest/game-engine';
import clsx from 'clsx';
import { GameTokenBack } from '#/entities/game-assets';
import { useTranslation } from '#/shared/i18n/useTranslation';
import { CoinToken } from './CoinToken';
import classes from './DiscardSection.module.scss';

interface Props {
  items: readonly GameViewDiscardedCoin[];
  label: string;
}

export function DiscardSection(props: Props) {
  const { items, label } = props;

  const { t } = useTranslation('widgets/game-table', {
    keyPrefix: 'PlayerPanel',
  });

  const closedCount = items.filter((item) => !item.faceUp).length;
  const openItems = items.filter((item) => item.faceUp);

  return (
    <section className={clsx(classes.resourceSection, classes.discardSection)}>
      <h3>{label}</h3>

      <div className={classes.discardGroups}>
        {closedCount > 0 && (
          <span
            aria-label={t('closedDiscardCount', { count: closedCount })}
            className={classes.discardPile}
            role="img"
          >
            <span className={classes.discardCoin}>
              <GameTokenBack />
            </span>

            <strong>{closedCount}</strong>
          </span>
        )}

        {openItems.length > 0 && (
          <div className={classes.openDiscardCoins}>
            {openItems.map((item, index) => (
              <span
                aria-label={getOpenCoinLabel(item.coin)}
                className={classes.discardCoin}
                key={index}
                role="img"
              >
                {item.coin === null ? (
                  <GameTokenBack />
                ) : (
                  <CoinToken coin={item.coin} />
                )}
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );

  function getOpenCoinLabel(coin: GameCoin | null): string {
    if (coin === null) {
      return t('unknownOpenCoin');
    }

    if (coin.kind === 'royal') {
      return t('openRoyalCoin');
    }

    return t('openUnitCoin', { unitId: coin.unitId });
  }
}
