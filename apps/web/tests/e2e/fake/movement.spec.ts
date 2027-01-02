import { expect, test } from '@playwright/test';
import { monitorHandVisibility } from './monitorHandVisibility';
import { prepareUnitDuel } from './prepareUnitDuel';

for (const width of [1440, 320]) {
  test(`movement keeps the hand hidden until draft cancellation at ${width}px`, async ({
    context,
    page,
  }) => {
    const { actingPage, openManeuver, setup } = await prepareUnitDuel({
      context,
      page,
      unitId: 'warriorPriest',
      width,
    });
    const destination = setup.team === 'white' ? 'C1' : 'E7';

    await openManeuver();
    await actingPage
      .getByRole('button', { name: 'Движение', exact: true })
      .click();

    const hand = actingPage.locator(`[data-hand="${setup.playerId}"]`);
    await expect(hand).toHaveCount(1);
    const expectHandStayedHidden = await monitorHandVisibility(hand);

    await actingPage
      .getByRole('button', { name: `Переместить на клетку ${destination}` })
      .click();
    const draft = actingPage.getByRole('region', { name: 'Черновик хода' });
    await expect(draft).toContainText(`→ ${destination}`);
    await expect(
      draft.getByRole('button', { name: 'Подтвердить ход' })
    ).toBeEnabled();
    await expectHandStayedHidden();

    await draft.getByRole('button', { name: 'Отменить ход' }).click();
    await expect(hand).toBeVisible();
  });
}
