import type { LobbyGamePlayer } from '@war-chest/api-contracts';
import type {
  GameViewPlayer,
  GameViewPlayerBattlefieldResources,
  UnitId,
} from '@war-chest/game-engine';
import { useTranslation } from '#/shared/i18n/useTranslation';
import { getResourceStacks } from '../model/getResourceStacks';
import { PlayerHand } from './PlayerHand';
import { ResourceSection } from './ResourceSection';
import classes from './PlayerPanel.module.scss';

interface Props {
  hasInitiative: boolean;
  isCurrent: boolean;
  label: string;
  onCancelRecruitSelection?(this: void): void;
  onRecruitUnitClick?(this: void, unitId: UnitId): void;
  player: GameViewPlayer;
  profile: LobbyGamePlayer | undefined;
  resources: GameViewPlayerBattlefieldResources | undefined;
  recruitUnits?: readonly UnitId[];
  showHand: boolean;
}

export function PlayerPanel(props: Props) {
  const {
    hasInitiative,
    isCurrent,
    label,
    onCancelRecruitSelection,
    onRecruitUnitClick,
    player,
    profile,
    resources,
    recruitUnits,
    showHand,
  } = props;

  const { t } = useTranslation('widgets/game-table', {
    keyPrefix: 'PlayerPanel',
  });

  const name =
    profile?.displayName ??
    t('playerFallback', { playerId: player.id.slice(0, 8) });
  const team = player.team === 'white' ? t('whiteTeam') : t('blackTeam');
  const stacks = resources && getResourceStacks(resources);

  return (
    <article
      className={classes.playerPanel}
      data-current={isCurrent}
      data-player-id={player.id}
      aria-label={[label, name, team].join(' · ')}
    >
      {showHand && (
        <PlayerHand
          hasInitiative={hasInitiative}
          player={player}
          profile={profile}
          resources={resources}
        />
      )}
      {player.presence !== 'connected' && (
        <small className={classes.presence}>
          {player.presence === 'disconnected' ? t('disconnected') : t('left')}
        </small>
      )}
      {stacks && (
        <>
          <ResourceSection items={stacks.discard} variant="discard" />
          <ResourceSection
            items={stacks.supply}
            onCancelRecruitSelection={onCancelRecruitSelection}
            onRecruitUnitClick={onRecruitUnitClick}
            recruitUnits={recruitUnits}
            variant="supply"
          />
          <ResourceSection items={stacks.eliminated} variant="eliminated" />
        </>
      )}
    </article>
  );
}
