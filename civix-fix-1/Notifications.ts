import { AppState, BackHandler, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';
import { loadLocalKeys, lockText, publicKeys, unlockText } from './Crypto';

// ============================================================
// Phone notifications (new messages, incoming calls) and automatic app updates.
// Both need the installed CIVIX app (APK). In Expo Go they quietly do nothing.
// ============================================================

const SERVER = 'https://civix-server-c961.onrender.com';
const PROJECT_ID = 'c6cf1156-e295-412c-8414-3f755436a7f5';

function load(name: string): any {
  try {
    if (name === 'notifications') return require('expo-notifications');
    if (name === 'updates') return require('expo-updates');
    if (name === 'constants') return require('expo-constants').default;
  } catch {
    return null;
  }
  return null;
}


// ============================================================
// 📞 WhatsApp-style incoming calls (works when CIVIX is closed)
// The server sends a silent "call" message; this code wakes up, and shows a call notification that
// keeps ringing (your CIVIX ringtone) with big Answer / Decline buttons. It stops by itself after
// 1 minute, or at once when the caller hangs up. Needs expo-task-manager + Notifee (in the 2.1 APK).
// ============================================================
const CALL_TASK = 'civix-incoming-call';
function notifeeMod(): any {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const m = require('@notifee/react-native');
    return m && m.default ? m : null;
  } catch {
    return null;
  }
}
function hasNative(name: string) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const core = require('expo-modules-core');
    return !!(core.requireOptionalNativeModule && core.requireOptionalNativeModule(name));
  } catch {
    return false;
  }
}
export function fullCallsSupported() {
  return Platform.OS === 'android' && hasNative('ExpoTaskManager') && !!notifeeMod();
}
// Find {type:'call', ref} inside whatever shape the push arrives in
function findCall(x: any, depth = 0): { type: string; ref: string; title?: string; body?: string; mid?: string } | null {
  if (x == null || depth > 5) return null;
  if (typeof x === 'string') {
    if (!/[{]/.test(x)) return null;
    try {
      return findCall(JSON.parse(x), depth + 1);
    } catch {
      return null;
    }
  }
  if (typeof x !== 'object') return null;
  if ((x.type === 'call' || x.type === 'call_end' || x.type === 'message') && typeof x.ref === 'string') return x;
  for (const k of Object.keys(x)) {
    const r = findCall(x[k], depth + 1);
    if (r) return r;
  }
  return null;
}
async function callChannel(m: any): Promise<string> {
  const n = m.default;
  try {
    // A NEW channel id each time the sound changes, because Android never changes a channel that already exists.
    // New APK (has the CivixPip module and the marimba ringtone inside it): the CIVIX ringtone, looped.
    // Old APK: the phone's own sound, looped, so it always makes noise.
    let hasNewApk = false;
    try { hasNewApk = !!require('expo-modules-core').requireOptionalNativeModule('CivixPip'); } catch { }
    return await n.createChannel({
      id: hasNewApk ? 'calls_ringing_v4' : 'calls_ringing_v3', name: 'Incoming calls (ringing)', importance: m.AndroidImportance.HIGH,
      sound: hasNewApk ? 'civix_ring' : 'default', vibration: true, vibrationPattern: [300, 900, 600, 900], lights: true, lightColor: '#22C55E',
      visibility: m.AndroidVisibility ? m.AndroidVisibility.PUBLIC : undefined,
    });
  } catch {
    return n.createChannel({ id: 'calls_ringing_default', name: 'Incoming calls', importance: m.AndroidImportance.HIGH, sound: 'default', vibration: true });
  }
}
export async function showCallScreen(d: { ref: string; title?: string; body?: string }) {
  const m = notifeeMod();
  if (!m) return;
  // The call may already be over by the time CIVIX wakes up
  try {
    const { data: c } = await supabase.from('calls').select('status').eq('id', d.ref).maybeSingle();
    if (c && (c as any).status !== 'ringing') return dismissQuickCall(d.ref);
  } catch { }
  const n = m.default;
  const channelId = await callChannel(m);
  const open = {
    id: 'default',
    launchActivity: 'default',
    ...(m.AndroidLaunchActivityFlag ? { launchActivityFlags: [m.AndroidLaunchActivityFlag.SINGLE_TOP] } : {}),
  };
  dismissQuickCall(d.ref);
  await n.displayNotification({
    id: `call-${d.ref}`,
    title: d.title || '📞 Incoming call',
    body: d.body || 'Someone is calling you on CIVIX',
    data: { type: 'call', ref: d.ref },
    android: {
      channelId,
      category: m.AndroidCategory ? m.AndroidCategory.CALL : undefined,
      importance: m.AndroidImportance.HIGH,
      visibility: m.AndroidVisibility ? m.AndroidVisibility.PUBLIC : undefined,
      color: '#22C55E',
      ongoing: true,
      autoCancel: false,
      loopSound: true, // keep ringing until answered / declined
      lightUpScreen: true,
      timeoutAfter: 60000,
      fullScreenAction: open,
      pressAction: open,
      actions: [
        { title: '❌ Decline', pressAction: { id: 'decline' } },
        { title: '✅ Answer', pressAction: { ...open, id: 'answer' } },
      ],
    },
  });
}
// Remove the quick "normal" call notification (the server sends it first, for speed)
async function dismissQuickCall(ref?: string) {
  try {
    const N = load('notifications');
    const shown = (await N?.getPresentedNotificationsAsync?.()) || [];
    for (const x of shown) {
      const d = x?.request?.content?.data || {};
      if (d.type === 'call' && (!ref || d.ref === ref)) await N.dismissNotificationAsync(x.request.identifier);
    }
  } catch { }
}
export async function stopCallScreen(ref?: string) {
  dismissQuickCall(ref);
  const m = notifeeMod();
  if (!m) return;
  try {
    if (ref) await m.default.cancelNotification(`call-${ref}`);
    else {
      const shown = await m.default.getDisplayedNotifications();
      for (const x of shown || []) if (String(x.id || '').startsWith('call-')) await m.default.cancelNotification(x.id);
    }
  } catch { }
}


// ============================================================
// 💬 Message notifications that show the real message (end-to-end encrypted)
// The server only knows "🔒 Encrypted message". So it sends a silent signal, and THIS phone
// unlocks the message with its own key and shows it – with a Reply box and "Mark as read",
// like WhatsApp. The message text never passes through Google, Expo or the CIVIX server.
// ============================================================
const CHAT_HISTORY = (conv: string) => `civix_notif_${conv}`;
type Line = { text: string; me?: boolean; at: number };
async function chatLines(conv: string): Promise<Line[]> {
  try {
    const AS = require('@react-native-async-storage/async-storage').default;
    const v = await AS.getItem(CHAT_HISTORY(conv));
    return v ? JSON.parse(v) : [];
  } catch {
    return [];
  }
}
async function saveLines(conv: string, lines: Line[] | null) {
  try {
    const AS = require('@react-native-async-storage/async-storage').default;
    if (!lines) await AS.removeItem(CHAT_HISTORY(conv));
    else await AS.setItem(CHAT_HISTORY(conv), JSON.stringify(lines.slice(-6)));
  } catch { }
}
const MEDIA_LABEL: Record<string, string> = { image: '📷 Photo', video: '🎥 Video', audio: '🎤 Voice message', gif: 'GIF' };
async function myId(): Promise<string | null> {
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.user?.id || null;
  } catch {
    return null;
  }
}
// Private report (Supabase → app_errors, screen 'notif') so we can see why a notification failed
function notifLog(msg: string) {
  try {
    supabase.from('app_errors').insert({ message: msg.slice(0, 500), screen: 'notif' }).then(() => { }, () => { });
  } catch { }
}
// Chat notifications use Expo's notifications: its Reply box works on every phone.
async function chatChannels(N: any) {
  try {
    await N.setNotificationChannelAsync('chat_msgs', { name: 'Chat messages', importance: N.AndroidImportance.HIGH, sound: 'default', vibrationPattern: [0, 250, 200, 250], lightColor: '#FF2D78' });
    await N.setNotificationChannelAsync('chat_quiet', { name: 'Chat replies (silent)', importance: N.AndroidImportance.DEFAULT, sound: null, vibrationPattern: [0], enableVibrate: false });
  } catch (e) {
    notifLog(`channels: ${(e as any)?.message || e}`);
  }
}
async function chatCategory(N: any) {
  try {
    await N.setNotificationCategoryAsync('chat_reply', [
      // Your phone doesn't let apps work in the background for a button, so CIVIX opens for a second,
      // sends the reply, and closes again (back to where you were)
      { identifier: 'reply', buttonTitle: '↩️ Reply', textInput: { submitButtonTitle: 'Send', placeholder: 'Reply… 🔒 encrypted' }, options: { opensAppToForeground: true } },
      { identifier: 'read', buttonTitle: '✓ Mark as read', options: { opensAppToForeground: true } },
    ]);
  } catch (e) {
    notifLog(`category: ${(e as any)?.message || e}`);
  }
}
let chatSetup: Promise<void> | null = null;
function setUpChatNotifications(N: any) {
  if (!chatSetup) chatSetup = (async () => { await chatChannels(N); await chatCategory(N); })();
  return chatSetup;
}
async function drawChat(conv: string, title: string, isGroup: boolean, lines: Line[], quiet: boolean) {
  const N = load('notifications');
  if (!N) return;
  await setUpChatNotifications(N);
  const shown = lines.slice(-5).map(l => (l.me ? `You: ${l.text}` : l.text));
  try {
    await N.scheduleNotificationAsync({
      identifier: `msg-${conv}`, // same chat = same notification (it is updated, not repeated)
      content: {
        title: `${title}  🔒`,
        body: shown.join('\n') || 'New message',
        data: { type: 'message', ref: conv, chat: `#chat:${conv}:${isGroup ? 'g' : 'd'}:${title}` },
        // Reply + Mark as read buttons (the 2.2 APK supports them)
        categoryIdentifier: 'chat_reply',
        sound: quiet ? false : 'default',
        color: '#FF2D78',
        autoDismiss: false, // stays after you reply, so you can reply again
      },
      trigger: Platform.OS === 'android' ? { channelId: quiet ? 'chat_quiet' : 'chat_msgs' } : null,
    });
  } catch (e) {
    notifLog(`draw: ${(e as any)?.message || e}`);
  }
}
// A Reply / Mark as read pressed on a chat notification (CIVIX open, in the background or closed)
const handledReplies = new Set<string>();
// When CIVIX was only opened to send a reply, go back to where you were afterwards
let lastWokeAt = 0;
try {
  let prev = AppState.currentState;
  AppState.addEventListener('change', st => {
    if (st === 'active' && prev !== 'active') lastWokeAt = Date.now();
    prev = st;
  });
} catch { }
function goBackSoon() {
  if (Platform.OS !== 'android') return;
  setTimeout(() => {
    try { BackHandler.exitApp(); } catch { }
  }, 400);
}
export async function handleChatAction(r: any, closeAfter?: boolean): Promise<boolean> {
  const wokeForThis = closeAfter ?? Date.now() - lastWokeAt < 5000;
  try {
    const content = r?.notification?.request?.content || {};
    const data = content.data || {};
    const action = r?.actionIdentifier;
    if (data.type !== 'message' || !data.ref || (action !== 'reply' && action !== 'read')) return false;
    const key = `${r?.notification?.request?.identifier}:${r?.notification?.date}:${action}:${r?.userText || ''}`;
    if (handledReplies.has(key)) return true;
    handledReplies.add(key);
    // Remember it on the phone too, so a restart never sends the same reply twice
    try {
      const AS = require('@react-native-async-storage/async-storage').default;
      const done = JSON.parse((await AS.getItem('civix_replies_done')) || '[]') as string[];
      if (done.includes(key)) return true;
      await AS.setItem('civix_replies_done', JSON.stringify([...done.slice(-50), key]));
    } catch { }
    notifLog(`event: ${action}`);
    if (action === 'reply') await replyFromNotification(String(data.ref), String(r?.userText ?? ''));
    else await markChatRead(String(data.ref));
    if (wokeForThis) goBackSoon();
    return true;
  } catch (e) {
    notifLog(`action: ${(e as any)?.message || e}`);
    return true;
  }
}
// Tell the sender "Delivered" (✓✓): this phone has received the message (part20.sql)
export async function markDelivered(conv?: string) {
  try {
    const uid = await myId();
    if (!uid) return;
    let q = supabase.from('conversation_members').update({ delivered_at: new Date().toISOString() }).eq('user_id', uid);
    if (conv) q = q.eq('conversation_id', conv);
    await q;
  } catch { }
}
// Remember chat names for the reply notification
const KEY_CHAT_INFO = (conv: string) => `civix_notif_info_${conv}`;
// The chat you are looking at right now (no notification for it)
let openChat: string | null = null;
export function setOpenChat(conv: string | null) {
  openChat = conv;
}
const shownMsgs = new Set<string>();
// Show a new message as a phone notification – from any screen in CIVIX, or with CIVIX closed.
// Returns false if this phone can't (then the caller shows the small in-app alert).
export async function showMessageNotification(conv: string, mid: string, senderName: string): Promise<boolean> {
  if (!notifeeMod()) return false;
  await showMessage(conv, mid, senderName);
  return true;
}
async function showMessage(conv: string, mid: string, senderName: string) {
  if (!mid || shownMsgs.has(mid)) return;
  if (openChat === conv && AppState.currentState === 'active') return; // you are reading this chat
  shownMsgs.add(mid);
  if (shownMsgs.size > 500) shownMsgs.clear();
  // Never stay silent: if anything fails, still show "New message 🔒"
  let title = senderName || 'New message';
  let isGroup = false;
  let text = 'New message';
  try {
    const uid = await myId();
    if (uid) {
      const { data: msg, error } = await supabase.from('messages').select('id, body, cipher, media_type, sender_id, conversation_id').eq('id', mid).maybeSingle();
      if (error) notifLog(`read message: ${error.message}`);
      const mm: any = msg;
      if (mm && mm.sender_id === uid) return; // my own message
      markDelivered(conv);
      if (mm) {
        text = mm.body || text;
        if (mm.media_type) text = MEDIA_LABEL[mm.media_type] || '📎 File';
        else if (mm.cipher) {
          const ok = await loadLocalKeys(uid);
          const t = ok ? unlockText(mm.cipher, uid) : null;
          if (!t) notifLog(ok ? 'unlock failed' : 'no key on this phone');
          text = t || 'New message';
        }
      }
      const { data: c } = await supabase.from('conversations').select('title, is_group').eq('id', conv).maybeSingle();
      isGroup = !!(c as any)?.is_group;
      if (isGroup) title = String((c as any)?.title || 'Group');
    } else notifLog('no session in background');
  } catch (e) {
    notifLog(`show: ${(e as any)?.message || e}`);
  }
  try {
    const line = isGroup && senderName ? `${senderName}: ${text}` : text;
    const lines = [...(await chatLines(conv)), { text: line.slice(0, 300), at: Date.now() }];
    await saveLines(conv, lines);
    try {
      const AS = require('@react-native-async-storage/async-storage').default;
      await AS.setItem(KEY_CHAT_INFO(conv), JSON.stringify({ title, isGroup }));
    } catch { }
    await drawChat(conv, title, isGroup, lines, false);
  } catch (e) {
    notifLog(`draw: ${(e as any)?.message || e}`);
  }
}
const recentReplies = new Map<string, number>();
async function replyFromNotification(conv: string, text: string) {
  const body = text.trim();
  notifLog(`reply: start (${body ? body.length + ' letters' : 'EMPTY text'})`);
  if (!body) return;
  // The same reply can be reported twice (two listeners): send it only once
  const key = `${conv}:${body}`;
  const prev = recentReplies.get(key);
  if (prev && Date.now() - prev < 4000) return;
  recentReplies.set(key, Date.now());
  const uid = await myId();
  if (!uid) {
    notifLog('reply: not signed in here');
    return;
  }
  let info = { title: 'Chat', isGroup: false };
  try {
    const AS = require('@react-native-async-storage/async-storage').default;
    const v = await AS.getItem(KEY_CHAT_INFO(conv));
    if (v) info = JSON.parse(v);
  } catch { }
  try {
    // Lock the reply for everyone in the chat (same as sending inside the app)
    const { data: mem } = await supabase.from('conversation_members').select('user_id').eq('conversation_id', conv);
    const ids = ((mem as any[]) || []).map(r => r.user_id);
    let row: any = { conversation_id: conv, body };
    if (ids.length && (await loadLocalKeys(uid))) {
      const keys = await publicKeys(ids);
      const pubs: Record<string, string> = {};
      ids.forEach(id => { if (keys[id]?.pub) pubs[id] = keys[id].pub as string; });
      if (Object.keys(pubs).length === ids.length) {
        try {
          row = { conversation_id: conv, body: '🔒 Encrypted message', cipher: lockText(body, pubs) };
        } catch { }
      }
    }
    const { data, error } = await supabase.from('messages').insert(row).select('id').single();
    if (error || !data) {
      notifLog(`reply: save failed – ${error?.message || 'no data'}`);
      throw error || new Error('not sent');
    }
    notifLog('reply: saved ✓');
    // Wait until the other person is told (Android may stop CIVIX right after this)
    const sent = await pushNotify('message', (data as any).id);
    if (!sent) notifLog('reply: could not notify the other person');
    const lines = [...(await chatLines(conv)), { text: body, me: true, at: Date.now() }];
    await saveLines(conv, lines);
    await drawChat(conv, info.title, info.isGroup, lines, true);
  } catch {
    const m = notifeeMod();
    try {
      await m?.default.displayNotification({
        id: `msg-fail-${conv}`,
        title: 'Reply not sent',
        body: 'Open CIVIX to send it again.',
        android: { channelId: 'messages_e2ee', pressAction: { id: 'default', launchActivity: 'default' } },
      });
    } catch { }
  }
}
async function markChatRead(conv: string) {
  const uid = await myId();
  if (uid) {
    try { await supabase.from('conversation_members').update({ last_read_at: new Date().toISOString() }).eq('conversation_id', conv).eq('user_id', uid); } catch { }
  }
  await clearChatNotification(conv);
}
// Opening a chat in CIVIX clears its notification
export async function clearChatNotification(conv: string) {
  await saveLines(conv, null);
  try { await load('notifications')?.dismissNotificationAsync(`msg-${conv}`); } catch { }
  const m = notifeeMod();
  try { await m?.default.cancelNotification(`msg-${conv}`); } catch { }
}

function findResponse(x: any, depth = 0): any {
  if (!x || typeof x !== 'object' || depth > 4) return null;
  if (typeof x.actionIdentifier === 'string' && x.notification) return x;
  for (const k of Object.keys(x)) {
    const r = findResponse(x[k], depth + 1);
    if (r) return r;
  }
  return null;
}
// Runs when the silent call / message signal arrives (also when CIVIX is closed)
try {
  if (fullCallsSupported()) {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const TM = require('expo-task-manager');
    if (!TM.isTaskDefined || !TM.isTaskDefined(CALL_TASK)) {
      TM.defineTask(CALL_TASK, async ({ data, error }: any) => {
        if (error) return;
        // "Reply" / "Mark as read" pressed while CIVIX is closed
        const resp = findResponse(data);
        if (resp) {
          await handleChatAction(resp);
          return;
        }
        const d = findCall(data);
        if (!d) return;
        if (d.type === 'call_end') return stopCallScreen(d.ref);
        if (d.type === 'message') {
          return showMessage(d.ref, d.mid || '', d.title || '');
        }
        if (AppState.currentState === 'active') return; // CIVIX is open: the in-app call screen shows instead
        await showCallScreen(d);
      });
    }
    // "Decline" pressed while CIVIX is closed
    const m = notifeeMod();
    m.default.onBackgroundEvent(async ({ type, detail }: any) => {
      const ref = detail?.notification?.data?.ref;
      if (!ref) return;
      if (detail?.notification?.data?.type === 'message' && type === m.EventType.ACTION_PRESS) {
        notifLog(`event (closed): ${detail?.pressAction?.id}`);
        if (detail?.pressAction?.id === 'reply') await replyFromNotification(ref, String(detail.input ?? ''));
        if (detail?.pressAction?.id === 'read') await markChatRead(ref);
        return;
      }
      if (type === m.EventType.ACTION_PRESS && detail?.pressAction?.id === 'decline') {
        await stopCallScreen(ref);
        try { await supabase.rpc('decline_call', { call_id: ref }); } catch { }
      }
    });
  }
} catch (e) {
  console.log('Full call screen not available:', (e as any)?.message || e);
}

// Tell our database whether this phone can show the ringing call screen by itself
async function setUpFullCalls(N: any, token: string) {
  let ok = false;
  try {
    if (fullCallsSupported() && N.registerTaskAsync) {
      await N.registerTaskAsync(CALL_TASK);
      ok = true;
    }
  } catch (e) {
    console.log('Call task error:', (e as any)?.message || e);
  }
  try { await supabase.rpc('set_full_call', { push_token: token, can: ok }); } catch { }
}

let handlerSet = false;
function setUpHandler(N: any) {
  if (handlerSet) return;
  handlerSet = true;
  // Show notifications even while CIVIX is open
  N.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

let savedToken: string | null = null;

// Ask for permission and save this phone's notification address for the signed-in person
export async function registerForNotifications(): Promise<string | null> {
  const N = load('notifications');
  if (!N) return null;
  try {
    setUpHandler(N);
    if (Platform.OS === 'android') {
      await N.setNotificationChannelAsync('messages', {
        name: 'Messages',
        importance: N.AndroidImportance.HIGH,
        sound: 'default',
        vibrationPattern: [0, 250, 200, 250],
        lightColor: '#FF2D78',
      });
      await N.setNotificationChannelAsync('activity', {
        name: 'Likes, comments and follows',
        importance: N.AndroidImportance.DEFAULT,
        sound: 'default',
        lightColor: '#FF2D78',
      });
      // Calls with your CIVIX ringtone (works when CIVIX is closed; needs the 2.1.0 APK for the sound)
      await N.setNotificationChannelAsync('calls_ring', {
        name: 'Incoming calls',
        importance: N.AndroidImportance.MAX,
        sound: 'civix_ring.mp3',
        vibrationPattern: [0, 800, 600, 800, 600, 800],
        lightColor: '#22C55E',
        lockscreenVisibility: N.AndroidNotificationVisibility?.PUBLIC,
      });
      // v2: same idea for the normal call notification (the quick one the server sends first)
      await N.setNotificationChannelAsync('calls_ring_v2', {
        name: 'Incoming calls (ringing)',
        importance: N.AndroidImportance.MAX,
        sound: 'default',
        vibrationPattern: [0, 800, 600, 800, 600, 800],
        lightColor: '#22C55E',
        lockscreenVisibility: N.AndroidNotificationVisibility?.PUBLIC,
        bypassDnd: false,
      });
      await N.setNotificationChannelAsync('calls', {
        name: 'Calls',
        importance: N.AndroidImportance.MAX,
        sound: 'default',
        vibrationPattern: [0, 800, 600, 800, 600, 800],
        lightColor: '#22C55E',
      });
    }
    await setUpChatNotifications(N);
    // Incoming call notifications get "Answer" and "Decline" buttons
    try {
      await N.setNotificationCategoryAsync('call', [
        { identifier: 'answer', buttonTitle: '✅ Answer', options: { opensAppToForeground: true } },
        { identifier: 'decline', buttonTitle: '❌ Decline', options: { opensAppToForeground: true, isDestructive: true } },
      ]);
    } catch { }
    let { status } = await N.getPermissionsAsync();
    if (status !== 'granted') status = (await N.requestPermissionsAsync()).status;
    if (status !== 'granted') return null;

    const C = load('constants');
    const projectId = C?.expoConfig?.extra?.eas?.projectId || C?.easConfig?.projectId || PROJECT_ID;
    const token = (await N.getExpoPushTokenAsync({ projectId })).data as string;
    if (!token) return null;
    savedToken = token;
    await supabase.rpc('save_push_token', { push_token: token });
    setUpFullCalls(N, token).catch(() => { });
    return token;
  } catch (e) {
    // Expo Go, or Firebase not set up yet
    console.log('Notifications not available:', (e as any)?.message || e);
    return null;
  }
}

// Stop notifications on this phone (when signing out)
export async function forgetThisPhone() {
  if (!savedToken) return;
  try {
    await supabase.rpc('remove_push_token', { push_token: savedToken });
  } catch { }
}

// Ask the CIVIX server to notify the other person (it checks that you really sent it)
export async function pushNotify(type: 'message' | 'call' | 'call_end' | 'like' | 'comment' | 'follow' | 'story_like', id: string): Promise<boolean> {
  try {
    let { data } = await supabase.auth.getSession();
    // In the background the sign-in can be old: refresh it first
    const exp = data.session?.expires_at ? data.session.expires_at * 1000 : 0;
    if (data.session && exp && exp < Date.now() + 60 * 1000) {
      const r = await supabase.auth.refreshSession();
      if (r.data.session) data = { session: r.data.session } as any;
    }
    const access = data.session?.access_token;
    if (!access) return false;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const r = await fetch(`${SERVER}/api/notify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${access}` },
          body: JSON.stringify({ type, id }),
        });
        if (r.ok) return true;
      } catch { }
    }
    return false;
  } catch {
    return false;
  }
}

// Show a notification right now on this phone (no server)
export function notifyLocal(title: string, body: string, data: Record<string, string> = {}) {
  const N = load('notifications');
  if (!N) return;
  try {
    N.scheduleNotificationAsync({
      content: { title, body, data, sound: false },
      trigger: Platform.OS === 'android' ? { channelId: 'activity' } : null,
    }).catch(() => { });
  } catch { }
}

// "Test notifications": the server sends this phone a test after 10 seconds
export async function testNotifications(kind: 'message' | 'call' = 'message'): Promise<string | null> {
  const token = await registerForNotifications();
  if (!token) return 'Notifications are off for CIVIX, or this is Expo Go. Turn them on in Settings → Apps → CIVIX → Notifications.';
  try {
    const { data } = await supabase.auth.getSession();
    const access = data.session?.access_token;
    if (!access) return 'Please sign in first.';
    const r = await fetch(`${SERVER}/api/test-push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${access}` },
      body: JSON.stringify({ token, kind }),
    });
    if (!r.ok) return 'The server could not send it. Try again in a minute.';
    return null;
  } catch {
    return 'No internet. Try again.';
  }
}

export type TapData = { type?: string; ref?: string; chat?: string; action?: 'answer' | 'decline' | 'open' | 'reply' | 'read' };

function toTap(r: any): TapData {
  const data = (r && r.notification && r.notification.request && r.notification.request.content.data) || {};
  const id = r && r.actionIdentifier;
  const action = id === 'answer' ? 'answer' : id === 'decline' ? 'decline' : id === 'reply' || id === 'read' ? (id as any) : 'open';
  return { ...data, action };
}

// Run something when a notification (or one of its buttons) is tapped.
// Also works when the tap opened CIVIX from fully closed.
export function onNotificationTap(handler: (data: TapData) => void): () => void {
  const N = load('notifications');
  if (!N) return () => { };
  let alive = true;
  try {
    const sub = N.addNotificationResponseReceivedListener(async (r: any) => {
      if (await handleChatAction(r)) return; // Reply / Mark as read: done without opening anything
      AsyncStorage.setItem('civix_last_tap', `${r?.notification?.request?.identifier || ''}|${r?.actionIdentifier || ''}`).catch(() => { });
      handler(toTap(r));
    });
    // CIVIX was closed and the tap opened it
    N.getLastNotificationResponseAsync?.()
      .then(async (r: any) => {
        if (!alive || !r) return;
        const when = r.notification && r.notification.date ? Number(r.notification.date) : 0;
        const age = when ? Date.now() - (when < 1e12 ? when * 1000 : when) : 0;
        // Safety net: a reply typed while CIVIX was closed is sent now if it wasn't yet (never twice)
        if (age < 10 * 60 * 1000 && (await handleChatAction(r, true))) return;
        // Open it once, even if it arrived hours ago (each notification only once – never again on the next start)
        if (age > 2 * 24 * 3600 * 1000) return;
        const key = `${r.notification?.request?.identifier || when}|${r.actionIdentifier || ''}`;
        const last = await AsyncStorage.getItem('civix_last_tap').catch(() => null);
        if (last === key) return;
        AsyncStorage.setItem('civix_last_tap', key).catch(() => { });
        handler(toTap(r));
      })
      .catch(() => { });
    // Taps on the ringing call screen (Notifee)
    let unNotifee = () => { };
    const m = notifeeMod();
    if (m) {
      const fromNotifee = (detail: any): TapData | null => {
        const data = detail?.notification?.data;
        if (data && data.type === 'message' && data.ref) {
          const id = detail?.pressAction?.id;
          if (id === 'reply' || id === 'read') return null; // handled without opening the chat
          return { type: 'message', ref: data.ref, chat: data.chat } as any;
        }
        if (!data || data.type !== 'call' || !data.ref) return null;
        const id = detail?.pressAction?.id;
        return { type: 'call', ref: data.ref, action: id === 'answer' ? 'answer' : id === 'decline' ? 'decline' : 'open' };
      };
      m.default.getInitialNotification?.()
        .then((r: any) => {
          const t = r && fromNotifee(r);
          if (alive && t) {
            if (t.type === 'call') stopCallScreen(t.ref);
            handler(t);
          }
        })
        .catch(() => { });
      unNotifee = m.default.onForegroundEvent(({ type, detail }: any) => {
        if (type !== m.EventType.PRESS && type !== m.EventType.ACTION_PRESS) return;
        if (detail?.notification?.data?.type === 'message' && type === m.EventType.ACTION_PRESS) {
          // Reply / Mark as read pressed while CIVIX is open in the background
          const ref = detail.notification.data.ref;
          notifLog(`event (open): ${detail?.pressAction?.id}`);
          if (detail?.pressAction?.id === 'reply') replyFromNotification(ref, String(detail.input ?? ''));
          if (detail?.pressAction?.id === 'read') markChatRead(ref);
        }
        const t = fromNotifee(detail);
        if (t) {
          if (t.type === 'call') stopCallScreen(t.ref);
          handler(t);
        }
      });
    }
    return () => {
      alive = false;
      sub.remove();
      try { unNotifee(); } catch { }
    };
  } catch {
    return () => { };
  }
}

// ---------- Automatic updates (no reinstalling) ----------
// When a new version is published with "eas update", CIVIX downloads it and restarts itself.
export async function checkForAppUpdate(onUpdating?: () => void) {
  if (__DEV__) return; // not while testing in Expo Go
  const U = load('updates');
  if (!U || !U.isEnabled) return;
  try {
    const result = await U.checkForUpdateAsync();
    if (!result.isAvailable) return;
    onUpdating?.();
    await U.fetchUpdateAsync();
    await U.reloadAsync();
  } catch (e) {
    console.log('Update check failed:', (e as any)?.message || e);
  }
}
