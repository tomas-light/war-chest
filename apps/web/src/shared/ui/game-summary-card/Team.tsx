import type { GameSummaryTeam } from './GameSummaryTeam';
import classes from './Team.module.scss';

interface Props {
  team: GameSummaryTeam;
  winnerLabel: string | undefined;
}

export function Team(props: Props) {
  const { team, winnerLabel } = props;

  return (
    <section className={classes.team} data-winner={team.isWinner === true}>
      <div className={classes.teamHeader}>
        <h3>{team.name}</h3>
        {team.isWinner === true && winnerLabel !== undefined ? (
          <span>{winnerLabel}</span>
        ) : null}
      </div>
      <ul>
        {team.members.map((member) => (
          <li key={member.id}>{member.content}</li>
        ))}
      </ul>
    </section>
  );
}
