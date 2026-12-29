import { type ComponentProps, Suspense } from 'react';
import { GameActionsContent } from './GameActionsContent';

type Props = ComponentProps<typeof GameActionsContent>;

export function GameActions(props: Props) {
  return (
    <Suspense fallback={null}>
      <GameActionsContent {...props} key={props.coinIndex} />
    </Suspense>
  );
}
