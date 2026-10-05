import { type ComponentProps, Suspense } from 'react';
import { ConfirmCardChoiceButtonContent } from './ConfirmCardChoiceButtonContent';

type Props = ComponentProps<typeof ConfirmCardChoiceButtonContent>;

export function ConfirmCardChoiceButton(props: Props) {
  return (
    <Suspense fallback={null}>
      <ConfirmCardChoiceButtonContent {...props} />
    </Suspense>
  );
}
