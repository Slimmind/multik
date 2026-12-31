import { useCallback } from 'react';
import { t } from '../locales/i18n';

export const useNotifications = () => {
  const requestPermission = useCallback(async () => {
    if (!('Notification' in window)) return false;
    if (Notification.permission === 'granted') return true;

    const permission = await Notification.requestPermission();
    return permission === 'granted';
  }, []);

  const showNotification = useCallback((title: string, options?: NotificationOptions) => {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;

    try {
      new Notification(title, {
        icon: '/favicon.svg',
        ...options
      });
    } catch (e) {
      console.warn("Failed to show notification", e);
    }
  }, []);

  const notifyCompleted = useCallback((filename: string) => {
    showNotification(`${t('app.title')}: ${t('app.status.completed')}`, { body: filename });
  }, [showNotification]);

  const notifyError = useCallback((filename: string, message: string) => {
    showNotification(`${t('app.title')}: ${t('app.status.error')}`, { body: `${filename}: ${message}` });
  }, [showNotification]);

  return { requestPermission, showNotification, notifyCompleted, notifyError };
};
