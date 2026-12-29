import type { LobbyGamePlayer } from '@war-chest/api-contracts';
import { UserAvatar, UserProfileLink } from '#/entities/user';
import { useTranslation } from '#/shared/i18n/useTranslation';
import classes from './LobbyPlayer.module.scss';

interface Props {
  player: LobbyGamePlayer | undefined;
}

export function LobbyPlayer(props: Props) {
  const { player } = props;
  const { t } = useTranslation('pages/lobby', {
    keyPrefix: 'TeamSlot',
  });

  return (
    <div className={classes.playerIdentity}>
      {player === undefined ? null : <UserAvatar size="small" user={player} />}
      <strong>
        {player === undefined ? (
          t('available')
        ) : (
          <UserProfileLink user={player} />
        )}
      </strong>
    </div>
  );
}
