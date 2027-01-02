import { expect, test } from '@playwright/test';
import { monitorHandVisibility } from './monitorHandVisibility';
import { advanceToUnitCoin, prepareDuelForDeployment } from './prepareUnitDuel';

for (const width of [1440, 320]) {
  test(`Mercenary recruits, deploys, moves and captures at ${width}px`, async ({
    context,
    page,
  }) => {
    test.setTimeout(120_000);
    const { actingPage, setup } = await prepareDuelForDeployment({
      context,
      page,
      unitId: 'mercenary',
      width,
    });
    const path = setup.team === 'white' ? ['C1', 'D2'] : ['E7', 'D6'];
    const draft = actingPage.getByRole('region', { name: 'Черновик хода' });
    const confirm = draft.getByRole('button', { name: 'Подтвердить ход' });
    const recruit = actingPage.getByRole('button', {
      name: 'Нанять',
      exact: true,
    });
    const mercenary = actingPage.getByRole('button', {
      name: 'Нанять: mercenary',
    });
    const deploy = actingPage.getByRole('button', {
      name: 'Разыграть',
      exact: true,
    });
    const maneuver = actingPage.getByRole('button', {
      name: 'Манёвр',
      exact: true,
    });

    await openCoin();
    const supply = actingPage.locator(
      '[data-current="true"] [data-resource="supply"]'
    );
    const token = await supply.locator('span > span').first().elementHandle();
    const selection = actingPage.getByRole('region', {
      name: 'Выбор цели действия',
    });

    await recruit.click();
    await expect(selection).toContainText('Выберите жетон для найма');
    await expect(supply.getByText('Выберите жетон для найма')).toHaveCount(0);
    await selection.getByRole('button', { name: 'Отменить выбор' }).click();
    await expect(mercenary).toHaveCount(0);
    await expect(
      token.evaluate((element) => element.isConnected)
    ).resolves.toBe(true);

    await actingPage
      .getByRole('button', { name: /^(Жетон |Королевский жетон )/ })
      .first()
      .click();
    await recruit.click();
    const hand = actingPage.locator(`[data-hand="${setup.playerId}"]`);
    const expectHandStayedHidden = await monitorHandVisibility(hand);

    await mercenary.focus();
    await expect(mercenary).toBeFocused();
    await expect(mercenary).toHaveAccessibleDescription(/Наёмник.*\d/);
    await mercenary.click();
    await expect(draft).toContainText('Наёмник');
    await expect(
      token.evaluate((element) => element.isConnected)
    ).resolves.toBe(true);
    await expect(confirm).toBeEnabled();
    await expectHandStayedHidden();
    await expect(draft).not.toContainText('Бесплатный манёвр');
    await confirmTurn();

    await openCoin();
    await deploy.click();
    await actingPage
      .getByRole('button', { name: `Разыграть на клетку ${setup.source}` })
      .click();
    await confirmTurn();
    await expect(
      actingPage.getByRole('img', { name: `Наёмник на клетке ${setup.source}` })
    ).toBeVisible();

    await openCoin();
    await expect(deploy).toBeDisabled();
    await recruit.click();
    await mercenary.click();
    await expect(draft).toContainText(
      'Бесплатный манёвр после найма пока недоступен.'
    );
    await expect(confirm).toBeInViewport({ ratio: 1 });
    await confirmTurn();

    for (const cellId of path) {
      await openCoin();
      await maneuver.click();
      await actingPage
        .getByRole('button', { name: 'Движение', exact: true })
        .click();
      await actingPage
        .getByRole('button', { name: `Переместить на клетку ${cellId}` })
        .click();
      await confirmTurn();
    }

    await openCoin();
    await maneuver.click();
    await actingPage
      .getByRole('button', { name: 'Захват', exact: true })
      .click();
    await confirmTurn();
    await expect(
      actingPage.locator(`[data-team="${setup.team}"] [role="status"]`)
    ).toHaveText('3');

    async function openCoin(): Promise<void> {
      const coinIndex = await advanceToUnitCoin(page, setup);

      await actingPage.goto(`/games/play/${setup.gameId}`);
      await actingPage
        .getByRole('button', { name: /^(Жетон |Королевский жетон )/ })
        .nth(coinIndex)
        .click();
    }

    async function confirmTurn(): Promise<void> {
      await confirm.click();
      await expect(draft).toHaveCount(0);
    }
  });
}
