import type { LobbyGamePlayer } from '@war-chest/api-contracts';
import type {
  GameViewPlayer,
  GameViewPlayerBattlefieldResources,
  UnitId,
} from '@war-chest/game-engine';
import type { ReactNode } from 'react';
import { GameTokenBag, InitiativeToken } from '#/entities/game-assets';
import { UserAvatar, UserProfileLink } from '#/entities/user';
import { useTranslation } from '#/shared/i18n/useTranslation';
import type { HandCoinClickInput } from './../model/HandCoinClickInput';
import { DiscardSection } from './DiscardSection';
import { HandSlot } from './HandSlot';
import { ResourceSection } from './ResourceSection';
import classes from './PlayerPanel.module.scss';

interface Props {
  hasInitiative: boolean;
  isCurrent?: boolean;
  label: string;
  mobileSwitchControl?: ReactNode;
  onCancelRecruitSelection?(this: void): void;
  onHandCoinClick?(this: void, input: HandCoinClickInput): void;
  onRecruitUnitClick?(this: void, unitId: UnitId): void;
  player: GameViewPlayer | undefined;
  profile: LobbyGamePlayer | undefined;
  resources: GameViewPlayerBattlefieldResources | undefined;
  recruitUnits?: readonly UnitId[];
  selectedCoinIndex?: number | null;
}

export function PlayerPanel(props: Props) {
  const {
    hasInitiative,
    isCurrent = false,
    label,
    mobileSwitchControl,
    onCancelRecruitSelection,
    onHandCoinClick,
    onRecruitUnitClick,
    player,
    profile,
    resources,
    recruitUnits,
    selectedCoinIndex = null,
  } = props;
  const { t } = useTranslation('widgets/game-table', {
    keyPrefix: 'PlayerPanel',
  });

  return (
    <article className={classes.playerPanel} data-current={isCurrent}>
      <div className={classes.topRow}>
        <div className={classes.identity}>
          <span className={classes.avatarWrap}>
            {profile === undefined ? (
              <span aria-hidden="true" className={classes.emptyAvatar} />
            ) : (
              <UserAvatar
                className={classes.playerAvatar}
                size="large"
                user={profile}
              />
            )}

            {hasInitiative ? (
              <InitiativeToken
                alt={t('initiative')}
                className={classes.initiativeToken}
                size="small"
              />
            ) : null}
          </span>

          <div className={classes.profile}>
            <span>{label}</span>

            <strong>
              {profile === undefined ? (
                player === undefined ? (
                  t('empty')
                ) : (
                  t('playerFallback', { playerId: player.id.slice(0, 8) })
                )
              ) : (
                <UserProfileLink user={profile} />
              )}
            </strong>

            <small>{getPresenceLabel()}</small>
          </div>
        </div>

        <div className={classes.privateResources}>
          <span className={classes.bag}>
            <GameTokenBag alt={t('bag')} />

            {isCurrent && resources?.bagCount !== null ? (
              <strong>{resources?.bagCount ?? 0}</strong>
            ) : null}
          </span>

          <div className={classes.hand}>
            <strong>{t('hand', { count: resources?.handCount ?? 0 })}</strong>

            <div className={classes.handSlots}>
              {Array.from({ length: 3 }, (_, index) => (
                <HandSlot
                  coin={resources?.hand?.[index]}
                  index={index}
                  isPrivate={
                    resources?.hand !== null && resources?.hand !== undefined
                  }
                  key={index}
                  onCoinClick={onHandCoinClick}
                  selected={selectedCoinIndex === index}
                  visibleCount={resources?.handCount ?? 0}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {resources === undefined ? null : (
        <div className={classes.publicResources}>
          <ResourceSection
            items={resources.supply}
            label={t('supply')}
            onCancelRecruitSelection={onCancelRecruitSelection}
            onRecruitUnitClick={onRecruitUnitClick}
            recruitUnits={recruitUnits}
            variant="supply"
          />

          {resources.discard.length === 0 ? null : (
            <DiscardSection items={resources.discard} label={t('discard')} />
          )}

          {resources.eliminated.length === 0 ? null : (
            <ResourceSection
              items={resources.supply
                .map((item) => ({
                  ...item,
                  count: resources.eliminated.filter(
                    (unitId) => unitId === item.unitId
                  ).length,
                }))
                .filter((item) => item.count > 0)}
              label={t('eliminated')}
              variant="eliminated"
            />
          )}

          {mobileSwitchControl === undefined ? null : (
            <span className={classes.mobileSwitchControl}>
              {mobileSwitchControl}
            </span>
          )}
        </div>
      )}
    </article>
  );

  function getPresenceLabel(): string {
    if (player === undefined) {
      return t('noPlayer');
    }

    if (player.presence === 'connected') {
      return player.team === 'white' ? t('whiteTeam') : t('blackTeam');
    }

    return player.presence === 'disconnected' ? t('disconnected') : t('left');
  }
}
