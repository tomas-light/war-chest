import { AVATAR_PRESETS } from '@war-chest/api-contracts';
import clsx from 'clsx';
import { AvatarPresetImage, UserAvatar } from '#/entities/user';
import { useTranslation } from '#/shared/i18n/useTranslation';
import { Button } from '#/shared/ui/button';
import { LoadingIndicator } from '#/shared/ui/loading-indicator';
import { TextField } from '#/shared/ui/text-field';
import { useUserProfile } from '../model/useUserProfile';
import { HistorySection } from './HistorySection';
import { ProfileState } from './ProfileState';
import classes from './UserProfilePage.module.scss';

export function UserProfilePage() {
  const { t } = useTranslation('pages/user-profile', {
    keyPrefix: 'UserProfilePage',
  });

  const {
    displayName,
    errorMessage,
    isPending,
    publicUserQuery,
    removeAvatar,
    saveDisplayName,
    selectPreset,
    session,
    setDisplayName,
    successMessage,
    uploadAvatar,
    userId,
  } = useUserProfile();

  const {
    data: publicUser,
    error: publicUserError,
    isError: isPublicUserError,
    isPending: isPublicUserPending,
    refetch: refetchPublicUser,
  } = publicUserQuery;

  if (userId !== undefined) {
    if (isPublicUserPending) {
      return (
        <ProfileState>
          <LoadingIndicator label={t('loadingProfile')} />
        </ProfileState>
      );
    }

    if (isPublicUserError) {
      return (
        <ProfileState>
          <h1>{t('errorTitle')}</h1>
          <p className={classes.error} role="alert">
            {publicUserError}
          </p>
          <Button onClick={() => void refetchPublicUser()}>{t('retry')}</Button>
        </ProfileState>
      );
    }

    return (
      <main className={classes.page}>
        <header className={clsx(classes.header, classes.publicHeader)}>
          <UserAvatar size="large" user={publicUser} />
          <div>
            <p className={classes.eyebrow}>{t('publicProfile')}</p>
            <h1>{publicUser.displayName}</h1>
            <p>{t('publicUserDescription')}</p>
          </div>
        </header>

        <HistorySection isPublic userId={publicUser.id} />
      </main>
    );
  }

  if (session === null) {
    return null;
  }

  const currentUser = session.user;

  return (
    <main className={classes.page}>
      <header className={classes.header}>
        <UserAvatar size="large" user={currentUser} />
        <div>
          <h1>{t('title')}</h1>
          <p>{t('currentUserDescription')}</p>
        </div>
      </header>

      <HistorySection userId={currentUser.id} />

      <form
        className={classes.section}
        onSubmit={(event) => {
          event.preventDefault();

          void saveDisplayName();
        }}
      >
        <h2>{t('nicknameTitle')}</h2>
        <div className={classes.inlineForm}>
          <div className={classes.field}>
            <TextField
              disabled={isPending}
              id="profile-display-name"
              label={t('nicknameLabel')}
              maxLength={24}
              minLength={2}
              onChange={(event) => setDisplayName(event.target.value)}
              required
              value={displayName}
            />
          </div>
          <Button disabled={isPending} type="submit">
            {t('saveNickname')}
          </Button>
        </div>
        <p className={classes.help}>{t('nicknameRequirements')}</p>
      </form>

      <section className={classes.section}>
        <h2>{t('avatarTitle')}</h2>
        <p className={classes.help}>{t('avatarDescription')}</p>
        <div className={classes.presets}>
          {AVATAR_PRESETS.map((presetId) => (
            <button
              aria-pressed={currentUser.avatarVersion === `preset:${presetId}`}
              className={classes.preset}
              disabled={isPending}
              key={presetId}
              onClick={() => void selectPreset(presetId)}
              type="button"
            >
              <AvatarPresetImage
                className={classes.presetImage}
                presetId={presetId}
              />
              <span>{t(`presets.${presetId}`)}</span>
            </button>
          ))}
        </div>
        <div className={classes.avatarActions}>
          <label className={classes.fileButton}>
            <span>{t('uploadAvatar')}</span>
            <input
              accept="image/jpeg,image/png,image/webp"
              disabled={isPending}
              onChange={uploadAvatar}
              type="file"
            />
          </label>
          <Button
            disabled={isPending}
            onClick={() => void removeAvatar()}
            variant="secondary"
          >
            {t('removeAvatar')}
          </Button>
        </div>
      </section>

      <div className={classes.feedback}>
        {errorMessage === null ? null : (
          <p className={classes.error} role="alert">
            {errorMessage}
          </p>
        )}
        {successMessage === null ? null : (
          <p className={classes.success} role="status">
            {successMessage}
          </p>
        )}
      </div>
    </main>
  );
}
