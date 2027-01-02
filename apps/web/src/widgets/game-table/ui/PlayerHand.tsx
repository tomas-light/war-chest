import type { LobbyGamePlayer } from '@war-chest/api-contracts';
import type {
  GameViewPlayer,
  GameViewPlayerBattlefieldResources,
} from '@war-chest/game-engine';
import clsx from 'clsx';
import { GameTokenBag, InitiativeToken } from '#/entities/game-assets';
import { UserAvatar, UserProfileLink } from '#/entities/user';
import { useTranslation } from '#/shared/i18n/useTranslation';
import type { HandCoinClickInput } from '../model/HandCoinClickInput';
import { HandSlot } from './HandSlot';
import classes from './PlayerHand.module.scss';

interface Props {
  hasInitiative: boolean;
  isTray?: boolean;
  onHandCoinClick?(this: void, input: HandCoinClickInput): void;
  player: GameViewPlayer;
  profile: LobbyGamePlayer | undefined;
  resources: GameViewPlayerBattlefieldResources | undefined;
  selectedCoinIndex?: number | null;
}

export function PlayerHand(props: Props) {
  const {
    hasInitiative,
    isTray = false,
    onHandCoinClick,
    player,
    profile,
    resources,
    selectedCoinIndex,
  } = props;

  const { t } = useTranslation('widgets/game-table', {
    keyPrefix: 'PlayerPanel',
  });

  const playerName =
    profile?.displayName ??
    t('playerFallback', { playerId: player.id.slice(0, 8) });
  const coins = isTray ? resources?.hand : null;
  const hand = t('hand', { count: resources?.handCount ?? 0 });
  const presence =
    player.presence === 'disconnected' ? t('disconnected') : t('left');
  const title =
    player.presence === 'connected'
      ? playerName
      : [playerName, presence].join(' · ');

  return (
    <div
      className={clsx(classes.hand, { [classes.tray]: isTray })}
      data-hand={player.id}
    >
      <span
        className={classes.portrait}
        title={title}
        data-presence={player.presence}
      >
        {profile === undefined ? (
          <span aria-label={title} role="img">
            {playerName.charAt(0)}
          </span>
        ) : (
          <UserProfileLink className={classes.link} user={profile}>
            <UserAvatar className={classes.avatar} user={profile} />
          </UserProfileLink>
        )}
        {hasInitiative && (
          <InitiativeToken
            alt={t('initiative')}
            className={classes.initiative}
            size="small"
          />
        )}
      </span>

      <div
        className={classes.slots}
        role="group"
        aria-label={hand}
        title={hand}
      >
        {Array.from({ length: 3 }, (_, index) => (
          <HandSlot
            coin={coins?.[index]}
            index={index}
            isPrivate={isTray}
            key={index}
            onCoinClick={onHandCoinClick}
            selected={selectedCoinIndex === index}
            visibleCount={resources?.handCount ?? 0}
          />
        ))}
      </div>
      {isTray && (
        <span className={classes.bag} title={t('bag')}>
          <GameTokenBag alt={t('bag')} />
          {resources !== undefined && resources.bagCount !== null && (
            <strong>{resources.bagCount}</strong>
          )}
        </span>
      )}
    </div>
  );
}
