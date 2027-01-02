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

    if (
      variant === 'DuelBlack' ||
      variant === 'TeamBlack' ||
      variant === 'Spectator'
    ) {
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

test('team score shows both pairs of avatars without player switches', async ({
  page,
}) => {
  await page.goto(
    '/?story=widgets/game-navigation/ui/GameHeaderScore/TeamWhite'
  );

  const header = page.locator('header').first();
  const white = header.locator('[data-team="white"]');
  const black = header.locator('[data-team="black"]');

  await expect(white.getByRole('img', { name: /Марина/ })).toBeVisible();
  await expect(white.getByRole('img', { name: /Ирина/ })).toBeVisible();
  await expect(black.getByRole('img', { name: /Алексей/ })).toBeVisible();
  await expect(black.getByRole('img', { name: /Дмитрий/ })).toBeVisible();
  await expect(header.locator('[data-team] button')).toHaveCount(0);
  await expect(header.getByRole('img', { name: 'Инициатива' })).toHaveCount(0);
});

test('synchronization details open on hover and keyboard focus and close on Escape', async ({
  page,
}) => {
  await page.goto(
    '/?story=widgets/game-navigation/ui/GameHeaderScore/DuelWhite'
  );

  const indicator = page.getByRole('button', { name: 'ready' });
  const tooltip = page.getByRole('tooltip');

  await indicator.hover();
  await expect(tooltip).toHaveText('ready');
  await page.mouse.move(0, 200);
  await expect(tooltip).toBeHidden();
  await page.getByRole('button', { name: 'Назад в лобби' }).focus();
  await page.keyboard.press('Tab');
  await expect(indicator).toBeFocused();
  await expect(tooltip).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tooltip).toBeHidden();
});

test.describe('touch synchronization details', () => {
  test.use({ hasTouch: true, viewport: { height: 640, width: 320 } });

  test('a tap opens details within a narrow screen and a second tap dismisses them', async ({
    page,
  }) => {
    await page.goto(
      '/?story=widgets/game-navigation/ui/GameHeaderScore/TeamBlack'
    );

    await page.getByRole('button', { name: 'ready' }).tap();
    const tooltip = page.getByRole('tooltip');
    await expect(tooltip).toBeInViewport({ ratio: 1 });
    await tooltip.tap();
    await expect(tooltip).toBeHidden();
  });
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
        expect(bounds?.height).toBe(69);
        await expect(
          header.locator('[data-team] [title]').first()
        ).toBeVisible();
      } else {
        expect(bounds?.height).toBe(63);
        await expect(
          header.getByRole('img', { name: /Аватар пользователя/ })
        ).toHaveCount(0);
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

test('missing profiles retain a labelled avatar for every seat', async ({
  page,
}) => {
  await page.goto(
    '/?story=widgets/game-navigation/ui/GameHeaderScore/MissingProfiles'
  );

  const white = page.locator('header [data-team="white"]');

  await expect(white.getByRole('img', { name: /Игрок 1/ })).toBeVisible();
  await expect(white.getByRole('img', { name: /Игрок 2/ })).toBeVisible();
});
