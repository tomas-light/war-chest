import {
  type KeyboardEvent,
  type MouseEvent,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useAuthSession } from '#/entities/auth-session';
import { useApiErrorMessage } from '#/shared/api';

export function useGameHeaderMenu() {
  const getApiErrorMessage = useApiErrorMessage();
  const { logout, session } = useAuthSession();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isDeveloperPanelOpen, setIsDeveloperPanelOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!isMenuOpen) {
      return;
    }

    const previousActiveElement = document.activeElement;
    const menuButtonElement = menuButtonRef.current;
    const firstFocusableElement = getFocusableElements(menuRef.current)[0];
    firstFocusableElement?.focus();

    return () => {
      if (previousActiveElement instanceof HTMLElement) {
        previousActiveElement.focus();
      } else {
        menuButtonElement?.focus();
      }
    };
  }, [isMenuOpen]);

  return {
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
  };

  function openMenu(): void {
    setIsMenuOpen(true);
  }

  function closeMenu(): void {
    setIsMenuOpen(false);
  }

  function openDeveloperPanel(): void {
    closeMenu();
    setIsDeveloperPanelOpen(true);
  }

  function closeDeveloperPanel(): void {
    setIsDeveloperPanelOpen(false);
  }

  function handleOutsideClick(event: MouseEvent<HTMLDivElement>): void {
    if (event.target === event.currentTarget) {
      closeMenu();
    }
  }

  function handleMenuKeyDown(event: KeyboardEvent<HTMLElement>): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu();
      return;
    }

    if (event.key !== 'Tab') {
      return;
    }

    const focusableElements = getFocusableElements(menuRef.current);
    const firstElement = focusableElements[0];
    const lastElement = focusableElements.at(-1);

    if (event.shiftKey && document.activeElement === firstElement) {
      event.preventDefault();
      lastElement?.focus();
    } else if (!event.shiftKey && document.activeElement === lastElement) {
      event.preventDefault();
      firstElement?.focus();
    }
  }

  async function handleLogout(): Promise<void> {
    setErrorMessage(null);
    setIsLoggingOut(true);

    try {
      await logout();
    } catch (error: unknown) {
      setErrorMessage(getApiErrorMessage(error));
    } finally {
      setIsLoggingOut(false);
    }
  }
}

function getFocusableElements(container: HTMLElement | null): HTMLElement[] {
  if (container === null) {
    return [];
  }

  return Array.from(
    container.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), select, [tabindex]:not([tabindex="-1"])'
    )
  );
}
