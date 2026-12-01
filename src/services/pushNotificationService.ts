import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { getMessaging, getToken, isSupported } from 'firebase/messaging';
import {
  app,
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from './alertFirebase';
import { normalizeSchoolCode, isValidSchoolCodeFormat } from './firebaseAuthService';
import type { PushEnvironmentDiagnostics } from '../types/messaging';

const notifiedMessageIds = new Set<string>();

function getConfiguredVapidKey(): string {
  const raw = import.meta.env.VITE_FIREBASE_VAPID_KEY;
  return typeof raw === 'string' ? raw.trim() : '';
}

export async function getPushEnvironmentDiagnostics(
  activeFcmToken: string | null = null
): Promise<PushEnvironmentDiagnostics> {
  const browserNotificationSupported =
    typeof window !== 'undefined' && 'Notification' in window;
  const permissionState: NotificationPermission | 'unsupported' =
    browserNotificationSupported ? Notification.permission : 'unsupported';
  const serviceWorkerSupported =
    typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
  const vapidKeyConfigured = Boolean(getConfiguredVapidKey());

  let fcmSdkSupported: boolean | null = null;
  try {
    fcmSdkSupported = await isSupported();
  } catch {
    fcmSdkSupported = false;
  }

  const foregroundAlertsActive =
    browserNotificationSupported && permissionState === 'granted';

  let limitationReason = '';
  if (!browserNotificationSupported) {
    limitationReason = 'Browser Notification API is not supported in this browser.';
  } else if (permissionState === 'denied') {
    limitationReason = 'Notifications are blocked in browser site settings.';
  } else if (!vapidKeyConfigured) {
    limitationReason =
      'Foreground browser alerts work when permitted, but background Web Push requires configuring VITE_FIREBASE_VAPID_KEY, a Firebase Messaging Service Worker, and a trusted server-side sender (Cloud Functions / Firebase Admin SDK).';
  } else {
    limitationReason =
      'FCM client token can register if service worker loads, but closed-tab background push dispatch still requires a trusted server-side sender.';
  }

  return {
    browserNotificationSupported,
    permissionState,
    serviceWorkerSupported,
    vapidKeyConfigured,
    fcmSdkSupported,
    activeFcmToken,
    foregroundAlertsActive,
    backgroundPushReady: Boolean(
      vapidKeyConfigured && fcmSdkSupported && activeFcmToken && serviceWorkerSupported
    ),
    limitationReason,
  };
}

export async function requestBrowserNotificationPermission(): Promise<{
  granted: boolean;
  permission: NotificationPermission | 'unsupported';
  message: string;
}> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return {
      granted: false,
      permission: 'unsupported',
      message: 'This browser does not support desktop notifications.',
    };
  }

  try {
    const result = await Notification.requestPermission();
    if (result === 'granted') {
      return {
        granted: true,
        permission: result,
        message: 'Foreground emergency alerts enabled while SURAKSHA is open.',
      };
    }
    if (result === 'denied') {
      return {
        granted: false,
        permission: result,
        message: 'Notification permission denied in browser settings.',
      };
    }
    return {
      granted: false,
      permission: result,
      message: 'Notification permission prompt dismissed.',
    };
  } catch {
    return {
      granted: false,
      permission: Notification.permission,
      message: 'Unable to request notification permission in this context.',
    };
  }
}

export async function registerOptionalFcmDeviceToken(
  rawSchoolCode: string
): Promise<{ registered: boolean; token: string | null; reason: string }> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    return { registered: false, token: null, reason: 'Verified sign-in required.' };
  }

  const vapidKey = getConfiguredVapidKey();
  if (!vapidKey) {
    return {
      registered: false,
      token: null,
      reason: 'VITE_FIREBASE_VAPID_KEY is not configured; foreground browser notifications remain available.',
    };
  }

  if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') {
    return { registered: false, token: null, reason: 'Browser notification permission not granted.' };
  }

  const supported = await isSupported().catch(() => false);
  if (!supported) {
    return { registered: false, token: null, reason: 'Firebase Messaging SDK unsupported in this browser.' };
  }

  const schoolCode = normalizeSchoolCode(rawSchoolCode);
  if (!isValidSchoolCodeFormat(schoolCode)) {
    return { registered: false, token: null, reason: 'Invalid school code.' };
  }

  try {
    const messaging = getMessaging(app);
    const token = await getToken(messaging, { vapidKey });
    if (!token) {
      return { registered: false, token: null, reason: 'No FCM token returned.' };
    }

    const deviceId = `web_${user.uid.slice(0, 16)}_${token.slice(0, 16)}`.replace(/[^a-zA-Z0-9_-]/g, '_');
    const path = `schools/${schoolCode}/userDevices/${deviceId}`;
    try {
      await setDoc(doc(db, 'schools', schoolCode, 'userDevices', deviceId), {
        deviceId,
        uid: user.uid,
        schoolCode,
        token,
        platform: 'web',
        updatedAt: serverTimestamp(),
      });
      return {
        registered: true,
        token,
        reason: 'FCM Web token stored for this school device (server sender still required for background push).',
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  } catch (err) {
    return {
      registered: false,
      token: null,
      reason:
        err instanceof Error
          ? err.message
          : 'FCM registration requires a registered firebase-messaging-sw.js service worker.',
    };
  }
}

export function triggerForegroundNotificationIfPermitted(params: {
  messageId: string;
  title: string;
  body: string;
  priority: 'CRITICAL' | 'HIGH' | 'NORMAL';
  onClick?: () => void;
}): boolean {
  if (notifiedMessageIds.has(params.messageId)) {
    return false;
  }
  notifiedMessageIds.add(params.messageId);
  if (notifiedMessageIds.size > 250) {
    const first = notifiedMessageIds.values().next().value;
    if (first) notifiedMessageIds.delete(first);
  }

  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  try {
    const prefix =
      params.priority === 'CRITICAL'
        ? '[CRITICAL SURAKSHA ALERT] '
        : params.priority === 'HIGH'
        ? '[HIGH PRIORITY] '
        : '';
    const notif = new Notification(`${prefix}${params.title}`, {
      body: params.body.slice(0, 220),
      tag: params.messageId,
      requireInteraction: params.priority === 'CRITICAL',
    });
    if (params.onClick) {
      notif.onclick = () => {
        window.focus();
        params.onClick?.();
        notif.close();
      };
    }
    return true;
  } catch {
    return false;
  }
}
