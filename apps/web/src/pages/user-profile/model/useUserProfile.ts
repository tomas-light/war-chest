import type { AvatarPresetId } from '@war-chest/api-contracts';
import { type ChangeEvent, useState } from 'react';
import { useParams } from 'react-router';
import { useAuthSession } from '#/entities/auth-session';
import { usePublicUserQuery } from '#/entities/user';
import { useApiErrorMessage } from '#/shared/api';
import { useTranslation } from '#/shared/i18n/useTranslation';

export function useUserProfile() {
  const { t } = useTranslation('pages/user-profile', {
    keyPrefix: 'UserProfilePage',
  });

  const { userId } = useParams();
  const publicUserQuery = usePublicUserQuery(userId ?? '');

  const {
    removeAvatar: removeCurrentUserAvatar,
    selectAvatarPreset,
    session,
    updateDisplayName,
    uploadAvatar: uploadCurrentUserAvatar,
  } = useAuthSession();

  const getApiErrorMessage = useApiErrorMessage();
  const [displayName, setDisplayName] = useState(
    session?.user.displayName ?? ''
  );
  const [isPending, setIsPending] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  return {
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
  };

  function saveDisplayName(): Promise<void> {
    return mutateProfile(
      () => updateDisplayName(displayName),
      t('nicknameSaved')
    );
  }

  function selectPreset(presetId: AvatarPresetId): Promise<void> {
    if (session?.user.avatarVersion === `preset:${presetId}`) {
      return Promise.resolve();
    }

    return mutateProfile(() => selectAvatarPreset(presetId), t('avatarSaved'));
  }

  function uploadAvatar(event: ChangeEvent<HTMLInputElement>): void {
    const [file] = event.target.files ?? [];

    if (file === undefined) {
      return;
    }

    void mutateProfile(() => uploadCurrentUserAvatar(file), t('avatarSaved'));
    event.target.value = '';
  }

  function removeAvatar(): Promise<void> {
    return mutateProfile(removeCurrentUserAvatar, t('avatarRemoved'));
  }

  async function mutateProfile(
    mutation: () => Promise<unknown>,
    success: string
  ): Promise<void> {
    if (isPending) {
      return;
    }

    setIsPending(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      await mutation();
      setSuccessMessage(success);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error));
    } finally {
      setIsPending(false);
    }
  }
}
