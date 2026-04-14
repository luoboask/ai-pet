'use client';

let permissionGranted = false;

export async function requestNotificationPermission(): Promise<boolean> {
  if (!('Notification' in window)) return false;
  if (Notification.permission === 'granted') {
    permissionGranted = true;
    return true;
  }
  if (Notification.permission === 'denied') return false;
  const result = await Notification.requestPermission();
  permissionGranted = result === 'granted';
  return permissionGranted;
}

export function sendPetNotification(title: string, body: string, icon = '🐱') {
  if (!permissionGranted || !('Notification' in window)) return;
  if (document.visibilityState === 'visible') return;
  try {
    new Notification(title, { body, icon: `/favicon.ico`, badge: `/favicon.ico`, tag: 'pet-attention' });
  } catch { /* mobile may not support */ }
}

const ATTENTION_MESSAGES: Record<string, { title: string; body: string }> = {
  hungry: { title: '宠物饿了！', body: '快来喂饭，肚子咕咕叫了...' },
  sad: { title: '宠物不开心', body: '过来陪我玩一会吧...' },
  sick: { title: '宠物生病了！', body: '快来治疗，不然会越来越严重...' },
  low_energy: { title: '宠物精力不足', body: '该让宠物休息了，关灯睡觉吧' },
  lonely: { title: '宠物想你了', body: '好久没来看我了...' },
  poop: { title: '该打扫了！', body: '便便太多了，赶紧清理吧' },
};

export function notifyAttention(attentionType: string) {
  const msg = ATTENTION_MESSAGES[attentionType];
  if (msg) sendPetNotification(msg.title, msg.body);
}
