import { expect, test } from '@playwright/test';

test.use({ locale: 'ru-RU' });

for (const variant of [
  'DuelWhite',
  'DuelBlack',
  'TeamWhite',
  'TeamBlack',
  'Spectator',
]) {
  test(`${variant}: score follows team ownership and the viewed snapshot`, async ({
    page,
  }) => {
    await page.goto(
      `/?story=widgets/game-navigation/ui/GameHeaderScore/${variant}`
    );
    const header = page.locator('header').first();
    const whiteCount = header.locator('[data-team="white"] [role="status"]');
    const blackCount = header.locator('[data-team="black"] [role="status"]');
    await expect(whiteCount).toHaveText('2');
    await expect(blackCount).toHaveText('2');

    const firstTeam = header.locator('[data-team]').first();
    let expectedTeam = 'white';

    if (variant === 'DuelBlack' || variant === 'TeamBlack') {
      expectedTeam = 'black';
    }

    await expect(firstTeam).toHaveAttribute('data-team', expectedTeam);
    await page
      .getByRole('button', { name: 'Захватить точку', exact: true })
      .click();
    await expect(whiteCount).toHaveText('3');
    await expect(blackCount).toHaveText('2');
    await page
      .getByRole('button', { name: 'Показать прошлое', exact: true })
      .click();
    await expect(whiteCount).toHaveText('2');
  });
}

test('teammates switch independently with keyboard focus and keep the team score', async ({
  page,
}) => {
  await page.goto(
    '/?story=widgets/game-navigation/ui/GameHeaderScore/TeamWhite'
  );
  const header = page.locator('header').first();
  const white = header.locator('[data-team="white"]');
  const black = header.locator('[data-team="black"]');
  const originalScore = await white.getByRole('status').textContent();
  await expect(white.getByText('Ирина', { exact: true })).toBeVisible();
  await expect(black.getByText('Алексей', { exact: true })).toBeVisible();
  await expect(
    black.getByRole('img', { name: 'Инициатива', exact: true })
  ).toBeVisible();
  const switchWhite = white.getByRole('button');
  await switchWhite.focus();
  await expect(switchWhite.locator('span')).toHaveCSS('outline-style', 'solid');
  const iconBounds = await switchWhite.locator('img').boundingBox();
  expect(iconBounds?.width).toBe(24);
  expect(iconBounds?.height).toBe(24);
  await header.screenshot({ path: 'test-results/game-header-team-focus.png' });
  await page.keyboard.press('Enter');
  await expect(switchWhite).toBeFocused();
  await expect(white.getByText('Марина', { exact: true })).toBeVisible();
  await expect(black.getByText('Алексей', { exact: true })).toBeVisible();
  await expect(white.getByRole('status')).toHaveText(originalScore ?? '');
  await black.getByRole('button').click();
  await expect(black.getByText('Дмитрий', { exact: true })).toBeVisible();
  await expect(
    black.getByRole('img', { name: 'Инициатива', exact: true })
  ).toHaveCount(0);
  await expect(white.getByText('Марина', { exact: true })).toBeVisible();
  await black.getByRole('button').click();
  await expect(black.getByText('Алексей', { exact: true })).toBeVisible();
});

for (const variant of ['DuelWhite', 'TeamWhite']) {
  test(`${variant}: responsive header has no overflow and keeps score during reconnect`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(
      `/?story=widgets/game-navigation/ui/GameHeaderScore/${variant}`
    );
    const header = page.locator('header').first();

    for (const width of [1440, 1024, 768, 390, 320]) {
      await page.setViewportSize({ height: 844, width });
      await expect(header.getByRole('status')).toHaveCount(3);
      const bounds = await header.boundingBox();
      expect(bounds?.width).toBeLessThanOrEqual(width);
      if (width > 760) {
        expect(bounds?.height).toBe(68);
        await expect(
          header.locator('[data-team] [title]').first()
        ).toBeVisible();
      } else {
        expect(bounds?.height).toBe(64);
      }
      expect(
        await header
          .locator('img')
          .evaluateAll((images) =>
            images.every(
              (image) =>
                image instanceof HTMLImageElement &&
                image.complete &&
                image.naturalWidth > 0
            )
          )
      ).toBe(true);
      expect(
        await header.evaluate((element) => element.scrollWidth)
      ).toBeLessThanOrEqual(width);

      if (width <= 760) {
        await expect(header.getByText('Марина', { exact: true })).toBeHidden();
        await expect(header.getByText('Ирина', { exact: true })).toBeHidden();
        await expect(
          header.getByRole('button', { name: /Показать другого игрока/ })
        ).toHaveCount(0);
      }

      await header.screenshot({
        path: `test-results/game-header-${variant}-${width}.png`,
      });
    }

    const boundsBefore = await header.boundingBox();
    await page
      .getByRole('button', { name: 'Переподключение', exact: true })
      .click();
    await expect(
      header.locator('[data-state="resynchronizing"]')
    ).toBeVisible();
    await page
      .getByRole('button', { name: 'Ошибка соединения', exact: true })
      .click();
    await expect(header.locator('[data-state="error"]')).toBeVisible();
    expect(await header.boundingBox()).toEqual(boundsBefore);
    await expect(header.locator('[data-team] [role="status"]')).toHaveCount(2);
  });
}

test('missing profiles retain player placeholders and working switches', async ({
  page,
}) => {
  await page.goto(
    '/?story=widgets/game-navigation/ui/GameHeaderScore/MissingProfiles'
  );
  const header = page.locator('header').first();
  await expect(header.getByText('Игрок 1', { exact: true })).toBeVisible();
  await header.locator('[data-team="white"]').getByRole('button').click();
  await expect(header.getByText('Игрок 2', { exact: true })).toBeVisible();
});
