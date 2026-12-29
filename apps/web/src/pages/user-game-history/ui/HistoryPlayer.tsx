import type { UserGameParticipant } from '@war-chest/api-contracts';
import { UserAvatar, UserProfileLink } from '#/entities/user';
import { useTranslation } from '#/shared/i18n/useTranslation';
import classes from './HistoryPlayer.module.scss';

interface Props {
  player: UserGameParticipant;
}

export function HistoryPlayer(props: Props) {
  const { player } = props;
  const { t } = useTranslation('pages/user-game-history', {
    keyPrefix: 'Team',
  });

  return (
    <div className={classes.player}>
      <UserAvatar size="small" user={player} />
      <div>
        <UserProfileLink user={player} />
        <small>{t('seat', { seat: player.seat })}</small>
      </div>
    </div>
  );
}
