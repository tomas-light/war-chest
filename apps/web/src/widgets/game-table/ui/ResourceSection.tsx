import type { UnitId } from '@war-chest/game-engine';
import { useEffect, useRef } from 'react';
import { useTranslation } from '#/shared/i18n/useTranslation';
import { WarChestLogo } from '#/shared/ui/war-chest-logo';
import discardIcon from '../assets/discardIcon.png';
import eliminatedIcon from '../assets/eliminatedIcon.png';
import supplyIcon from '../assets/supplyIcon.png';
import type { ResourceStack } from '../model/getResourceStacks';
import { CoinToken } from './CoinToken';
import classes from './ResourceSection.module.scss';

interface Props {
  items: readonly ResourceStack[];
  onRecruitUnitClick?(this: void, unitId: UnitId): void;
  recruitUnits?: readonly UnitId[];
  variant: 'discard' | 'eliminated' | 'supply';
}

const ICONS = {
  discard: discardIcon,
  eliminated: eliminatedIcon,
  supply: supplyIcon,
};

export function ResourceSection(props: Props) {
  const { items, onRecruitUnitClick, recruitUnits, variant } = props;

  const { t } = useTranslation('widgets/game-table', {
    keyPrefix: 'PlayerPanel',
  });
  const { t: getUnitName } = useTranslation('entities/game-assets', {
    keyPrefix: 'units',
  });

  const section = useRef<HTMLElement>(null);
  const isRecruiting = recruitUnits !== undefined;

  useEffect(() => {
    if (isRecruiting) {
      section.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [isRecruiting]);

  if (items.length === 0) {
    return null;
  }

  return (
    <section
      aria-label={t(variant)}
      className={classes.resourceSection}
      data-resource={variant}
      ref={section}
    >
      <div className={classes.row}>
        <img
          alt=""
          className={classes.icon}
          src={ICONS[variant]}
          title={t(variant)}
        />
        <div className={classes.items}>{items.map(renderStack)}</div>
      </div>
    </section>
  );

  function renderStack(item: ResourceStack) {
    const { coin, count, key } = item;
    const label = getLabel(item);
    const canRecruit =
      coin?.kind === 'unit' &&
      recruitUnits?.includes(coin.unitId) &&
      onRecruitUnitClick !== undefined;

    return (
      <span
        className={classes.stack}
        key={key}
        role={canRecruit ? undefined : 'img'}
        aria-label={canRecruit ? undefined : label}
        title={label}
        data-hidden={coin === null}
      >
        {coin === null ? (
          <WarChestLogo />
        ) : (
          Array.from({ length: count }, (_, index) => (
            <CoinToken coin={coin} key={index} />
          ))
        )}
        {(coin === null || count > 1 || variant === 'supply') && (
          <strong className={classes.counter}>{count}</strong>
        )}
        {canRecruit && (
          <button
            aria-label={t('recruitUnit', { unitId: coin.unitId })}
            className={classes.recruitButton}
            onClick={() => onRecruitUnitClick(coin.unitId)}
            title={label}
            type="button"
          />
        )}
      </span>
    );
  }

  function getLabel(item: ResourceStack): string {
    const { coin, count, total } = item;

    if (coin === null) {
      return t('closedDiscardCount', { count });
    }

    let name = t('openRoyalCoin');
    if (coin.kind === 'unit') {
      name = getUnitName(coin.unitId);

      if (variant === 'discard') {
        name = t('openUnitCoin', { unitId: name });
      }
    }

    const quantity =
      total === undefined ? count : t('unitCount', { count, total });

    return [name, quantity].join(' · ');
  }
}
