import clsx from 'clsx';
import { type ReactNode, lazy, Suspense } from 'react';
import { Link } from 'react-router';
import { UserAvatar } from '#/entities/user';
import { LanguageSelector } from '#/features/change-language';
import { appRoutes } from '#/shared/config';
import { useTranslation } from '#/shared/i18n/useTranslation';
import { WarChestLogo } from '#/shared/ui/war-chest-logo';
import GAME_ICON_BACK from '../assets/gameIconBack.svg';
import GAME_ICON_CLOSE_LOBBY from '../assets/gameIconCloseLobby.svg';
import GAME_ICON_MENU from '../assets/gameIconMenu.svg';
import { useGameHeaderMenu } from '../model/useGameHeaderMenu';
import { SynchronizationIndicator } from './SynchronizationIndicator';
import classes from './GameHeader.module.scss';

const DeveloperPanel = import.meta.env.DEV
  ? lazy(async () => {
      const { DeveloperPanel: DeveloperPanelComponent } =
        await import('#/features/developer-tools');

      return { default: DeveloperPanelComponent };
    })
  : null;

export type GameSynchronizationState =
  'error' | 'pending' | 'ready' | 'resynchronizing';

interface Props {
  contextAction?: ReactNode;
  gameInfo?: ReactNode;
  onBack(this: void): void;
  stage: string;
  synchronizationLabel?: string;
  synchronizationState?: GameSynchronizationState;
}

export function GameHeader(props: Props) {
  const {
    contextAction,
    gameInfo,
    onBack,
    stage,
    synchronizationLabel,
    synchronizationState,
  } = props;

  const { t } = useTranslation('widgets/game-navigation', {
    keyPrefix: 'GameHeader',
  });
  const {
    session,
    errorMessage,
    isDeveloperPanelOpen,
    isLoggingOut,
    isMenuOpen,
    menuButtonRef,
    menuRef,
    openMenu,
    closeMenu,
    openDeveloperPanel,
    closeDeveloperPanel,
    handleOutsideClick,
    handleMenuKeyDown,
    handleLogout,
  } = useGameHeaderMenu();

  return (
    <>
      <header
        className={clsx(classes.header, {
          [classes.withGameInfo]: gameInfo !== undefined,
        })}
      >
        <div className={classes.leftActions}>
          <button
            aria-label={t('back')}
            className={classes.iconButton}
            onClick={onBack}
            type="button"
          >
            <img alt="" className={classes.buttonIcon} src={GAME_ICON_BACK} />
          </button>
          <WarChestLogo className={classes.logo} />
          {synchronizationState === undefined ||
          synchronizationLabel === undefined ? null : gameInfo !== undefined ? (
            <SynchronizationIndicator
              label={synchronizationLabel}
              state={synchronizationState}
            />
          ) : (
            <span
              aria-label={synchronizationLabel}
              className={classes.synchronization}
              data-state={synchronizationState}
              role="status"
              tabIndex={0}
              title={synchronizationLabel}
            />
          )}
        </div>

        <h1
          className={clsx(classes.stage, {
            [classes.accessibleStage]: gameInfo !== undefined,
          })}
        >
          {stage}
        </h1>
        {gameInfo}

        <div className={classes.rightActions}>
          {contextAction}
          <button
            aria-expanded={isMenuOpen}
            aria-label={t('menu')}
            className={classes.iconButton}
            onClick={openMenu}
            ref={menuButtonRef}
            type="button"
          >
            <img alt="" className={classes.buttonIcon} src={GAME_ICON_MENU} />
          </button>
        </div>
      </header>

      {isMenuOpen ? (
        <div className={classes.menuBackdrop} onMouseDown={handleOutsideClick}>
          <aside
            aria-label={t('navigation')}
            aria-modal="true"
            className={classes.menu}
            onKeyDown={handleMenuKeyDown}
            ref={menuRef}
            role="dialog"
          >
            <header className={classes.menuHeader}>
              <WarChestLogo className={classes.menuLogo} />
              <button
                aria-label={t('closeMenu')}
                className={classes.iconButton}
                onClick={closeMenu}
                type="button"
              >
                <img
                  alt=""
                  className={classes.buttonIcon}
                  src={GAME_ICON_CLOSE_LOBBY}
                />
              </button>
            </header>

            <nav className={classes.menuNavigation}>
              <Link onClick={closeMenu} to={appRoutes.lobby.url()}>
                {t('lobby')}
              </Link>
              <button disabled title={t('rulesUnavailable')} type="button">
                {t('rules')}
              </button>
              <Link onClick={closeMenu} to={appRoutes.profile.url()}>
                {t('profile')}
              </Link>
              {DeveloperPanel === null ? null : (
                <button onClick={openDeveloperPanel} type="button">
                  {t('devTools')}
                </button>
              )}
            </nav>

            <footer className={classes.menuFooter}>
              {session?.user === undefined ? null : (
                <Link
                  className={classes.profile}
                  onClick={closeMenu}
                  to={appRoutes.profile.url()}
                >
                  <UserAvatar size="small" user={session.user} />
                  <span>{session.user.displayName}</span>
                </Link>
              )}
              <LanguageSelector className={classes.languageSelector} />
              <button
                className={classes.logout}
                disabled={isLoggingOut}
                onClick={() => void handleLogout()}
                type="button"
              >
                {t('logout')}
              </button>
              {errorMessage === null ? null : (
                <p className={classes.error} role="alert">
                  {errorMessage}
                </p>
              )}
            </footer>
          </aside>
        </div>
      ) : null}

      {DeveloperPanel === null ? null : (
        <Suspense>
          <DeveloperPanel
            isOpen={isDeveloperPanelOpen}
            onClose={closeDeveloperPanel}
          />
        </Suspense>
      )}
    </>
  );
}
