import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  AppState,
  Easing,
  BackHandler,
  Dimensions,
  FlatList,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  Share,
  StatusBar as RNStatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LOOK, TH, setLook } from './Theme';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { useVideoPlayer, VideoView } from 'expo-video';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import MessagesScreen, { ForgotPassword, PasswordChecklist, PasswordInput, passwordOk, signInWithLogin } from './Messages';
import { supabase } from './supabase';
import {
  ReelCard, ReelComments, SeekBar, SendReelSheet, clearOfflineReels, downloadOfflineReels, getOfflineReels,
  inferMood, liteReel, moodBoost, nextSpeed, setReelOpener, useReelCommentCount,
} from './Reels';
import type { MoodEvent, ReelLite } from './Reels';
import { CallProvider, useCalls } from './Calls';
import HubScreen from './Hub';
import { DialogHost } from './Dialog';
import { WhatsNew, useWhatsNew } from './WhatsNew';
import { Tour, useTour } from './Tour';
import { UpdateGate, checkForUpdatesNow } from './UpdateGate';
import { runBackHandlers, useBack } from './Back';
import { Glyph, GlowFrame, GlowIcon, LogoPulse, NeonRail, SnakeBorder, isReduceMotion, setReduceMotion } from './Glyphs';
import { MusicLayer, RecipeModal, ThisOrThatCard, WordCard, musicStore } from './Extras';
import { SavedItem, SavedScreen, loadSaved, searchSaved, setSavedItem, useSavedItems } from './Collections';
import { KeyGate, MfaGate, SecurityCenter, reportError } from './Security';
import MoreScreen, { saveDraft } from './More';
import { loadLocalKeys, unlockText } from './Crypto';
import { PodcastMiniBar, PodcastProvider } from './Podcasts';
import type { Draft } from './More';
import { usePrefs } from './Prefs';
import { interestScore, loadInterest, mixAuthors, noteInterest, notePerson, viewEnd, viewStart } from './Interest';
import { AudiencePicker, CircleChips, CircleManager, InviteCodeSheet, useCircles } from './Circles';
import { TasteSheet } from './Taste';
import { checkForAppUpdate, forgetThisPhone, onNotificationTap, registerForNotifications, markDelivered, showMessageNotification, testNotifications } from './Notifications';
import {
  PostCard,
  LikeBurst,
  shortCount,
  PostGrid,
  PostScreen,
  StoriesBar,
  StoryEditor,
  StoryViewer,
  MusicChip,
  MusicPicker,
  stopMusic,
  UserAvatar,
  followCounts,
  amIFollowing,
  deletePost as deleteOnlinePost,
  loadFeedPosts,
  loadStories,
  loadUserPosts,
  pickMedia,
  saveToGallery,
  HighlightsRow,
  loadHighlights,
  setFollow,
  setLike,
  uploadMedia,
  useSession,
  ActivityScreen,
  POST_FIELDS,
  PROFILE_FIELDS,
  askReport,
  confirmBlock,
  countUnreadActivity,
  followStatus,
  loadMyBlocks,
  loadSavedIds,
  loadSavedPosts,
  setSaved,
  unblock,
  FollowListScreen,
  prefetchImages,
} from './Social';
import type { MusicTrack, Picked, PostRow, Profile, StoryGroup, StoryOverlayData } from './Social';

// ============================================================
// Settings
// ============================================================

const SERVER = 'https://civix-server-c961.onrender.com';
const API_URL = `${SERVER}/api/news`;
const SEEN_STORIES_KEY = 'civix_seen_stories';
const SOCIAL_CACHE_KEY = 'civix_cache_social';
const FEED_CACHE_KEY = 'civix_cache_feed';
const REELS_CACHE_KEY = 'civix_cache_reels';
const DISCOVER_CACHE_KEY = 'civix_cache_discover';
const STORAGE_KEY = 'civix_app_v2';
const REELS_KEY = 'civix_reels_taste_v1';
const MUTE_KEY = 'civix_reels_muted';
const TOP_PAD = Platform.OS === 'android' ? (RNStatusBar.currentHeight ?? 28) : 0;
const BOTTOM_PAD = Platform.OS === 'android' ? 12 : 0;
const SCREEN_W = Dimensions.get('window').width;

// ============================================================
// Theme
// ============================================================

// Insta-style: pure black, white text, orange → pink → purple gradient
const T = {
  bg: TH.bg,
  surface: TH.surface,
  surface2: TH.surface2,
  border: TH.border,
  text: '#FFFFFF',
  soft: '#E0E0E0',
  muted: '#8E8E93',
  accent: '#FF2D78',
  accentLight: '#FF8FB4',
  accentSoft: 'rgba(255,45,120,0.14)',
  accentInk: '#FFFFFF',
  cyan: '#22D3EE',
  like: '#FF3040',
  gold: '#FFD60A',
};
const GRAD_CSS = 'none';
// Clean icons (no neon pink wash)
const NEON: any = {};
// Pure pitch-black background by default (aurora glow only in Midnight look)
const PAGE_GLOW = LOOK === 'midnight'
  ? 'linear-gradient(180deg, #2A2350 0%, #1A2036 28%, #161C2B 60%)'
  : 'none';
// Primary accent pill background
const GR: any = { backgroundColor: T.accent };

// Topics = news categories on the server
const TOPIC_ICONS: Record<string, string> = {
  World: '🌍', Politics: '🏛️', Business: '💼', Technology: '💻', Gaming: '🎮',
  Sports: '🏅', Science: '🔬', Entertainment: '🎬', Movies: '🍿', Music: '🎵',
  Travel: '✈️', Food: '🍜', Fashion: '👗', Art: '🎨', Photography: '📷',
  Nature: '🌿', Education: '🎓',
};
const TOPIC_COLORS: Record<string, string> = {
  World: '#2563EB', Politics: '#7C3AED', Business: '#0891B2', Technology: '#4F46E5', Gaming: '#DB2777',
  Sports: '#EA580C', Science: '#0D9488', Entertainment: '#C026D3', Movies: '#E11D48', Music: '#9333EA',
  Travel: '#0284C7', Food: '#D97706', Fashion: '#BE185D', Art: '#7C2D12', Photography: '#475569',
  Nature: '#16A34A', Education: '#4338CA',
};
const interests = Object.keys(TOPIC_ICONS);

const LANGUAGES: [string, string][] = [
  ['English', 'en'], ['Hindi', 'hi'], ['Telugu', 'te'], ['Tamil', 'ta'], ['Bengali', 'bn'],
  ['Marathi', 'mr'], ['Urdu', 'ur'], ['Arabic', 'ar'], ['Spanish', 'es'], ['French', 'fr'],
  ['German', 'de'], ['Portuguese', 'pt'], ['Russian', 'ru'], ['Chinese', 'zh'],
  ['Japanese', 'ja'], ['Indonesian', 'id'], ['Turkish', 'tr'], ['Swahili', 'sw'], ['Persian', 'fa'],
];
const languageName = (code: string) => LANGUAGES.find(l => l[1] === code)?.[0] || code;

const COUNTRIES = ['All', 'World', 'India', 'United States', 'United Kingdom', 'UAE', 'Qatar', 'Germany', 'France', 'Pakistan', 'Japan', 'Bangladesh'];

// ============================================================
// Types
// ============================================================

type MediaType = 'image' | 'video';

type Post = {
  id: string;
  topic: string;
  user: string;
  caption: string;
  mediaUri?: string;
  mediaType?: MediaType;
  createdAt: string;
};

type NewsArticle = {
  id: string;
  title: string;
  description: string;
  author?: string;
  link: string;
  publishedAt: string;
  source: string;
  language?: string;
  country?: string;
  category?: string;
  imageUrl?: string;
  videoUrl?: string;
  videoType?: 'youtube' | 'file' | 'embed';
  provider?: string; // dailymotion, vimeo, bluesky, mastodon, nasa, giphy, unsplash
  authorAvatar?: string;
  thumbUrl?: string;
  credit?: string;
  creditLink?: string;
  color?: string;
  likes?: number;
  isShort?: boolean;
  kind?: 'news' | 'creator' | 'stock';
  channelId?: string;
  civixUser?: Profile; // a video posted on CIVIX
};

// A news channel or creator (from the CIVIX server)
type Creator = {
  id: string;
  name: string;
  kind: 'news' | 'creator';
  category?: string;
  language?: string;
  country?: string;
  channelId?: string;
  imageUrl?: string;
  description?: string;
  reels: number;
  stories: number;
};

type PersonRef = { type: 'creator'; creator: Creator } | { type: 'user'; user: Profile };

type Screen =
  | 'welcome' | 'age' | 'interests' | 'languages' | 'account'
  | 'feed' | 'explore' | 'article' | 'create'
  | 'inbox' | 'profile' | 'editProfile' | 'reels' | 'person' | 'post'
  | 'activity' | 'privacy' | 'blocked' | 'follows' | 'hub' | 'more' | 'saved' | 'safety' | 'status' | 'mydata';

type SavedState = {
  completed: boolean;
  age: string;
  username: string;
  email: string;
  displayName?: string;
  bio?: string;
  selectedInterests: string[];
  languages?: string[];
  userPosts: Post[];
  likedPosts: string[];
  savedArticles?: NewsArticle[];
  following?: string[];
};

const samplePosts: Post[] = [
  { id: 'sample-tech', topic: 'Technology', user: '@tech.world', caption: 'Discover the ideas and inventions shaping tomorrow.', createdAt: '2026-01-01T00:00:00Z' },
  { id: 'sample-game', topic: 'Gaming', user: '@game.zone', caption: 'A space for gaming news, creativity and community.', createdAt: '2026-01-01T00:00:00Z' },
  { id: 'sample-sport', topic: 'Sports', user: '@sports.daily', caption: 'Follow stories from the world of sports.', createdAt: '2026-01-01T00:00:00Z' },
  { id: 'sample-science', topic: 'Science', user: '@science.now', caption: 'Big questions. New discoveries. Curious minds.', createdAt: '2026-01-01T00:00:00Z' },
  { id: 'sample-music', topic: 'Music', user: '@music.space', caption: 'Music brings different worlds together.', createdAt: '2026-01-01T00:00:00Z' },
];

// ============================================================
// Styles
// ============================================================

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: T.bg, paddingTop: TOP_PAD },
  page: { flex: 1, backgroundColor: T.bg, paddingTop: TOP_PAD, experimental_backgroundImage: PAGE_GLOW } as any,
  scroll: { padding: 20, paddingBottom: 40 },
  logo: { color: T.text, fontSize: 30, fontWeight: '900', letterSpacing: 6, textAlign: 'center' },
  logoDot: { color: T.accent },
  heading: { color: T.text, fontSize: 28, fontWeight: '900', marginBottom: 8, letterSpacing: -0.3 },
  subtitle: { color: T.muted, fontSize: 14, lineHeight: 22, marginBottom: 22 },
  body: { color: T.soft, fontSize: 14, lineHeight: 22 },
  muted: { color: T.muted, fontSize: 12, lineHeight: 18 },
  button: { backgroundColor: T.accent, paddingVertical: 15, borderRadius: 14, alignItems: 'center', marginTop: 16 } as any,
  buttonText: { color: '#FFFFFF', fontWeight: '900', fontSize: 15, letterSpacing: 0.2 },
  secondaryButton: { backgroundColor: T.surface2, paddingVertical: 13, borderRadius: 12, alignItems: 'center', marginTop: 12 },
  secondaryText: { color: T.text, fontWeight: '800' },
  input: { backgroundColor: '#121214', borderWidth: 1, borderColor: '#222226', borderRadius: 14, padding: 15, color: T.text, fontSize: 15, marginBottom: 12 },
  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginVertical: 14 },
  chip: { backgroundColor: '#121214', borderWidth: 1, borderColor: '#222226', borderRadius: 999, paddingVertical: 8, paddingHorizontal: 14 },
  chipSelected: { backgroundColor: T.accent, borderColor: T.accent } as any,
  chipText: { color: T.soft, fontSize: 13, fontWeight: '700' },
  chipTextOn: { color: '#FFFFFF' },
  header: { height: 58, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#000000' },
  headerLogo: { color: T.text, fontSize: 24, fontWeight: '900', letterSpacing: 4 },
  iconButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'transparent', marginLeft: 6 },
  iconText: { color: T.text, fontSize: 19 },
  card: { backgroundColor: T.surface, borderRadius: 18, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: T.border },
  cardTitle: { color: T.text, fontWeight: '800', fontSize: 16, lineHeight: 23 },
  cardDescription: { color: T.muted, fontSize: 13, lineHeight: 20, marginTop: 6 },
  sectionTitle: { color: T.text, fontSize: 17, fontWeight: '900', marginBottom: 12 },
  label: { color: T.text, fontWeight: '800', marginTop: 18, marginBottom: 10 },
  empty: { alignItems: 'center', padding: 30, marginTop: 30 },
  emptyTitle: { color: T.text, fontSize: 19, fontWeight: '800', marginBottom: 8 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 25 },
  status: { color: T.muted, textAlign: 'center', marginVertical: 18 },
  // Classic pure-black Instagram-style bottom bar
  nav: {
    height: 58 + BOTTOM_PAD, paddingBottom: BOTTOM_PAD, backgroundColor: '#000000',
    flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth, borderColor: '#222226',
  },
  navItem: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 6 },
  navIcon: { color: T.muted, fontSize: 21 },
  navLabel: { color: T.muted, fontSize: 10, marginTop: 3, fontWeight: '700' },
  navActive: { color: T.text },
  navDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#FFFFFF', marginTop: 4 } as any,
  storyCard: { marginHorizontal: 12, marginBottom: 14, backgroundColor: T.surface, borderRadius: 16, overflow: 'hidden' },
  sourceAvatar: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  actionsRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingBottom: 12, paddingTop: 4 },
  action: { flexDirection: 'row', alignItems: 'center', marginRight: 20, paddingVertical: 6 },
  actionText: { color: T.soft, fontSize: 13, fontWeight: '700', marginLeft: 6 },
  avatar: { width: 90, height: 90, borderRadius: 45, backgroundColor: T.surface2, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: T.text, fontSize: 36, fontWeight: '900' },
  stat: { alignItems: 'center', flex: 1 },
  statNumber: { color: T.text, fontSize: 18, fontWeight: '900' },
  statLabel: { color: T.muted, fontSize: 12, marginTop: 2 },
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderColor: T.border, marginTop: 22 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 12 },
  tabText: { color: T.muted, fontWeight: '800' },
  tabActive: { borderBottomWidth: 2, borderColor: T.text },
  settingsRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 15, borderBottomWidth: 1, borderColor: T.border },
  settingsText: { color: T.text, fontSize: 15, fontWeight: '700', flex: 1 },
  smallBtn: { backgroundColor: T.surface2, borderRadius: 10, paddingVertical: 9, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute', top: -3, right: -4, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: T.like,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderWidth: 2, borderColor: T.bg,
  },
  toast: {
    position: 'absolute', alignSelf: 'center', bottom: 96, backgroundColor: '#161618',
    paddingHorizontal: 18, paddingVertical: 12, borderRadius: 24, borderWidth: 1, borderColor: T.border,
  },
});

// ============================================================
// Helpers
// ============================================================

function timeAgo(iso?: string) {
  if (!iso) return '';
  const t = new Date(iso).getTime();
  if (isNaN(t)) return '';
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d`;
  return new Date(t).toLocaleDateString([], { day: 'numeric', month: 'short' });
}

const initial = (s?: string) => ((s || '').replace(/^[@#]/, '').trim()[0] || 'C').toUpperCase();
const sourceKey = (s?: string) => String(s || '').trim().toLowerCase();
// News reels are kept to about 1 in 5, so Reels feel like Instagram, not a news channel
const isNewsReel = (a: NewsArticle) =>
  a.kind === 'news' || (!a.kind && a.videoType === 'youtube' && (a.category === 'World' || a.category === 'Politics'));

const buildQuery = (params: Record<string, string>) =>
  Object.keys(params)
    .filter(key => params[key] !== '')
    .map(key => `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`)
    .join('&');

async function fetchArticles(params: Record<string, string>): Promise<NewsArticle[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000); // a sleeping server can need up to a minute
  try {
    const response = await fetch(`${API_URL}?${buildQuery(params)}`, { signal: controller.signal });
    if (!response.ok) throw new Error(`News server returned ${response.status}`);
    const data = await response.json();
    const list = Array.isArray(data) ? data : data.articles;
    if (!Array.isArray(list)) throw new Error('Unexpected response');

    const seen = new Set<string>();
    const result: NewsArticle[] = [];
    for (const item of list) {
      const id = String(item.id || item.link || '');
      if (!id || seen.has(id)) continue;
      seen.add(id);
      result.push({ ...item, id });
    }
    return result;
  } finally {
    clearTimeout(timer);
  }
}

// cacheKey: keep the last list on the phone, so the app shows something instantly
// (the free server can take up to a minute to wake up)
function useNews(cacheKey?: string) {
  const [items, setItems] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const requestId = useRef(0);

  useEffect(() => {
    if (!cacheKey) return;
    AsyncStorage.getItem(cacheKey)
      .then(raw => {
        if (!raw) return;
        const list = JSON.parse(raw);
        if (Array.isArray(list) && list.length) setItems(old => (old.length ? old : list));
      })
      .catch(() => { });
  }, [cacheKey]);

  const load = useCallback(async (params: Record<string, string> = {}) => {
    const id = ++requestId.current;
    setLoading(true);
    setError('');
    try {
      const list = await fetchArticles(params);
      if (id === requestId.current) {
        setItems(list);
        if (cacheKey && list.length) AsyncStorage.setItem(cacheKey, JSON.stringify(list.slice(0, 150))).catch(() => { });
      }
    } catch (e) {
      if (id === requestId.current) {
        setError('Could not reach the CIVIX server. Check your internet connection. The server may be waking up, so try again in a minute.');
      }
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  return { items, loading, error, load };
}

// ============================================================
// Small components
// ============================================================

function Logo({ size = 30 }: { size?: number }) {
  return (
    <Text style={[styles.logo, { fontSize: size }]}>
      CIVIX<Text style={styles.logoDot}>.</Text>
    </Text>
  );
}

function StepDots({ step }: { step: number }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 18, marginBottom: 28 }}>
      {[1, 2, 3, 4].map(i => (
        <View
          key={i}
          style={{
            width: i === step ? 26 : 8, height: 8, borderRadius: 4, marginHorizontal: 4,
            backgroundColor: i <= step ? T.accent : T.border,
          }}
        />
      ))}
    </View>
  );
}

function SourceAvatar({ name, category }: { name: string; category?: string }) {
  return (
    <View style={[styles.sourceAvatar, { backgroundColor: TOPIC_COLORS[category || ''] || '#3B3B55' }]}>
      <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 14 }}>{initial(name)}</Text>
    </View>
  );
}

// Plays a video file picked from the phone's gallery
function VideoPlayer({ uri, height = 300 }: { uri: string; height?: number }) {
  const player = useVideoPlayer(uri, p => {
    p.loop = false;
  });
  return (
    <VideoView
      player={player}
      style={{ width: '100%', height }}
      nativeControls
      contentFit="contain"
    />
  );
}

// HOME: one story card
const StoryCard = React.memo(function StoryCard({
  article,
  liked,
  saved,
  onOpen,
  onLike,
  onSave,
  onShare,
}: {
  article: NewsArticle;
  liked: boolean;
  saved: boolean;
  onOpen: (article: NewsArticle) => void;
  onLike: (id: string) => void;
  onSave: (article: NewsArticle) => void;
  onShare: (article: NewsArticle) => void;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  return (
    <View style={styles.storyCard}>
      <View style={{ flexDirection: 'row', alignItems: 'center', padding: 14, paddingBottom: 10 }}>
        <SourceAvatar name={article.source} category={article.category} />
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Text style={{ color: T.text, fontWeight: '800', fontSize: 14 }} numberOfLines={1}>{article.source}</Text>
          <Text style={{ color: T.muted, fontSize: 12, marginTop: 1 }} numberOfLines={1}>
            {timeAgo(article.publishedAt)}
            {article.category ? `  ·  ${TOPIC_ICONS[article.category] || ''} ${article.category}` : ''}
            {article.language && article.language !== 'en' ? `  ·  ${languageName(article.language)}` : ''}
          </Text>
        </View>
      </View>

      <Pressable onPress={() => onOpen(article)}>
        {!!article.imageUrl && !imageFailed && (
          <Image
            source={{ uri: article.imageUrl }}
            style={{ width: '100%', height: 210, backgroundColor: T.surface2 }}
            resizeMode="cover"
            onError={() => setImageFailed(true)}
          />
        )}
        <View style={{ paddingHorizontal: 14, paddingTop: 12 }}>
          <Text style={{ color: T.text, fontWeight: '800', fontSize: 17, lineHeight: 24 }}>{article.title}</Text>
          {!!article.description && (
            <Text style={styles.cardDescription} numberOfLines={2}>{article.description}</Text>
          )}
        </View>
      </Pressable>

      <View style={styles.actionsRow}>
        <Pressable style={styles.action} onPress={() => onLike(article.id)} hitSlop={6}>
          <Text style={{ fontSize: 18, color: liked ? T.like : T.soft }}>{liked ? '♥' : '♡'}</Text>
          <Text style={[styles.actionText, liked && { color: T.like }]}>{liked ? 'Liked' : 'Like'}</Text>
        </Pressable>
        <Pressable style={styles.action} onPress={() => onShare(article)} hitSlop={6}>
          <Text style={{ fontSize: 16, color: T.soft }}>↗</Text>
          <Text style={styles.actionText}>Share</Text>
        </Pressable>
        <View style={{ flex: 1 }} />
        <Pressable style={[styles.action, { marginRight: 0 }]} onPress={() => onSave(article)} hitSlop={6}>
          <Text style={{ fontSize: 17, color: saved ? T.gold : T.soft }}>{saved ? '★' : '☆'}</Text>
          <Text style={[styles.actionText, saved && { color: T.gold }]}>{saved ? 'Saved' : 'Save'}</Text>
        </Pressable>
      </View>
    </View>
  );
});

// HOME: big card in the "Trending" row
function TrendingCard({ article, onOpen }: { article: NewsArticle; onOpen: (a: NewsArticle) => void }) {
  return (
    <Pressable onPress={() => onOpen(article)} style={{ width: SCREEN_W * 0.72, height: 190, marginRight: 12, borderRadius: 20, overflow: 'hidden', backgroundColor: T.surface2 }}>
      {!!article.imageUrl && <Image source={{ uri: article.imageUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.35)' }]} />
      <View style={{ position: 'absolute', top: 12, left: 12, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 12, paddingHorizontal: 9, paddingVertical: 4 }}>
        <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '800' }}>🔥 {article.source}</Text>
      </View>
      <View style={{ position: 'absolute', left: 14, right: 14, bottom: 14 }}>
        <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 16, lineHeight: 22, textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 6 }} numberOfLines={3}>
          {article.title}
        </Text>
        <Text style={{ color: '#DDD', fontSize: 11, marginTop: 6, fontWeight: '700' }}>{timeAgo(article.publishedAt)} ago</Text>
      </View>
    </Pressable>
  );
}

// EXPLORE / PROFILE: compact list row
const CompactRow = React.memo(function CompactRow({
  article,
  onOpen,
}: {
  article: NewsArticle;
  onOpen: (article: NewsArticle) => void;
}) {
  return (
    <Pressable
      onPress={() => onOpen(article)}
      style={{ flexDirection: 'row', paddingHorizontal: 18, paddingVertical: 12, alignItems: 'center' }}
    >
      {article.imageUrl ? (
        <Image source={{ uri: article.imageUrl }} style={{ width: 92, height: 72, borderRadius: 12, marginRight: 12, backgroundColor: T.surface2 }} resizeMode="cover" />
      ) : (
        <View style={{ width: 92, height: 72, borderRadius: 12, marginRight: 12, backgroundColor: TOPIC_COLORS[article.category || ''] || T.surface2, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 26 }}>{TOPIC_ICONS[article.category || ''] || '📰'}</Text>
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text style={{ color: T.accentLight, fontSize: 11, fontWeight: '800', marginBottom: 4 }} numberOfLines={1}>
          {article.source.toUpperCase()}  ·  {timeAgo(article.publishedAt)}
        </Text>
        <Text style={{ color: T.text, fontWeight: '700', fontSize: 14, lineHeight: 20 }} numberOfLines={3}>
          {article.title}
        </Text>
      </View>
    </Pressable>
  );
});

// ============================================================
// People: creators, news channels and CIVIX users
// ============================================================

function CreatorAvatar({ creator, size = 46 }: { creator: { name: string; imageUrl?: string; category?: string }; size?: number }) {
  const [failed, setFailed] = useState(false);
  if (creator.imageUrl && !failed) {
    return (
      <Image
        source={{ uri: creator.imageUrl }}
        onError={() => setFailed(true)}
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#FFF' }}
      />
    );
  }
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: TOPIC_COLORS[creator.category || ''] || '#3B3B55', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#FFF', fontWeight: '900', fontSize: size * 0.4 }}>{initial(creator.name)}</Text>
    </View>
  );
}

const creatorLine = (c: Creator) =>
  [
    c.kind === 'news' ? 'News channel' : 'Creator',
    c.reels ? `${c.reels} reels` : '',
    c.stories ? `${c.stories} stories` : '',
    c.channelId ? 'YouTube' : '',
  ].filter(Boolean).join('  ·  ');

function PersonRow({ avatar, title, subtitle, badge, onPress }: { avatar: React.ReactNode; title: string; subtitle: string; badge?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 9 }}>
      {avatar}
      <View style={{ flex: 1, marginLeft: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ color: T.text, fontWeight: '800', fontSize: 15, flexShrink: 1 }} numberOfLines={1}>{title}</Text>
          {!!badge && (
            <View style={{ marginLeft: 6, backgroundColor: T.accentSoft, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 }}>
              <Text style={{ color: T.accentLight, fontSize: 10, fontWeight: '900' }}>{badge}</Text>
            </View>
          )}
        </View>
        <Text style={{ color: T.muted, fontSize: 12, marginTop: 2 }} numberOfLines={1}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={T.muted} />
    </Pressable>
  );
}

// Opening animation: classic pure-black CIVIX logo + "powered by HAMEED"
function SplashIntro({ onDone }: { onDone: () => void }) {
  const logo = useRef(new Animated.Value(0)).current;
  const ring = useRef(new Animated.Value(0)).current;
  const foot = useRef(new Animated.Value(0)).current;
  const out = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      onDone();
    };
    Animated.sequence([
      Animated.parallel([
        Animated.spring(logo, { toValue: 1, friction: 5, tension: 50, useNativeDriver: true }),
        Animated.timing(ring, { toValue: 1, duration: 1200, useNativeDriver: true }),
      ]),
      Animated.timing(foot, { toValue: 1, duration: 450, useNativeDriver: true }),
      Animated.delay(650),
      Animated.timing(out, { toValue: 0, duration: 380, useNativeDriver: true }),
    ]).start(finish);
    const cap = setTimeout(finish, 2900);
    return () => clearTimeout(cap);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center', zIndex: 2000, elevation: 2000, opacity: out }]}>
      {/* Tap anywhere to skip the intro */}
      <Pressable style={StyleSheet.absoluteFill} onPress={onDone} />
      <Animated.View
        style={{
          position: 'absolute', width: 180, height: 180, borderRadius: 90, borderWidth: 2, borderColor: T.accent,
          opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }),
          transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.4, 2.4] }) }],
        }}
      />
      <Animated.View style={{ opacity: logo, transform: [{ scale: logo.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }}>
        <View style={{ width: 96, height: 96, borderRadius: 28, backgroundColor: T.accent, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: 18 }}>
          <Text style={{ color: '#FFF', fontSize: 54, fontWeight: '900' }}>C</Text>
        </View>
        <Logo size={40} />
      </Animated.View>
      <Animated.View style={{ position: 'absolute', bottom: 60, alignItems: 'center', opacity: foot }}>
        <Text style={{ color: T.muted, fontSize: 12, letterSpacing: 1 }}>powered by</Text>
        <Text style={{ color: T.text, fontSize: 18, fontWeight: '900', letterSpacing: 5, marginTop: 4 }}>HAMEED</Text>
      </Animated.View>
    </Animated.View>
  );
}

// Profile page of a creator / news channel, or of a CIVIX user
function PersonScreen({
  person,
  uid,
  followingCreator,
  onToggleFollowCreator,
  onBack,
  onOpenArticle,
  onOpenReels,
  onOpenPost,
  onMessage,
  onCall,
  needAccount,
  onBlocked,
  onOpenFollows,
  onOpenHighlight,
}: {
  person: PersonRef;
  uid: string | null | undefined;
  followingCreator: boolean;
  onToggleFollowCreator: (name: string) => void;
  onBack: () => void;
  onOpenArticle: (a: NewsArticle) => void;
  onOpenReels: (items: NewsArticle[], index: number, title: string) => void;
  onOpenPost: (p: PostRow) => void;
  onMessage: (username: string) => void;
  onCall: (username: string) => void;
  needAccount: () => void;
  onBlocked: (p: Profile) => void;
  onOpenFollows: (user: Profile, mode: 'followers' | 'following', locked: boolean) => void;
  onOpenHighlight: (g: StoryGroup) => void;
}) {
  const [data, setData] = useState<{ person: Creator; reels: NewsArticle[]; stories: NewsArticle[] } | null>(null);
  const [highlights, setHighlights] = useState<any[]>([]);
  const [answers, setAnswers] = useState<any[]>([]);
  useEffect(() => {
    if (person.type !== 'user') return;
    loadHighlights(person.user.id).then(setHighlights).catch(() => { });
    supabase.rpc('answered_questions', { target: person.user.id }).then(({ data: a }) => setAnswers((a as any[]) || []), () => { });
  }, [person]);
  const [askOpen, setAskOpen] = useState(false);
  const [askText, setAskText] = useState('');
  const [askBusy, setAskBusy] = useState(false);
  const askAnon = () => {
    if (!uid) return needAccount();
    setAskText('');
    setAskOpen(true);
  };
  const sendAsk = async () => {
    const name = person.type === 'user' ? person.user.username || '' : '';
    if (askText.trim().length < 2) return;
    setAskBusy(true);
    const { error } = await supabase.rpc('ask_question', { target: name, q: askText.trim() });
    setAskBusy(false);
    if (error) return Alert.alert('Not sent', error.message);
    setAskOpen(false);
    Alert.alert('Sent anonymously ✓', `@${name} will see your question, but not your name.`);
  };
  const askSheet = (
    <Modal visible={askOpen} transparent animationType="slide" onRequestClose={() => setAskOpen(false)} statusBarTranslucent>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' }} onPress={() => setAskOpen(false)} />
      <View style={{ backgroundColor: '#17171D', borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20, paddingBottom: 34 }}>
        <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#3A3A3C', marginBottom: 14 }} />
        <Text style={{ color: T.text, fontSize: 19, fontWeight: '900', textAlign: 'center' }}>❓ Ask anonymously</Text>
        <Text style={{ color: T.muted, textAlign: 'center', marginTop: 4, marginBottom: 14 }}>
          @{person.type === 'user' ? person.user.username : ''} won't see your name.
        </Text>
        <TextInput
          value={askText}
          onChangeText={setAskText}
          placeholder="Type your question…"
          placeholderTextColor="#6E6E73"
          maxLength={300}
          multiline
          autoFocus
          style={{ color: T.text, backgroundColor: T.surface2, borderRadius: 16, padding: 14, minHeight: 90, textAlignVertical: 'top', fontSize: 15 }}
        />
        <Pressable onPress={sendAsk} style={[{ marginTop: 12, borderRadius: 16, paddingVertical: 14, alignItems: 'center', opacity: askText.trim().length < 2 ? 0.5 : 1 }, GR]}>
          {askBusy ? <ActivityIndicator color="#FFF" /> : <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 15 }}>Send question</Text>}
        </Pressable>
        <Text style={{ color: T.muted, fontSize: 11, textAlign: 'center', marginTop: 10 }}>Be kind. Abuse can still be reported and blocked.</Text>
      </View>
    </Modal>
  );
  const [fstatus, setFstatus] = useState<'accepted' | 'pending' | 'none'>('none');
  const [fullUser, setFullUser] = useState<Profile | null>(null);
  const [userPosts, setUserPostsOnline] = useState<PostRow[]>([]);
  const [counts, setCounts] = useState({ followers: 0, following: 0, posts: 0 });
  const [follows, setFollows] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'reels' | 'stories'>('reels');

  useEffect(() => {
    let alive = true;
    setLoading(true);
    if (person.type === 'creator') {
      const c = person.creator;
      fetch(`${SERVER}/api/creator?${buildQuery({ name: c.name, channelId: c.channelId || '' })}`)
        .then(r => r.json())
        .then(j => {
          if (!alive || !j || !j.person) return;
          setData(j);
          if (!(j.reels || []).length && (j.stories || []).length) setTab('stories');
        })
        .catch(() => { })
        .finally(() => alive && setLoading(false));
    } else {
      const u = person.user;
      Promise.all([
        loadUserPosts(u.id),
        followCounts(u.id),
        uid ? followStatus(uid, u.id) : Promise.resolve('none' as const),
        supabase.from('profiles').select(PROFILE_FIELDS).eq('id', u.id).maybeSingle(),
      ])
        .then(([list, n, f, prof]) => {
          if (!alive) return;
          setUserPostsOnline(list);
          setCounts(n);
          setFstatus(f);
          setFollows(f === 'accepted');
          if (prof.data) setFullUser(prof.data as Profile);
        })
        .finally(() => alive && setLoading(false));
    }
    return () => {
      alive = false;
    };
  }, [person, uid]);

  const top = (title: string) => (
    <View style={[styles.header, { borderBottomWidth: 1, borderColor: T.border }]}>
      <Pressable onPress={onBack} hitSlop={10}>
        <Ionicons name="chevron-back" size={26} color={T.text} />
      </Pressable>
      <Text style={{ color: T.text, fontWeight: '900', fontSize: 17, flex: 1, marginLeft: 10 }} numberOfLines={1}>{title}</Text>
    </View>
  );

  const stat = (n: number, label: string, onPress?: () => void) => (
    <Pressable style={styles.stat} onPress={onPress} disabled={!onPress}>
      <Text style={styles.statNumber}>{n}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </Pressable>
  );

  // ----- CIVIX user -----
  if (person.type === 'user') {
    const u = fullUser || person.user;
    const isMe = u.id === uid;
    const locked = !!u.is_private && !isMe && fstatus !== 'accepted';
    const toggle = async () => {
      if (!uid) return needAccount();
      const on = fstatus === 'none';
      const { error } = await setFollow(u.id, on, uid);
      if (error) {
        Alert.alert('Could not follow', error.message);
        return;
      }
      if (on) {
        // Every follow is a request now: they must accept it
        setFstatus('pending');
        setFollows(false);
      } else {
        if (fstatus === 'accepted') setCounts(c => ({ ...c, followers: Math.max(0, c.followers - 1) }));
        setFstatus('none');
        setFollows(false);
      }
    };
    const menu = () => {
      Alert.alert(`@${u.username || 'user'}`, undefined, [
        { text: 'Report account', onPress: () => askReport('user', u.id) },
        { text: 'Block', style: 'destructive', onPress: () => confirmBlock(u, () => onBlocked(u)) },
        { text: 'Cancel', style: 'cancel' },
      ]);
    };
    return (
      <View style={{ flex: 1 }}>
        <View style={[styles.header, { borderBottomWidth: 1, borderColor: T.border }]}>
          <Pressable onPress={onBack} hitSlop={10}>
            <Ionicons name="chevron-back" size={26} color={T.text} />
          </Pressable>
          <Text style={{ color: T.text, fontWeight: '900', fontSize: 17, flex: 1, marginLeft: 10 }} numberOfLines={1}>
            {u.is_private ? '🔒 ' : ''}@{u.username || 'civix.user'}{u.verified ? <Text style={{ color: '#3B82F6' }}> ✔</Text> : null}
          </Text>
          {!isMe && uid && (
            <Pressable onPress={menu} hitSlop={10}>
              <Ionicons name="ellipsis-horizontal" size={22} color={T.text} />
            </Pressable>
          )}
        </View>
        <ScrollView contentContainerStyle={{ paddingBottom: 30 }}>
          <View style={{ padding: 18 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <UserAvatar profile={u} size={86} />
              <View style={{ flex: 1, flexDirection: 'row', marginLeft: 10 }}>
                {stat(counts.posts, 'Posts')}
                {stat(counts.followers, 'Followers', () => onOpenFollows(u, 'followers', locked))}
                {stat(counts.following, 'Following', () => onOpenFollows(u, 'following', locked))}
              </View>
            </View>
            <Text style={{ color: T.text, fontWeight: '900', fontSize: 16, marginTop: 12 }}>{u.display_name || u.username}</Text>
            {!!u.status_text && (!u.status_until || new Date(u.status_until).getTime() > Date.now()) && (
              <Text style={{ color: T.accentLight, marginTop: 4, fontWeight: '700' }}>{u.status_text}</Text>
            )}
            {!!u.bio && <Text style={[styles.body, { marginTop: 4 }]}>{u.bio}</Text>}
            <Text style={[styles.muted, { marginTop: 2 }]}>On CIVIX</Text>
            {!isMe && (
              <View style={{ flexDirection: 'row', marginTop: 14 }}>
                <Pressable style={[styles.smallBtn, { flex: 1 }, fstatus === 'none' ? GR : { backgroundColor: T.surface2 }]} onPress={toggle}>
                  <Text style={{ color: '#FFF', fontWeight: '800' }}>
                    {fstatus === 'accepted' ? 'Following' : fstatus === 'pending' ? 'Requested' : u.is_private ? 'Request to follow' : 'Follow'}
                  </Text>
                </Pressable>
                <Pressable style={[styles.smallBtn, { flex: 1, marginHorizontal: 8 }]} onPress={() => (uid ? onMessage(u.username || '') : needAccount())}>
                  <Text style={{ color: T.text, fontWeight: '800' }}>Message</Text>
                </Pressable>
                <Pressable style={[styles.smallBtn, { width: 50 }]} onPress={() => (uid ? onCall(u.username || '') : needAccount())}>
                  <Ionicons name="call-outline" size={19} color={T.text} />
                </Pressable>
              </View>
            )}
          </View>
          {askSheet}
          {!locked && <HighlightsRow items={highlights} user={u} onOpen={onOpenHighlight} />}
          {!locked && (answers.length > 0 || !isMe) && (
            <View style={{ paddingHorizontal: 18, marginBottom: 8 }}>
              {answers.slice(0, 3).map(a => (
                <View key={a.id} style={{ backgroundColor: T.surface, borderRadius: 12, padding: 10, marginBottom: 6 }}>
                  <Text style={{ color: T.soft, fontWeight: '700' }}>❓ {a.body}</Text>
                  <Text style={{ color: T.text, marginTop: 4 }}>{a.answer}</Text>
                </View>
              ))}
              {!isMe && (
                <Text onPress={askAnon} style={{ color: T.accentLight, fontWeight: '800' }}>❓ Ask @{u.username} something anonymously</Text>
              )}
            </View>
          )}
          <View style={[styles.tabs, { marginTop: 0 }]}>
            <View style={[styles.tab, styles.tabActive]}>
              <Ionicons name="grid-outline" size={20} color={T.text} />
            </View>
          </View>
          {loading ? (
            <ActivityIndicator color={T.accent} style={{ margin: 30 }} />
          ) : locked ? (
            <View style={styles.empty}>
              <Ionicons name="lock-closed-outline" size={44} color={T.muted} />
              <Text style={[styles.emptyTitle, { marginTop: 8 }]}>This account is private</Text>
              <Text style={[styles.muted, { textAlign: 'center' }]}>Follow this account to see their photos and videos.</Text>
            </View>
          ) : (
            <PostGrid
              posts={userPosts}
              onOpen={onOpenPost}
              empty={
                <View style={styles.empty}>
                  <Ionicons name="camera-outline" size={44} color={T.muted} />
                  <Text style={[styles.emptyTitle, { marginTop: 8 }]}>No posts yet</Text>
                </View>
              }
            />
          )}
        </ScrollView>
      </View>
    );
  }

  // ----- Creator or news channel -----
  const c = data?.person || person.creator;
  const reelsList = data?.reels || [];
  const storyList = data?.stories || [];
  const tile = (SCREEN_W - 4) / 3;
  return (
    <View style={{ flex: 1 }}>
      {top(c.name)}
      <ScrollView contentContainerStyle={{ paddingBottom: 30 }}>
        <View style={{ padding: 18 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <CreatorAvatar creator={c} size={86} />
            <View style={{ flex: 1, flexDirection: 'row', marginLeft: 10 }}>
              {stat(reelsList.length || c.reels || 0, 'Reels')}
              {stat(storyList.length || c.stories || 0, 'Stories')}
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 12 }}>
            <Text style={{ color: T.text, fontWeight: '900', fontSize: 17, flexShrink: 1 }}>{c.name}</Text>
            <Ionicons name="checkmark-circle" size={16} color={T.accent} style={{ marginLeft: 5 }} />
          </View>
          <Text style={[styles.muted, { marginTop: 2 }]}>
            {c.kind === 'news' ? 'News channel' : 'Creator'}
            {c.category ? `  ·  ${TOPIC_ICONS[c.category] || ''} ${c.category}` : ''}
            {c.language && c.language !== 'any' ? `  ·  ${languageName(c.language)}` : ''}
          </Text>
          {!!c.description && <Text style={[styles.body, { marginTop: 6 }]}>{c.description}</Text>}
          <View style={{ flexDirection: 'row', marginTop: 14 }}>
            <Pressable
              style={[styles.smallBtn, { flex: 1 }, followingCreator ? { backgroundColor: T.surface2 } : GR]}
              onPress={() => onToggleFollowCreator(c.name)}
            >
              <Text style={{ color: '#FFF', fontWeight: '800' }}>{followingCreator ? 'Following' : 'Follow'}</Text>
            </Pressable>
            {reelsList.length > 0 && (
              <Pressable style={[styles.smallBtn, { flex: 1, marginLeft: 8 }]} onPress={() => onOpenReels(reelsList, 0, c.name)}>
                <Text style={{ color: T.text, fontWeight: '800' }}>▶  Watch reels</Text>
              </Pressable>
            )}
          </View>
          {followingCreator && <Text style={[styles.muted, { marginTop: 8 }]}>You will see more from {c.name} in Reels.</Text>}
        </View>

        <View style={[styles.tabs, { marginTop: 0 }]}>
          {(['reels', 'stories'] as const).map(t => (
            <Pressable key={t} style={[styles.tab, tab === t && styles.tabActive]} onPress={() => setTab(t)}>
              <Ionicons name={t === 'reels' ? 'film-outline' : 'newspaper-outline'} size={20} color={tab === t ? T.text : T.muted} />
            </Pressable>
          ))}
        </View>

        {loading ? (
          <ActivityIndicator color={T.accent} style={{ margin: 30 }} />
        ) : tab === 'reels' ? (
          reelsList.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingTop: 2 }}>
              {reelsList.map((r, i) => (
                <Pressable
                  key={r.id}
                  onPress={() => onOpenReels(reelsList, i, c.name)}
                  style={{ width: tile, height: tile * 1.6, marginRight: i % 3 === 2 ? 0 : 2, marginBottom: 2, backgroundColor: T.surface2 }}
                >
                  {!!r.imageUrl && <Image source={{ uri: r.imageUrl }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />}
                  <View style={{ position: 'absolute', left: 6, bottom: 6, flexDirection: 'row', alignItems: 'center' }}>
                    <Ionicons name="play" size={13} color="#FFF" />
                    <Text style={{ color: '#FFF', fontSize: 11, marginLeft: 3, fontWeight: '700' }}>{timeAgo(r.publishedAt)}</Text>
                  </View>
                </Pressable>
              ))}
            </View>
          ) : (
            <View style={styles.empty}>
              <Ionicons name="film-outline" size={44} color={T.muted} />
              <Text style={[styles.emptyTitle, { marginTop: 8 }]}>No reels yet</Text>
            </View>
          )
        ) : storyList.length ? (
          <View style={{ paddingTop: 6 }}>
            {storyList.map(a => <CompactRow key={a.id} article={a} onOpen={onOpenArticle} />)}
          </View>
        ) : (
          <View style={styles.empty}>
            <Ionicons name="newspaper-outline" size={44} color={T.muted} />
            <Text style={[styles.emptyTitle, { marginTop: 8 }]}>No stories</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

// ============================================================
// Reels
// ============================================================

// ✨ DISCOVER: a fresh photo from the web (Pexels / Unsplash / Pixabay / NASA) so Home always has something new
type PhotoItem = { id: string; imageUrl: string; w?: number; h?: number; title?: string; credit?: string; source?: string; link?: string; topic?: string };
function PhotoCard({ d, onLike, onHide }: { d: PhotoItem; onLike: (d: PhotoItem) => void; onHide: (d: PhotoItem) => void }) {
  const [liked, setLiked] = useState(false);
  const heart = useRef(new Animated.Value(0)).current;
  const lastTap = useRef(0);
  const ratio = Math.max(0.8, Math.min(1.2, d.w && d.h ? d.w / d.h : 1));
  const width = SCREEN_W;
  const tapPhoto = () => {
    const now = Date.now();
    if (now - lastTap.current < 280) {
      lastTap.current = 0;
      if (!liked) {
        setLiked(true);
        onLike(d);
      }
      heart.setValue(0);
      Animated.timing(heart, { toValue: 1, duration: 950, useNativeDriver: true }).start();
    } else {
      lastTap.current = now;
    }
  };
  return (
    <View style={{ marginBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.08)', paddingBottom: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10 }}>
        <View style={[{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' }, GR]}>
          <Text style={{ fontSize: 16 }}>✨</Text>
        </View>
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Text style={{ color: T.text, fontWeight: '800', fontSize: 14 }}>Suggested{d.topic ? ` · ${d.topic}` : ''}</Text>
          <Text style={{ color: T.muted, fontSize: 11 }}>{d.credit ? `Photo by ${d.credit} · ` : ''}{d.source}</Text>
        </View>
        <Pressable onPress={() => onHide(d)} hitSlop={10}>
          <Ionicons name="close" size={20} color={T.muted} />
        </Pressable>
      </View>
      <Pressable onPress={tapPhoto}>
        <Image source={{ uri: d.imageUrl }} style={{ width, height: width / ratio, backgroundColor: '#15121E' }} resizeMode="cover" />
        <LikeBurst v={heart} />
      </Pressable>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingTop: 10 }}>
        <Pressable onPress={() => { if (!liked) onLike(d); setLiked(v => !v); }} hitSlop={10} style={{ marginRight: 18 }}>
          <GlowIcon name={liked ? 'heart' : 'heart-outline'} size={26} color={liked ? '#FF2D78' : T.text} strong={liked} />
        </Pressable>
        <Pressable onPress={() => Share.share({ message: `${d.title || 'A photo'} – ${d.link || d.imageUrl}` }).catch(() => { })} hitSlop={10} style={{ marginRight: 18 }}>
          <GlowIcon name="paper-plane-outline" size={24} color={T.text} phase={500} />
        </Pressable>
        <Text style={{ color: T.soft, flex: 1, fontSize: 13 }} numberOfLines={2}>{d.title}</Text>
        {!!d.link && (
          <Pressable onPress={() => Linking.openURL(d.link!).catch(() => { })} hitSlop={10}>
            <Ionicons name="open-outline" size={19} color={T.accentLight} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

// REELS: plays one video file. Loops, no controls, fills the screen.
function ReelVideo({
  uri,
  playing,
  muted,
  onReady,
  onFail,
  onProgress,
  rate = 1,
  seek,
}: {
  uri: string;
  playing: boolean;
  muted: boolean;
  onReady: () => void;
  onFail: () => void;
  onProgress: (fraction: number) => void;
  rate?: number;
  seek?: { v: number; n: number } | null;
}) {
  // useCaching: a video you already watched plays instantly next time
  const player = useVideoPlayer({ uri, useCaching: uri.startsWith('http') } as any, p => {
    p.loop = true;
    p.muted = muted;
    p.volume = 1;
    // Start playing as soon as ~1 second is downloaded (like Instagram)
    try {
      (p as any).bufferOptions = { minBufferForPlayback: 1, preferredForwardBufferDuration: 8, waitsToMinimizeStalling: false };
    } catch { }
    try { (p as any).timeUpdateEventInterval = 0.5; } catch { }
  });

  // The reel you watch gets the internet first: videos waiting below only load a few seconds
  useEffect(() => {
    try {
      (player as any).bufferOptions = playing
        ? { minBufferForPlayback: 1, preferredForwardBufferDuration: 12, waitsToMinimizeStalling: false }
        : { minBufferForPlayback: 1, preferredForwardBufferDuration: 3, waitsToMinimizeStalling: false };
    } catch { }
  }, [player, playing]);

  // A reel that never starts (huge file, wrong format, dead link) is skipped after 7 seconds instead of staying blurred for ever
  const startedRef = useRef(false);
  useEffect(() => {
    startedRef.current = false;
  }, [uri]);
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => { if (!startedRef.current) onFail(); }, 7000);
    return () => clearTimeout(t);
  }, [playing, uri, onFail]);

  useEffect(() => {
    // Works with both older and newer expo-video versions
    const statusSub = player.addListener('statusChange', (payload: any) => {
      const status = typeof payload === 'string' ? payload : payload?.status;
      if (status === 'readyToPlay') { startedRef.current = true; onReady(); }
      if (status === 'error') onFail();
    });
    const playingSub = player.addListener('playingChange', (payload: any) => {
      const isPlaying = typeof payload === 'boolean' ? payload : payload?.isPlaying;
      if (isPlaying) { startedRef.current = true; onReady(); }
    });
    let timeSub: { remove: () => void } | null = null;
    try {
      timeSub = (player as any).addListener('timeUpdate', (payload: any) => {
        const now = typeof payload === 'number' ? payload : payload?.currentTime;
        const total = player.duration;
        if (total > 0 && now >= 0) onProgress(Math.min(now / total, 1));
      });
    } catch { }
    return () => {
      statusSub.remove();
      playingSub.remove();
      timeSub?.remove();
    };
  }, [player, onReady, onFail, onProgress]);

  useEffect(() => {
    player.muted = muted;
  }, [player, muted]);

  useEffect(() => {
    if (playing) player.play();
    else player.pause();
  }, [player, playing]);

  useEffect(() => {
    try { (player as any).playbackRate = rate; } catch { }
  }, [player, rate]);

  useEffect(() => {
    if (!seek) return;
    try {
      const d = player.duration;
      if (d > 0) player.currentTime = Math.max(0, Math.min(d - 0.2, seek.v * d));
    } catch { }
  }, [player, seek]);

  return (
    <VideoView
      player={player}
      style={StyleSheet.absoluteFill}
      contentFit="cover"
      nativeControls={false}
    />
  );
}

// REELS: plays a YouTube Short inside the app with YouTube's official player.
// The page says it comes from CIVIX (YouTube now requires this, otherwise error 153).
const YT_ORIGIN = 'https://civix.app';

const youtubeHtml = (videoId: string, startMuted: boolean) => `<!DOCTYPE html>
<html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<meta name="referrer" content="strict-origin-when-cross-origin">
<style>html,body{margin:0;padding:0;height:100%;background:#000;overflow:hidden}
/* The YouTube player is made a bit taller than the screen and moved up, so YouTube's own title bar (top),
   share button and "Shorts" logo (bottom) are hidden outside the screen – the reel looks like part of CIVIX. */
#p{position:absolute;top:-78px;left:0;width:100%;height:calc(100% + 156px)}
/* A see-through cover: taps go to CIVIX, never open YouTube's own menus */
#shield{position:absolute;top:0;left:0;right:0;bottom:0;z-index:9;background:transparent}</style>
</head><body>
<div id="p"></div><div id="shield"></div>
<script>
  var player;
  var isMuted = ${startMuted ? 'true' : 'false'};
  var ccOn = false;
  function send(m){ if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(m)); }
  function applySound(){ if (!player || !player.mute) return; if (isMuted) player.mute(); else { player.unMute(); player.setVolume(100); } }
  var tag = document.createElement('script');
  tag.src = 'https://www.youtube.com/iframe_api';
  tag.onerror = function(){ send({ t: 'error', code: 'api' }); };
  document.head.appendChild(tag);
  function onYouTubeIframeAPIReady(){
    player = new YT.Player('p', {
      videoId: '${videoId}',
      host: 'https://www.youtube.com',
      playerVars: {
        autoplay: 1, controls: 0, playsinline: 1, rel: 0, modestbranding: 1, cc_load_policy: 0,
        fs: 0, iv_load_policy: 3, disablekb: 1, origin: '${YT_ORIGIN}'
      },
      events: {
        onReady: function(e){ applySound(); try { e.target.unloadModule('captions'); } catch (x) {} e.target.playVideo(); send({ t: 'ready' }); },
        onStateChange: function(e){
          if (e.data === 1) { applySound(); if (!ccOn) { try { e.target.unloadModule('captions'); } catch (x) {} } send({ t: 'playing' }); }
          if (e.data === 0) { e.target.seekTo(0); e.target.playVideo(); } // loop
        },
        onError: function(e){ send({ t: 'error', code: e.data }); }
      }
    });
  }
  // progress bar
  setInterval(function(){
    if (player && player.getDuration) {
      var d = player.getDuration(), c = player.getCurrentTime();
      if (d > 0) send({ t: 'progress', v: c / d });
    }
  }, 400);
  window.civixPlay = function(){ if (player && player.playVideo) { applySound(); player.playVideo(); } };
  window.civixPause = function(){ if (player && player.pauseVideo) player.pauseVideo(); };
  window.civixMute = function(m){ isMuted = m; applySound(); };
  window.civixRate = function(r){ try { if (player && player.setPlaybackRate) player.setPlaybackRate(Math.min(r, 2)); } catch (e) {} };
  window.civixSeek = function(f){ try { if (player && player.getDuration) player.seekTo(f * player.getDuration(), true); } catch (e) {} };
  window.civixCC = function(on){
    ccOn = !!on;
    try {
      if (!player) return;
      if (!on) { player.unloadModule('captions'); return; }
      player.loadModule('captions');
      setTimeout(function(){
        try {
          var list = player.getOption('captions', 'tracklist') || [];
          if (!list.length) { send({ t: 'nocc' }); return; }
          var pick = list.filter(function(x){ return /^en/.test(x.languageCode); })[0] || list[0];
          player.setOption('captions', 'track', { languageCode: pick.languageCode });
          player.setOption('captions', 'fontSize', 1);
          // Lighter look: no big black box behind the words (if YouTube allows it)
          try { player.setOption('captions', 'displaySettings', { background: '#000000', backgroundOpacity: 0, windowOpacity: 0, textOpacity: 1, charEdgeStyle: 3 }); } catch (e2) {}
        } catch (e1) { send({ t: 'nocc' }); }
      }, 1500);
    } catch (e) { send({ t: 'nocc' }); }
  };
</script>
</body></html>`;

function ReelYoutube({
  videoId,
  playing,
  muted,
  onReady,
  onFail,
  onProgress,
  rate = 1,
  seek,
  cc = false,
  onNoCaptions,
}: {
  videoId: string;
  playing: boolean;
  muted: boolean;
  onReady: () => void;
  onFail: () => void;
  onProgress: (fraction: number) => void;
  rate?: number;
  seek?: { v: number; n: number } | null;
  cc?: boolean;
  onNoCaptions?: () => void;
}) {
  const webRef = useRef<any>(null);
  const loaded = useRef(false);
  const playingRef = useRef(playing);
  playingRef.current = playing;
  // Built once per video; later mute changes are sent with civixMute
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const html = useMemo(() => youtubeHtml(videoId, muted), [videoId]);

  // Play or pause when you tap, swipe or leave the app
  useEffect(() => {
    if (!loaded.current) return;
    webRef.current?.injectJavaScript(playing ? 'window.civixPlay();true;' : 'window.civixPause();true;');
  }, [playing]);

  useEffect(() => {
    if (!loaded.current) return;
    webRef.current?.injectJavaScript(`window.civixMute(${muted ? 'true' : 'false'});true;`);
  }, [muted]);

  useEffect(() => {
    if (!loaded.current) return;
    webRef.current?.injectJavaScript(`window.civixRate(${rate});true;`);
  }, [rate]);

  useEffect(() => {
    if (!loaded.current || !seek) return;
    webRef.current?.injectJavaScript(`window.civixSeek(${seek.v});true;`);
  }, [seek]);

  useEffect(() => {
    if (!loaded.current) return;
    webRef.current?.injectJavaScript(`window.civixCC(${cc ? 'true' : 'false'});true;`);
  }, [cc]);

  // If it has not started after 12 seconds, skip it
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!loaded.current) onFail();
    }, 12000);
    return () => clearTimeout(timer);
  }, [onFail]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <WebView
        ref={webRef}
        source={{ html, baseUrl: YT_ORIGIN }}
        style={{ flex: 1, backgroundColor: '#000' }}
        javaScriptEnabled
        domStorageEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        allowsFullscreenVideo={false}
        scrollEnabled={false}
        bounces={false}
        originWhitelist={['*']}
        setSupportMultipleWindows={false}
        androidLayerType="hardware"
        onMessage={(e: any) => {
          try {
            const msg = JSON.parse(e.nativeEvent.data);
            if (msg.t === 'ready' || msg.t === 'playing') {
              if (!loaded.current) {
                loaded.current = true;
                onReady();
              }
              if (!playingRef.current) webRef.current?.injectJavaScript('window.civixPause();true;');
            }
            if (msg.t === 'progress' && typeof msg.v === 'number') onProgress(Math.min(msg.v, 1));
            if (msg.t === 'nocc') onNoCaptions?.();
            if (msg.t === 'error') onFail();
          } catch { }
        }}
        onError={onFail}
      />
    </View>
  );
}

// REELS: Dailymotion and Vimeo videos play in their own official players
const PROVIDER_NAMES: Record<string, string> = {
  dailymotion: 'Dailymotion', vimeo: 'Vimeo', bluesky: 'Bluesky', mastodon: 'Mastodon',
  nasa: 'NASA', giphy: 'GIPHY', unsplash: 'Unsplash', pixabay: 'Pixabay', lemmy: 'Lemmy',
};

function embedSrc(url: string, provider: string, startMuted: boolean) {
  const m = startMuted ? 1 : 0;
  if (provider === 'vimeo') {
    return `${url}?autoplay=1&muted=${m}&loop=1&playsinline=1&title=0&byline=0&portrait=0&dnt=1&controls=0&api=1`;
  }
  return `${url}?autoplay=1&mute=${startMuted ? 'true' : 'false'}&controls=0&ui-logo=0&sharing-enable=0&ui-start-screen-info=0&queue-enable=false&queue-autoplay-next=false&endscreen-enable=false&playsinline=1&api=postMessage`;
}

const embedHtml = (src: string, provider: string, startMuted: boolean) => `<!DOCTYPE html>
<html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>html,body{margin:0;padding:0;height:100%;background:#000;overflow:hidden}iframe{position:absolute;top:0;left:0;width:100%;height:100%;border:0}</style>
</head><body>
<iframe id="f" src="${src}" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowfullscreen></iframe>
<script>
  var f = document.getElementById('f');
  var P = '${provider}';
  var muted = ${startMuted ? 'true' : 'false'};
  var dur = 0;
  function send(m){ if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(m)); }
  function cmd(name, val){
    try {
      var w = f.contentWindow; if (!w) return;
      if (P === 'vimeo') w.postMessage(JSON.stringify(val === undefined ? { method: name } : { method: name, value: val }), '*');
      else {
        w.postMessage(JSON.stringify({ command: name, parameters: val === undefined ? [] : [val] }), '*');
        w.postMessage(val === undefined ? name : name + '=' + val, '*');
      }
    } catch (e) {}
  }
  function applySound(){
    if (P === 'vimeo') { cmd('setMuted', muted); cmd('setVolume', muted ? 0 : 1); }
    else { cmd('muted', muted); cmd(muted ? 'mute' : 'unmute'); }
  }
  f.onload = function(){
    send({ t: 'ready' });
    if (P === 'vimeo') { cmd('addEventListener', 'playProgress'); cmd('addEventListener', 'ended'); }
    setTimeout(applySound, 900);
  };
  window.addEventListener('message', function(e){
    var d = e.data;
    try {
      if (typeof d === 'string' && d.charAt(0) === '{') d = JSON.parse(d);
      if (typeof d === 'string') {
        var q = {};
        d.split('&').forEach(function(p){ var kv = p.split('='); q[kv[0]] = decodeURIComponent(kv[1] || ''); });
        if (q.event === 'durationchange' && q.duration) dur = +q.duration;
        if (q.event === 'timeupdate' && q.time && dur > 0) send({ t: 'progress', v: q.time / dur });
        if (q.event === 'ended') { cmd('seek', 0); cmd('play'); }
      } else if (d && d.event) {
        if (d.event === 'ready') { cmd('addEventListener', 'playProgress'); applySound(); }
        if (d.event === 'playProgress' && d.data) { if (d.data.duration) dur = d.data.duration; send({ t: 'progress', v: d.data.percent }); }
      }
    } catch (err) {}
  });
  window.civixPlay = function(){ cmd('play'); };
  window.civixPause = function(){ cmd('pause'); };
  window.civixMute = function(m){ muted = m; applySound(); };
  window.civixRate = function(r){ if (P === 'vimeo') cmd('setPlaybackRate', Math.min(r, 2)); };
  window.civixSeek = function(f){ if (dur > 0) { if (P === 'vimeo') cmd('setCurrentTime', f * dur); else cmd('seek', f * dur); } };
</script>
</body></html>`;

function ReelEmbed({
  url,
  provider,
  playing,
  muted,
  onReady,
  onFail,
  onProgress,
  rate = 1,
  seek,
}: {
  url: string;
  provider: string;
  playing: boolean;
  muted: boolean;
  onReady: () => void;
  onFail: () => void;
  onProgress: (fraction: number) => void;
  rate?: number;
  seek?: { v: number; n: number } | null;
}) {
  const webRef = useRef<any>(null);
  const loaded = useRef(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const html = useMemo(() => embedHtml(embedSrc(url, provider, muted), provider, muted), [url, provider]);

  useEffect(() => {
    if (!loaded.current) return;
    webRef.current?.injectJavaScript(playing ? 'window.civixPlay();true;' : 'window.civixPause();true;');
  }, [playing]);

  useEffect(() => {
    if (!loaded.current) return;
    webRef.current?.injectJavaScript(`window.civixMute(${muted ? 'true' : 'false'});true;`);
  }, [muted]);

  useEffect(() => {
    if (!loaded.current) return;
    webRef.current?.injectJavaScript(`window.civixRate(${rate});true;`);
  }, [rate]);

  useEffect(() => {
    if (!loaded.current || !seek) return;
    webRef.current?.injectJavaScript(`window.civixSeek(${seek.v});true;`);
  }, [seek]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!loaded.current) onFail();
    }, 15000);
    return () => clearTimeout(timer);
  }, [onFail]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <WebView
        ref={webRef}
        source={{ html, baseUrl: YT_ORIGIN }}
        style={{ flex: 1, backgroundColor: '#000' }}
        javaScriptEnabled
        domStorageEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        allowsFullscreenVideo={false}
        scrollEnabled={false}
        bounces={false}
        originWhitelist={['*']}
        setSupportMultipleWindows={false}
        androidLayerType="hardware"
        onMessage={(e: any) => {
          try {
            const msg = JSON.parse(e.nativeEvent.data);
            if (msg.t === 'ready' && !loaded.current) {
              loaded.current = true;
              onReady();
            }
            if (msg.t === 'progress' && typeof msg.v === 'number') onProgress(Math.max(0, Math.min(msg.v, 1)));
          } catch { }
        }}
        onError={onFail}
      />
    </View>
  );
}

// Reels algorithm helpers: the interesting words of a title (no small/common words)
const STOP = new Set('this that with from your what when have will they them their there here just like more most very into over about after before than then were been being which while where would could should these those only also some such best video videos shorts short reel reels watch official full part episode today news 2024 2025 2026 new latest'.split(' '));
function tasteWords(title?: string): string[] {
  const out: string[] = [];
  (String(title || '').toLowerCase().match(/[a-z0-9\u00C0-\u024F\u0600-\u06FF\u0900-\u097F\u0C00-\u0C7F]{4,20}/g) || []).forEach(w => {
    if (!STOP.has(w) && !/^\d+$/.test(w) && !out.includes(w)) out.push(w);
  });
  return out.slice(0, 8);
}
function topicOfWords(title?: string) {
  const t = String(title || '').toLowerCase();
  if (/cricket|football|goal|match|ipl|nba|fifa|sport|kabaddi|tennis|gym|workout|fitness/.test(t)) return 'Sports';
  if (/song|music|dance|singer|album|lyrics|cover/.test(t)) return 'Music';
  if (/game|gaming|minecraft|pubg|fortnite|bgmi|free fire|gta/.test(t)) return 'Gaming';
  if (/recipe|food|cook|biryani|street food|chef|restaurant|dessert/.test(t)) return 'Food';
  if (/movie|film|trailer|scene|actor|actress|cinema|tollywood|bollywood/.test(t)) return 'Movies';
  if (/travel|trip|tour|beach|mountain|vlog|hotel|flight/.test(t)) return 'Travel';
  if (/nature|wildlife|animal|forest|ocean|sunset|bird/.test(t)) return 'Nature';
  if (/fashion|outfit|style|makeup|dress|sneaker/.test(t)) return 'Fashion';
  if (/tech|phone|iphone|android|ai |gadget|laptop|unboxing|coding/.test(t)) return 'Technology';
  if (/science|space|nasa|physics|experiment|rocket/.test(t)) return 'Science';
  if (/business|money|stock|startup|market|crypto/.test(t)) return 'Business';
  if (/art|drawing|painting|sketch|craft/.test(t)) return 'Art';
  if (/photo|camera|photography|cinematic/.test(t)) return 'Photography';
  if (/study|exam|learn|education|tips|english/.test(t)) return 'Education';
  if (/news|breaking|election|minister|government/.test(t)) return 'World';
  if (/funny|comedy|prank|meme/.test(t)) return 'Comedy';
  return 'Entertainment';
}

// What to search for each topic a person picked at sign-up (so Reels show THEIR interests from the very first day)
const dayPart = () => { const h = new Date().getHours(); return h >= 5 && h < 12 ? 'morning' : h < 17 ? 'afternoon' : h < 22 ? 'evening' : 'night'; };
const INTEREST_QUERIES: Record<string, string[]> = {
  World: ['news today', 'world news'], Politics: ['politics news', 'parliament debate'], Business: ['business tips', 'startup story', 'stock market'],
  Technology: ['tech gadgets', 'new phone unboxing', 'ai tools'], Gaming: ['gaming moments', 'bgmi', 'free fire', 'gta'],
  Sports: ['cricket highlights', 'football skills', 'ipl'], Science: ['science facts', 'space', 'experiment'],
  Entertainment: ['comedy', 'funny videos', 'dance'], Movies: ['movie scenes', 'new trailer', 'movie review'],
  Music: ['song', 'singing', 'music cover'], Travel: ['travel vlog', 'beautiful places', 'dubai'], Food: ['street food', 'recipe', 'biryani'],
  Fashion: ['outfit ideas', 'fashion', 'style tips'], Art: ['drawing', 'painting art', 'satisfying art'], Photography: ['photography tips', 'cinematic shots'],
  Nature: ['nature', 'wildlife', 'animals'], Education: ['study tips', 'learn english', 'facts'],
};
const LANG_WORD: Record<string, string> = { hi: 'hindi', te: 'telugu', ta: 'tamil', bn: 'bengali', mr: 'marathi', ur: 'urdu', ar: 'arabic', ml: 'malayalam', kn: 'kannada' };

// Round button on the right side of a reel (clean vector icons, not emoji)
function ReelAction({ icon, label, onPress, color }: { icon: string; label: string; onPress: () => void; color?: string }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} style={{ alignItems: 'center', marginBottom: 16 }}>
      <Ionicons name={icon as any} size={30} color={color || '#FFF'} style={{ textShadowColor: 'rgba(0,0,0,0.55)', textShadowRadius: 8 }} />
      {!!label && (
        <Text style={{ color: '#FFF', fontSize: 12, marginTop: 3, fontWeight: '800', textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 4 }}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

// See-through chips on top of the reel

type ReelActionKind = 'comment' | 'repost' | 'send' | 'save' | 'more';

// REELS: one full-screen page per video, like Instagram.
// Only the video on screen plays, the next one loads early.
// Tap = pause/play. Double-tap = like. Videos that cannot play are skipped.
function LiveSeekBar({ bind, width, onSeek }: { bind: React.MutableRefObject<(v: number) => void>; width: number; onSeek: (v: number) => void }) {
  const [p, setP] = useState(0);
  useEffect(() => {
    bind.current = setP;
    return () => {
      bind.current = () => { };
    };
  }, [bind]);
  return <SeekBar progress={p} width={width} onSeek={onSeek} />;
}

const ReelPage = React.memo(function ReelPage({
  article,
  active,
  preload,
  next,
  appActive,
  height,
  liked,
  muted,
  onLike,
  onShare,
  onFail,
  onNotInterested,
  onToggleMute,
  followed,
  reason,
  onFollow,
  onOpenCreator,
  reposted,
  saved,
  bump,
  onAction,
}: {
  article: NewsArticle;
  active: boolean;
  preload: boolean;
  next?: boolean;
  appActive: boolean;
  height: number;
  liked: boolean;
  muted: boolean;
  onLike: (id: string) => void;
  onShare: (article: NewsArticle) => void;
  onFail: (id: string) => void;
  onNotInterested: (article: NewsArticle) => void;
  onToggleMute: () => void;
  followed: boolean;
  reason?: string;
  onFollow: (name: string) => void;
  onOpenCreator: (article: NewsArticle) => void;
  reposted: boolean;
  saved: boolean;
  bump: number;
  onAction: (kind: ReelActionKind, article: NewsArticle) => void;
}) {
  const [paused, setPaused] = useState(false);
  const [rate, setRate] = useState(1);
  const [seek, setSeek] = useState<{ v: number; n: number } | null>(null);
  const [cc, setCc] = useState(false);
  const [speedHint, setSpeedHint] = useState('');
  const comments = useReelCommentCount(article.id, active, bump);
  const [ready, setReady] = useState(false);
  // The progress bar updates by itself, so the whole reel does not redraw twice a second (less lag)
  const progressSet = useRef<(v: number) => void>(() => { });
  const setProgress = useCallback((v: number) => progressSet.current(v), []);
  const [showMuteHint, setShowMuteHint] = useState(false);
  const heart = useRef(new Animated.Value(0)).current;
  const lastTap = useRef(0);
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const uri = article.videoType === 'file' && article.videoUrl ? article.videoUrl : '';
  const ytId = article.videoType === 'youtube' ? String(article.videoUrl || '').split('/embed/')[1] || '' : '';
  const embedUrl = article.videoType === 'embed' && article.videoUrl ? article.videoUrl : '';
  // Stock clips and GIFs are silent
  const hasSound = !!ytId || !!embedUrl || (!!uri && article.source !== 'Pixabay' && article.provider !== 'giphy' && !article.civixUser) || !!article.civixUser;
  // The next reel loads early (paused and silent), so swiping is instant.
  // Dailymotion / Vimeo players load only when on screen (so two never play at once).
  // Video files: the next 2 load early. YouTube (heavier): only the next 1.
  const mounted = (!!uri && (active || preload)) || (!!ytId && (active || !!next)) || (!!embedUrl && active);
  const playing = active && appActive && !paused;

  useEffect(() => {
    if (!active) {
      setPaused(false);
      setProgress(0);
      setRate(1);
      setSeek(null);
    }
  }, [active]);

  const changeSpeed = () => {
    const r = nextSpeed(rate, !!ytId || !!embedUrl);
    setRate(r);
    setSpeedHint(`${r}x`);
    setTimeout(() => setSpeedHint(''), 700);
  };
  const doSeek = useCallback((v: number) => {
    setProgress(v);
    setSeek(old => ({ v, n: (old?.n || 0) + 1 }));
  }, []);

  useEffect(() => {
    if (!mounted) setReady(false);
  }, [mounted]);

  useEffect(() => () => {
    if (tapTimer.current) clearTimeout(tapTimer.current);
  }, []);

  // Skip anything that is not a playable video
  useEffect(() => {
    if (active && !uri && !ytId && !embedUrl) onFail(article.id);
  }, [active, uri, ytId, embedUrl, onFail, article.id]);

  const handleReady = useCallback(() => setReady(true), []);
  const handleFail = useCallback(() => onFail(article.id), [onFail, article.id]);
  const handleProgress = useCallback((v: number) => setProgress(v), []);

  const popHeart = () => {
    heart.setValue(0);
    Animated.timing(heart, { toValue: 1, duration: 950, useNativeDriver: true }).start();
  };

  // One tap pauses, two quick taps like (like Instagram)
  const onTap = () => {
    const now = Date.now();
    if (now - lastTap.current < 280) {
      if (tapTimer.current) clearTimeout(tapTimer.current);
      tapTimer.current = null;
      lastTap.current = 0;
      if (!liked) onLike(article.id);
      popHeart();
      return;
    }
    lastTap.current = now;
    tapTimer.current = setTimeout(() => {
      setPaused(p => !p);
      tapTimer.current = null;
    }, 280);
  };

  const toggleMute = () => {
    onToggleMute();
    setShowMuteHint(true);
    setTimeout(() => setShowMuteHint(false), 900);
  };


  return (
    <View style={{ height, width: SCREEN_W, backgroundColor: '#000', overflow: 'hidden' }}>
      {mounted && !!uri && (
        <ReelVideo
          uri={uri}
          playing={playing}
          muted={muted}
          onReady={handleReady}
          onFail={handleFail}
          onProgress={handleProgress}
          rate={active ? rate : 1}
          seek={active ? seek : null}
        />
      )}
      {mounted && !!ytId && (
        <ReelYoutube
          videoId={ytId}
          playing={playing}
          muted={muted || !active}
          onReady={handleReady}
          onFail={handleFail}
          onProgress={handleProgress}
          rate={active ? rate : 1}
          seek={active ? seek : null}
          cc={active && cc}
          onNoCaptions={() => {
            setCc(false);
            setSpeedHint('No captions');
            setTimeout(() => setSpeedHint(''), 1400);
          }}
        />
      )}
      {mounted && !!embedUrl && (
        <ReelEmbed
          url={embedUrl}
          provider={article.provider || 'dailymotion'}
          playing={playing}
          muted={muted}
          onReady={handleReady}
          onFail={handleFail}
          onProgress={handleProgress}
          rate={active ? rate : 1}
          seek={active ? seek : null}
        />
      )}

      {/* Picture shows until the video is ready */}
      {!ready && !!article.imageUrl && (
        <Image source={{ uri: article.imageUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      )}
      {/* No loading circle: the reel's picture stays until the video is ready, so it feels instant */}

      {/* Tap = pause/play, double-tap = like */}
      <Pressable style={StyleSheet.absoluteFill} onPress={onTap} />
      {/* Long-press the left or right edge = change speed (1x → 2x → … → 5x → 1x) */}
      <Pressable style={{ position: 'absolute', left: 0, top: 110, bottom: 40, width: 70 }} onPress={onTap} onLongPress={changeSpeed} delayLongPress={400} />
      <Pressable style={{ position: 'absolute', right: 0, top: 110, bottom: 40, width: 70 }} onPress={onTap} onLongPress={changeSpeed} delayLongPress={400} />

      {/* Big heart when double-tapped */}
      <LikeBurst v={heart} size={120} />

      {paused && (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          <View style={{ backgroundColor: 'rgba(12,12,16,0.4)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)', borderRadius: 30, width: 84, height: 84, alignItems: 'center', justifyContent: 'center' }}>
            {/* CIVIX play: a soft triangle with the pink dot */}
            <View style={{ width: 0, height: 0, marginLeft: 8, borderTopWidth: 16, borderBottomWidth: 16, borderLeftWidth: 26, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: '#FFF' }} />
            <View style={{ position: 'absolute', right: 16, top: 16, width: 8, height: 8, borderRadius: 4, backgroundColor: '#FF2D78' }} />
          </View>
        </View>
      )}

      {showMuteHint && (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          <View style={{ backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 40, padding: 18 }}>
            <View style={{ transform: [{ scale: 1.8 }], padding: 6 }}><Glyph kind={muted ? 'mute' : 'sound'} /></View>
          </View>
        </View>
      )}

      {!!speedHint && (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          <View style={{ backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 40, paddingHorizontal: 22, paddingVertical: 14 }}>
            <Text style={{ fontSize: 30, color: '#FFF', fontWeight: '900' }}>{speedHint}</Text>
          </View>
        </View>
      )}

      {/* Speed (1x → 5x) and captions (YouTube) – top left */}
      <View style={{ position: 'absolute', top: 62, left: 14, flexDirection: 'row' }}>
        <Pressable onPress={changeSpeed} hitSlop={8} style={{ backgroundColor: rate !== 1 ? T.accent : 'rgba(0,0,0,0.45)', borderRadius: 16, paddingHorizontal: 11, paddingVertical: 6, marginRight: 8 }}>
          <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 13 }}>{rate}x</Text>
        </Pressable>
        {!!ytId && (
          <Pressable onPress={() => setCc(v => !v)} hitSlop={8} style={{ backgroundColor: cc ? T.accent : 'rgba(0,0,0,0.45)', borderRadius: 16, paddingHorizontal: 11, paddingVertical: 6 }}>
            <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 13 }}>CC</Text>
          </Pressable>
        )}
      </View>

      {/* Sound button (top right) */}
      <Pressable
        onPress={toggleMute}
        hitSlop={10}
        style={{ position: 'absolute', top: 62, right: 14, backgroundColor: 'rgba(12,12,16,0.34)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)', borderRadius: 16, paddingHorizontal: 12, height: 40, flexDirection: 'row', alignItems: 'center' }}
      >
        <Glyph kind={muted ? 'mute' : 'sound'} />
        {!hasSound && !muted && (
          <Text style={{ color: '#DDD', fontSize: 11, marginLeft: 6 }}>No sound in this clip</Text>
        )}
      </Pressable>

      {/* Bottom shade so text is readable */}
      {!cc && <View
        pointerEvents="none"
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 220, experimental_backgroundImage: 'linear-gradient(to bottom, rgba(0,0,0,0), rgba(0,0,0,0.12) 45%, rgba(0,0,0,0.5))' } as any}
      />}

      {/* Creator, title and topic */}
      <View pointerEvents={cc ? 'none' : 'box-none'} style={{ position: 'absolute', left: 0, right: 74, bottom: 20, padding: 16, opacity: cc ? 0 : 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
          <Pressable
            onPress={() => article.source !== 'Pixabay' && onOpenCreator(article)}
            hitSlop={6}
            style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 1 }}
          >
            <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: TOPIC_COLORS[article.category || ''] || T.accent, alignItems: 'center', justifyContent: 'center', marginRight: 8, borderWidth: 1.5, borderColor: '#FFF' }}>
              {article.authorAvatar ? (
                <Image source={{ uri: article.authorAvatar }} style={{ width: 27, height: 27, borderRadius: 14 }} />
              ) : (
                <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 13 }}>{initial(article.source)}</Text>
              )}
            </View>
            <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 14, textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 4, flexShrink: 1 }} numberOfLines={1}>
              {article.source || 'civix'}
            </Text>
          </Pressable>
          {article.source !== 'Pixabay' && !article.civixUser && (
            <Pressable
              onPress={() => onFollow(article.source)}
              hitSlop={6}
              style={{ marginLeft: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.8)', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: followed ? 'rgba(255,255,255,0.18)' : 'transparent' }}
            >
              <Text style={{ color: '#FFF', fontWeight: '800', fontSize: 12 }}>{followed ? 'Following' : 'Follow'}</Text>
            </Pressable>
          )}
        </View>
        <View pointerEvents="none">
          <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 15, lineHeight: 21, textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 4 }} numberOfLines={2}>
            {article.title}
          </Text>
          <Text style={{ color: T.accentLight, fontSize: 12, marginTop: 6, fontWeight: '800' }}>
            {TOPIC_ICONS[article.category || ''] || '✦'} {article.category || 'For you'}
            {article.videoType === 'youtube' ? '  ·  YouTube' : article.source === 'Pixabay' ? '  ·  Pixabay' : article.civixUser ? '  ·  On CIVIX' : article.provider && PROVIDER_NAMES[article.provider] ? `  ·  ${PROVIDER_NAMES[article.provider]}` : ''}
          </Text>
          {/* Why am I seeing this? */}
          {!!reason && <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 11, marginTop: 3, textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 4 }}>💡 {reason}</Text>}
        </View>
      </View>

      {/* ✨ CIVIX Neon buttons: glowing line icons on the right (Glyphs.tsx) */}
      <View pointerEvents="box-none" style={{ position: 'absolute', right: 10, bottom: 34 }}>
        <NeonRail
          items={[
            { icon: 'heart-outline', onIcon: 'heart', on: liked, glow: '#FF4F9A', label: liked ? 'Liked' : 'Like', onPress: () => onLike(article.id) },
            { icon: 'chatbubble-outline', glow: '#38BDF8', label: comments ? shortCount(comments) : 'Talk', onPress: () => onAction('comment', article) },
            { icon: 'repeat-outline', glow: '#4ADE80', on: reposted, onColor: '#22C55E', label: reposted ? 'Echoed' : 'Echo', onPress: () => onAction('repost', article) },
            { icon: 'paper-plane-outline', glow: '#FBBF24', label: 'Send', onPress: () => onAction('send', article) },
            { icon: 'bookmark-outline', onIcon: 'bookmark', glow: '#C084FC', on: saved, onColor: '#FFD60A', label: saved ? 'Saved' : 'Save', onPress: () => onAction('save', article) },
            { icon: 'ellipsis-horizontal', glow: '#E5E7EB', onPress: () => onAction('more', article) },
          ]}
        />
      </View>

      {/* Progress bar: drag it to skip forward or back */}
      <LiveSeekBar bind={progressSet} width={SCREEN_W} onSeek={doSeek} />
    </View>
  );
});

// ============================================================
// DISCOVER: photos and posts from Unsplash, Bluesky and Mastodon (with credit)
// ============================================================
function DiscoverCard({ item, onOpen }: { item: NewsArticle; onOpen: (a: NewsArticle) => void }) {
  return (
    <Pressable onPress={() => onOpen(item)} style={{ width: 150, height: 220, borderRadius: 16, overflow: 'hidden', marginRight: 10, backgroundColor: item.color || T.surface2 }}>
      <Image source={{ uri: item.thumbUrl || item.imageUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 9, backgroundColor: 'rgba(0,0,0,0.38)' }}>
        <Text style={{ color: '#FFF', fontWeight: '800', fontSize: 12 }} numberOfLines={1}>{item.source}</Text>
        <Text style={{ color: '#DDD', fontSize: 10, marginTop: 1 }} numberOfLines={1}>
          {item.provider && PROVIDER_NAMES[item.provider] ? PROVIDER_NAMES[item.provider] : ''}
        </Text>
      </View>
    </Pressable>
  );
}

function DiscoverGrid({ items, onOpen }: { items: NewsArticle[]; onOpen: (a: NewsArticle) => void }) {
  const size = (SCREEN_W - 4) / 3;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -18 }}>
      {items.map((it, i) => (
        <Pressable key={`${it.id}-${i}`} onPress={() => onOpen(it)} style={{ width: size, height: i % 7 === 0 ? size * 1.4 : size, margin: 0.66, backgroundColor: it.color || T.surface2 }}>
          <Image source={{ uri: it.thumbUrl || it.imageUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        </Pressable>
      ))}
    </View>
  );
}

function PhotoViewer({ item, onClose, onHide }: { item: NewsArticle; onClose: () => void; onHide: (a: NewsArticle) => void }) {
  const site = (item.provider && PROVIDER_NAMES[item.provider]) || 'the web';
  const open = (url?: string) => url && Linking.openURL(url).catch(() => { });
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.97)' }}>
        <Image source={{ uri: item.imageUrl }} style={{ flex: 1 }} resizeMode="contain" />
        <Pressable onPress={onClose} hitSlop={12} style={{ position: 'absolute', top: TOP_PAD + 14, right: 16, width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="close" size={24} color="#FFF" />
        </Pressable>
        <View style={{ padding: 18, paddingBottom: 30 }}>
          <Pressable onPress={() => open(item.creditLink || item.link)} style={{ flexDirection: 'row', alignItems: 'center' }}>
            {item.authorAvatar ? (
              <Image source={{ uri: item.authorAvatar }} style={{ width: 36, height: 36, borderRadius: 18, marginRight: 10 }} />
            ) : (
              <View style={[{ width: 36, height: 36, borderRadius: 18, marginRight: 10, alignItems: 'center', justifyContent: 'center' }, GR]}>
                <Text style={{ color: '#FFF', fontWeight: '900' }}>{initial(item.source)}</Text>
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 15 }} numberOfLines={1}>{item.source}</Text>
              {!!item.author && <Text style={{ color: T.muted, fontSize: 12 }} numberOfLines={1}>{item.author}</Text>}
            </View>
          </Pressable>
          {!!item.title && <Text style={{ color: T.soft, marginTop: 10, lineHeight: 20 }} numberOfLines={3}>{item.title}</Text>}
          <Text style={{ color: T.muted, fontSize: 12, marginTop: 8 }}>{item.credit || `From ${site}`}</Text>
          <View style={{ flexDirection: 'row', marginTop: 14 }}>
            <Pressable onPress={() => open(item.link)} style={[styles.chip, styles.chipSelected, { marginRight: 8 }]}>
              <Text style={[styles.chipText, styles.chipTextOn]}>Open on {site}</Text>
            </Pressable>
            <Pressable onPress={() => Share.share({ message: `${item.title ? `${item.title}\n` : ''}${item.link}` }).catch(() => { })} style={[styles.chip, { marginRight: 8 }]}>
              <Text style={styles.chipText}>↗ Share</Text>
            </Pressable>
            <Pressable onPress={() => onHide(item)} style={styles.chip}>
              <Text style={styles.chipText}>⊘ Not for me</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ============================================================
// The app
// ============================================================

function CivixApp() {
  const [screen, setScreen] = useState<Screen>('welcome');
  const screenRef = useRef<Screen>('welcome');
  screenRef.current = screen;

  const [restoring, setRestoring] = useState(true);
  const [age, setAge] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>(['en']);

  // Discover photos (Unsplash, Bluesky, Mastodon)
  const [discover, setDiscover] = useState<NewsArticle[]>([]);
  const [photoOpen, setPhotoOpen] = useState<NewsArticle | null>(null);
  const hiddenSourcesRef = useRef<string[]>([]);
  // The same photo can come twice (it is in two topics): keep only one
  const uniquePhotos = (list: NewsArticle[]) => {
    const seen = new Set<string>();
    const hidden = new Set(hiddenSourcesRef.current);
    return list.filter(a => {
      if (!a || !a.id || seen.has(a.id) || hidden.has(a.source)) return false;
      seen.add(a.id);
      return true;
    });
  };
  const loadDiscover = useCallback(async () => {
    try {
      const r = await fetch(`${SERVER}/api/discover?limit=120`);
      const j = await r.json();
      if (Array.isArray(j.items) && j.items.length) {
        setDiscover(uniquePhotos(j.items));
        AsyncStorage.setItem(DISCOVER_CACHE_KEY, JSON.stringify(j.items)).catch(() => { });
      }
    } catch { }
  }, []);
  useEffect(() => {
    (async () => {
      try {
        const h = await AsyncStorage.getItem(`${DISCOVER_CACHE_KEY}_hidden`);
        if (h) hiddenSourcesRef.current = JSON.parse(h) || [];
        const v = await AsyncStorage.getItem(DISCOVER_CACHE_KEY);
        if (v) {
          const list = JSON.parse(v);
          if (Array.isArray(list)) setDiscover(cur => (cur.length ? cur : uniquePhotos(list)));
        }
      } catch { }
      loadDiscover();
    })();
  }, [loadDiscover]);
  const hidePhoto = useCallback((a: NewsArticle) => {
    hiddenSourcesRef.current = [...hiddenSourcesRef.current.filter(x => x !== a.source), a.source].slice(-200);
    AsyncStorage.setItem(`${DISCOVER_CACHE_KEY}_hidden`, JSON.stringify(hiddenSourcesRef.current)).catch(() => { });
    setDiscover(list => list.filter(x => x.source !== a.source));
    setPhotoOpen(null);
  }, []);
  const [userPosts, setUserPosts] = useState<Post[]>([]);
  const [likedPosts, setLikedPosts] = useState<string[]>([]);
  const [savedArticles, setSavedArticles] = useState<NewsArticle[]>([]);

  const feed = useNews(FEED_CACHE_KEY);
  const explore = useNews();
  const reels = useNews(REELS_CACHE_KEY);

  const [selectedArticle, setSelectedArticle] = useState<NewsArticle | null>(null);
  // 📖 Reading comfort: bigger or smaller text in news stories (remembered)
  const [readZoom, setReadZoomState] = useState(100);
  useEffect(() => {
    AsyncStorage.getItem('civix_read_zoom').then(v => v && setReadZoomState(Number(v) || 100)).catch(() => { });
  }, []);
  const setReadZoom = (z: number) => {
    const n = Math.max(80, Math.min(180, z));
    setReadZoomState(n);
    AsyncStorage.setItem('civix_read_zoom', String(n)).catch(() => { });
  };
  // ✨ "Explain this" (AI, labelled) for the open news story
  const [explain, setExplain] = useState<{ id: string; busy: boolean; text?: string; error?: string } | null>(null);
  const explainArticle = (a: NewsArticle) => {
    if (explain?.id === a.id && (explain.busy || explain.text)) return setExplain(e => (e && !e.busy ? null : e));
    setExplain({ id: a.id, busy: true });
    const q = `title=${encodeURIComponent(a.title.slice(0, 200))}&source=${encodeURIComponent(a.source || '')}&desc=${encodeURIComponent((a.description || '').slice(0, 500))}`;
    fetch(`${SERVER}/api/explain?${q}`)
      .then(r => r.json())
      .then(j => setExplain({ id: a.id, busy: false, text: j.text, error: j.text ? undefined : j.error || 'Could not explain this right now.' }))
      .catch(() => setExplain({ id: a.id, busy: false, error: 'No internet. Try again.' }));
  };
  const [articleFrom, setArticleFrom] = useState<Screen>('feed');
  const [articleWebError, setArticleWebError] = useState(false);
  const [mediaUri, setMediaUri] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<MediaType | null>(null);
  const [caption, setCaption] = useState('');
  const [postTopic, setPostTopic] = useState('');
  const [homeTopic, setHomeTopic] = useState('For you');
  const [newsFilter, setNewsFilter] = useState('All');
  const [countryFilter, setCountryFilter] = useState('All');
  const [languageFilter, setLanguageFilter] = useState('All');
  const [showFilters, setShowFilters] = useState(false);
  const [query, setQuery] = useState('');
  const [profileTab, setProfileTab] = useState<'posts' | 'reposts' | 'saved'>('posts');
  const [reelsWorld, setReelsWorld] = useState(false);
  const [reelIndex, setReelIndex] = useState(0);
  const reelIndexRef = useRef(0);
  reelIndexRef.current = reelIndex;
  const [reelH, setReelH] = useState(0);
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});
  const [onboarded, setOnboarded] = useState(false);

  // Creators you follow (saved on this phone), people search, profiles
  const [following, setFollowing] = useState<string[]>([]);
  const followingRef = useRef<string[]>([]);
  followingRef.current = following;
  const [people, setPeople] = useState<Creator[]>([]);
  const [civixUsers, setCivixUsers] = useState<Profile[]>([]);
  const [peopleLoading, setPeopleLoading] = useState(false);
  const [popular, setPopular] = useState<Creator[]>([]);
  const [selectedPerson, setSelectedPerson] = useState<PersonRef | null>(null);
  const [personFrom, setPersonFrom] = useState<Screen>('explore');
  const [reelsOverride, setReelsOverride] = useState<{ title: string; items: NewsArticle[]; start: number } | null>(null);
  const [inboxStartWith, setInboxStartWith] = useState<string | null>(null);

  // Real CIVIX account (Supabase)
  const uid = useSession();
  const calls = useCalls();
  const [authMode, setAuthMode] = useState<'signup' | 'signin'>('signup');
  const [wantPrivate, setWantPrivate] = useState(true); // sign-up choice: private (default) or public
  const [authBusy, setAuthBusy] = useState(false);
  const [accountReturn, setAccountReturn] = useState<Screen | null>(null);
  const [myProfile, setMyProfile] = useState<Profile | null>(null);

  // Online posts and stories
  const [posts, setPosts] = useState<PostRow[]>([]);
  const [likedOnline, setLikedOnline] = useState<Set<string>>(new Set());
  const [postsLoading, setPostsLoading] = useState(false);
  const [newPosts, setNewPosts] = useState(false);
  const [stories, setStories] = useState<StoryGroup[]>([]);
  const [seenStories, setSeenStories] = useState<Set<string>>(new Set());
  const [storyOpen, setStoryOpen] = useState<number | null>(null);
  const [storyDraft, setStoryDraft] = useState<Picked | null>(null);
  const [forgotOpen, setForgotOpen] = useState(false);
  // "Be the first to post" can be closed (remembered on this phone)
  const [hideNoPosts, setHideNoPosts] = useState(false);
  // Fingerprint / face lock for Messages
  const [chatLock, setChatLock] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem('civix_chat_lock').then(v => setChatLock(v === '1')).catch(() => { });
  }, []);
  const toggleChatLock = useCallback(async () => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const LA = require('expo-local-authentication');
      if (!(await LA.hasHardwareAsync()) || !(await LA.isEnrolledAsync())) {
        Alert.alert('Not available', 'Set up a fingerprint, face or screen lock in your phone settings first.');
        return;
      }
      const r = await LA.authenticateAsync({ promptMessage: chatLock ? 'Turn off Messages lock' : 'Turn on Messages lock' });
      if (!r.success) return;
      const next = !chatLock;
      setChatLock(next);
      AsyncStorage.setItem('civix_chat_lock', next ? '1' : '0').catch(() => { });
      Alert.alert(next ? 'Messages locked 🔒' : 'Messages lock off', next ? 'Your fingerprint / face is needed to open Messages.' : 'Messages open without a lock now.');
    } catch {
      Alert.alert('Not available', 'This needs the newest CIVIX app.');
    }
  }, [chatLock]);
  useEffect(() => {
    AsyncStorage.getItem('civix_hide_noposts').then(v => v === '1' && setHideNoPosts(true)).catch(() => { });
  }, []);
  const dismissNoPosts = useCallback(() => {
    setHideNoPosts(true);
    AsyncStorage.setItem('civix_hide_noposts', '1').catch(() => { });
  }, []);
  const [sheet, setSheet] = useState<SheetData | null>(null);
  const [postMusic, setPostMusic] = useState<MusicTrack | null>(null);
  const [postMusicOpen, setPostMusicOpen] = useState(false);
  const [storyUploading, setStoryUploading] = useState(false);
  const [selectedPost, setSelectedPost] = useState<PostRow | null>(null);
  const [postFrom, setPostFrom] = useState<Screen>('feed');
  const [myPosts, setMyPosts] = useState<PostRow[]>([]);
  const [myCounts, setMyCounts] = useState({ followers: 0, following: 0, posts: 0 });
  const [picked, setPicked] = useState<Picked | null>(null);
  // 📝 Post drafts: your unfinished post is kept on this phone until you post or clear it
  const draftReady = useRef(false);
  useEffect(() => {
    AsyncStorage.getItem('civix_post_draft')
      .then(v => {
        if (v) {
          const d = JSON.parse(v);
          if (d.caption) setCaption(c => c || d.caption);
          if (d.picked?.uri) setPicked(p => p || d.picked);
        }
      })
      .catch(() => { })
      .finally(() => { draftReady.current = true; });
  }, []);
  useEffect(() => {
    if (!draftReady.current) return;
    const t = setTimeout(() => {
      if (caption.trim() || picked) AsyncStorage.setItem('civix_post_draft', JSON.stringify({ caption, picked })).catch(() => { });
      else AsyncStorage.removeItem('civix_post_draft').catch(() => { });
    }, 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caption, picked]);
  const [publishing, setPublishing] = useState(false);
  const [unread, setUnread] = useState(0);
  const [savedOnline, setSavedOnline] = useState<Set<string>>(new Set());
  const [savedPostsList, setSavedPostsList] = useState<PostRow[]>([]);
  const [activityUnread, setActivityUnread] = useState(0);
  const [editPostOnOpen, setEditPostOnOpen] = useState(false);
  const [blockedList, setBlockedList] = useState<Profile[]>([]);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [postResults, setPostResults] = useState<PostRow[]>([]);
  const [channelResults, setChannelResults] = useState<any[]>([]);
  const [civixReels, setCivixReels] = useState<NewsArticle[]>([]);
  // Reels part 1: reposts, comments, send, mood, remix, offline
  const reelsBackRef = useRef<Screen | null>(null);
  // Parts 4–7
  const prefs = usePrefs();
  const circles = useCircles(uid);
  const [circleFilter, setCircleFilter] = useState<string | null>(null);
  const [circleManageOpen, setCircleManageOpen] = useState(false);
  const [postCircleId, setPostCircleId] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [tasteOpen, setTasteOpen] = useState(false);
  const [activeFeedPostId, setActiveFeedPostId] = useState<string | null>(null);
  const [feedVideoMuted, setFeedVideoMuted] = useState(true);
  const [moreStart, setMoreStart] = useState('menu');
  const [highlightView, setHighlightView] = useState<StoryGroup | null>(null);
  const [myHighlights, setMyHighlights] = useState<any[]>([]);
  const [lastReel, setLastReel] = useState<NewsArticle | null>(null);
  // Part 3: "Active now" and read receipts settings
  const [chatPriv, setChatPriv] = useState({ last: true, read: true });
  // Part 2: CIVIX Hub (search the internet, weather, scores…) and video search
  const [hubQuery, setHubQuery] = useState('');
  const [hubFrom, setHubFrom] = useState<Screen>('feed');
  const [videoResults, setVideoResults] = useState<NewsArticle[]>([]);
  const [videoLoading, setVideoLoading] = useState(false);
  const reelActionRef = useRef<(k: ReelActionKind, a: NewsArticle) => void>(() => { });
  const reelAction = useCallback((k: ReelActionKind, a: NewsArticle) => reelActionRef.current(k, a), []);
  const [myReposts, setMyReposts] = useState<Set<string>>(new Set());
  const [repostFeed, setRepostFeed] = useState<{ user: string; reel: ReelLite }[]>([]);
  const [myRepostList, setMyRepostList] = useState<ReelLite[]>([]);
  const [commentReel, setCommentReel] = useState<NewsArticle | null>(null);
  const [sendReel, setSendReel] = useState<NewsArticle | null>(null);
  const [reelBump, setReelBump] = useState(0);
  const moodEventsRef = useRef<MoodEvent[]>([]); // what you watched lately (CIVIX guesses your mood from this)
  const fastSkipsRef = useRef(0);
  const [postRemix, setPostRemix] = useState<ReelLite | null>(null);
  const [offlineBusy, setOfflineBusy] = useState('');
  const [followsView, setFollowsView] = useState<{ user: Profile; mode: 'followers' | 'following'; locked: boolean; from: Screen } | null>(null);

  // Reels taste: learns from what you watch, skip and like (saved on this device)
  const tasteRef = useRef<{ topics: Record<string, number>; sources: Record<string, number>; seen: string[]; words?: Record<string, number>; parts?: Record<string, Record<string, number>> }>({
    topics: {}, sources: {}, seen: [],
  });
  const [rankedReels, setRankedReels] = useState<NewsArticle[]>([]);
  const watchRef = useRef<{ item: NewsArticle | null; since: number }>({ item: null, since: 0 });
  const [muted, setMuted] = useState(false);
  const [appActive, setAppActive] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const rankedRef = useRef<NewsArticle[]>([]);
  rankedRef.current = rankedReels;

  // Little message that pops up at the bottom ("Saved", "Copied" …)
  const [toast, setToast] = useState('');
  const toastOpacity = useRef(new Animated.Value(0)).current;
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    Animated.timing(toastOpacity, { toValue: 1, duration: 150, useNativeDriver: true }).start();
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => {
      Animated.timing(toastOpacity, { toValue: 0, duration: 250, useNativeDriver: true }).start(() => setToast(''));
    }, 1600);
  }, [toastOpacity]);

  const langKey = selectedLanguages.join(',');
  const savedIds = useMemo(() => new Set(savedArticles.map(a => a.id)), [savedArticles]);
  const likedSet = useMemo(() => new Set(likedPosts), [likedPosts]);

  const allPosts = useMemo(() => [...userPosts, ...samplePosts], [userPosts]);

  const filteredPosts = useMemo(() => {
    if (!selectedInterests.length) return allPosts;
    return allPosts.filter(post =>
      selectedInterests.some(t => t.toLowerCase() === post.topic.toLowerCase())
    );
  }, [allPosts, selectedInterests]);

  // HOME: stories in your languages. "For you" = your topics first (2 of yours, then 1 other).
  const homeStories = useMemo(() => {
    const stories = feed.items.filter(a => !a.videoUrl);
    if (homeTopic !== 'For you') return stories.filter(a => a.category === homeTopic).slice(0, 80);
    const mine = new Set(selectedInterests);
    if (!mine.size) return stories.slice(0, 80);
    const own = stories.filter(a => mine.has(a.category || ''));
    const rest = stories.filter(a => !mine.has(a.category || ''));
    const out: NewsArticle[] = [];
    let i = 0;
    let j = 0;
    while (out.length < 80 && (i < own.length || j < rest.length)) {
      for (let k = 0; k < 2 && i < own.length; k++) out.push(own[i++]);
      if (j < rest.length) out.push(rest[j++]);
    }
    return out;
  }, [feed.items, selectedInterests, homeTopic]);

  // HOME: "Trending now" row = newest stories that have a picture, one per source
  const trending = useMemo(() => {
    const seenSource = new Set<string>();
    const out: NewsArticle[] = [];
    for (const a of feed.items) {
      if (a.videoUrl || !a.imageUrl || seenSource.has(a.source)) continue;
      seenSource.add(a.source);
      out.push(a);
      if (out.length >= 8) break;
    }
    return out;
  }, [feed.items]);

  const homeTopics = useMemo(() => {
    const mine = selectedInterests.filter(t => interests.includes(t));
    return ['For you', ...mine, ...interests.filter(t => !mine.includes(t))];
  }, [selectedInterests]);

  // EXPLORE: nothing is listed until the person searches or picks a filter
  const exploreActive =
    query.trim().length > 0 || newsFilter !== 'All' || countryFilter !== 'All' || languageFilter !== 'All';

  const exploreResults = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return explore.items
      .filter(a => !a.videoUrl)
      .filter(a =>
        !needle ||
        `${a.title} ${a.description || ''} ${a.source}`.toLowerCase().includes(needle)
      )
      .slice(0, 100);
  }, [explore.items, query]);

  // A few top reels to show inside the Home feed
  const feedReels = useMemo(() => rankedReels.filter(r => r.imageUrl && r.videoUrl).slice(0, 12), [rankedReels]);
  const moreReels = useMemo(() => rankedReels.filter(r => r.imageUrl && r.videoUrl).slice(12, 24), [rankedReels]);
  const reelItems = useMemo(
    () => (reelsOverride ? reelsOverride.items : rankedReels).filter(a => !failedIds[a.id]),
    [rankedReels, failedIds, reelsOverride]
  );

  // ----- Reels algorithm -----
  const saveTaste = () => {
    AsyncStorage.setItem(REELS_KEY, JSON.stringify(tasteRef.current)).catch(() => { });
  };

  // Add points to a reel's topic and channel (negative = show less)
  const learn = (item: NewsArticle, points: number) => {
    const t = tasteRef.current;
    const topic = item.category || 'Other';
    const source = item.source || 'Other';
    const clamp = (v: number) => Math.max(-10, Math.min(30, v));
    t.topics[topic] = clamp((t.topics[topic] || 0) + points);
    t.sources[source] = clamp((t.sources[source] || 0) + points * 0.5);
    // Also learn WHEN you like what (morning / afternoon / evening / night)
    const part = dayPart();
    const parts = ((t as any).parts = (t as any).parts || {});
    parts[part] = parts[part] || {};
    parts[part][topic] = clamp((parts[part][topic] || 0) + points * 0.6);
    // Also learn the words you like (e.g. "cricket", "messi", "biryani"), like Instagram's interests
    const w = (t.words = t.words || {});
    tasteWords(item.title).forEach(word => { w[word] = clamp((w[word] || 0) + points * 0.4); });
    const keys = Object.keys(w);
    if (keys.length > 300) keys.sort((a, b) => Math.abs(w[a]) - Math.abs(w[b])).slice(0, keys.length - 300).forEach(k => delete w[k]);
  };

  // "More like this": search new reels for your strongest interests (words and topics)
  const interestReels = async (): Promise<NewsArticle[]> => {
    const t = tasteRef.current;
    const words = Object.entries(t.words || {}).filter(([, v]) => v >= 3).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => k);
    const topics = Object.entries(t.topics).filter(([k, v]) => v >= 5 && k !== 'Other').sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => k);
    const learned = [...words.map(q => ({ q, cat: '' })), ...topics.map(q => ({ q, cat: q }))].sort(() => Math.random() - 0.5).slice(0, 2);
    // Always also search the topics the person CHOSE (in their language), so a new person gets their interests at once
    const lang = selectedLanguages.map(l => LANG_WORD[l]).find(Boolean) || '';
    const chosen = selectedInterests
      .filter(x => INTEREST_QUERIES[x])
      .sort(() => Math.random() - 0.5)
      .slice(0, learned.length ? 2 : 3)
      .map(x => {
        const list = INTEREST_QUERIES[x];
        const q = list[Math.floor(Math.random() * list.length)];
        return { q: lang && Math.random() < 0.6 ? `${lang} ${q}` : q, cat: x };
      });
    const queries = [...chosen, ...learned];
    if (!queries.length) return [];
    const lists = await Promise.all(queries.map(async ({ q, cat }) => {
      try {
        const r = await fetch(`${SERVER}/api/video-search?q=${encodeURIComponent(`${q} shorts`)}`);
        const j = await r.json();
        return ((Array.isArray(j.items) ? j.items : []) as NewsArticle[])
          .filter(a => a.videoUrl)
          .map(a => ({ ...a, category: cat || topicOfWords(a.title) || a.category }));
      } catch {
        return [];
      }
    }));
    return lists.flat();
  };

  // Score every reel: your taste + your chosen topics + newness + a little surprise
  const rankReels = (list: NewsArticle[]) => {
    const t = tasteRef.current;
    const seen = new Set(t.seen);
    const mine = new Set(selectedInterests);
    const followed = new Set(followingRef.current);
    const now = Date.now();
    const scored = list.map(a => {
      const topic = a.category || 'Other';
      let score = (t.topics[topic] || 0) + (t.sources[a.source] || 0);
      // Topics you chose at sign-up count a lot (also when the title is about them)
      if (mine.has(topic) || mine.has(topicOfWords(a.title))) score += 14;
      else if (mine.size && Object.keys(t.topics).length < 4) score -= 3; // new person: fewer random things
      // Words you like in the title (capped, so one word can't take over)
      const ws = t.words || {};
      score += Math.max(-6, Math.min(12, tasteWords(a.title).reduce((n, w) => n + (ws[w] || 0) * 0.5, 0)));
      if (a.videoType === 'youtube') score += 4; // has sound
      if (a.videoType === 'embed') score += 1; // Dailymotion / Vimeo: has sound but starts a bit slower
      if (a.provider === 'giphy') score -= 2; // short silent loops: fewer of them
      if (followed.has(sourceKey(a.source))) score += 8; // creators you follow
      score += moodBoost(inferMood(moodEventsRef.current, fastSkipsRef.current), a); // your mood right now (guessed)
      score += Math.max(-4, Math.min(8, ((t as any).parts?.[dayPart()]?.[topic] || 0) * 0.5)); // what you like at this time of day
      const hours = (now - new Date(a.publishedAt).getTime()) / 3600000;
      score += Math.max(0, 3 - hours / 24); // a small boost for new videos
      if (seen.has(a.id)) score -= 25; // already watched: push to the back
      score += Math.random() * 6; // keep it varied
      return { a, score };
    });
    scored.sort((x, y) => y.score - x.score);
    const best = scored.map(x => x.a);

    // Mostly creators. News is 1 in 5 (1 in 3 if you watch a lot of news).
    // Every 7th reel is a surprise pick, so you discover new things.
    const newsTaste = (t.topics.World || 0) + (t.topics.Politics || 0);
    const every = newsTaste > 15 ? 3 : newsTaste > 6 ? 4 : 5;
    const news = best.filter(isNewsReel);
    const other = best.filter(a => !isNewsReel(a));
    const out: NewsArticle[] = [];
    while (news.length || other.length) {
      const slot = out.length;
      if (slot % every === every - 1 && news.length) {
        out.push(news.shift() as NewsArticle);
      } else if (other.length) {
        if (slot % 7 === 6 && other.length > 3) {
          const k = 3 + Math.floor(Math.random() * (other.length - 3));
          out.push(other.splice(k, 1)[0]);
        } else {
          out.push(other.shift() as NewsArticle);
        }
      } else {
        out.push(news.shift() as NewsArticle);
      }
    }
    // Never more than 2 in a row from the same website
    const site = (a: NewsArticle) => a.provider || (a.civixUser ? 'civix' : a.videoType === 'youtube' ? 'youtube' : a.source === 'Pixabay' ? 'pixabay' : 'other');
    for (let i = 2; i < out.length; i++) {
      const p = site(out[i]);
      if (p === site(out[i - 1]) && p === site(out[i - 2])) {
        const j = out.findIndex((b, k) => k > i && site(b) !== p);
        if (j > 0) out.splice(i, 0, out.splice(j, 1)[0]);
      }
    }
    return out;
  };

  // Called whenever the reel on screen changes: learn from how long the last one was watched
  const noteWatched = (next: NewsArticle | null) => {
    const w = watchRef.current;
    if (next && w.item && next.id === w.item.id) return; // same reel, keep counting
    if (w.item) {
      const secs = (Date.now() - w.since) / 1000;
      fastSkipsRef.current = secs < 2 ? fastSkipsRef.current + 1 : Math.max(0, fastSkipsRef.current - 1);
      moodEventsRef.current = [...moodEventsRef.current.slice(-30), { cat: w.item.category, title: w.item.title, source: w.item.source, secs }];
      if (secs < 1.5) learn(w.item, -1);          // swiped away fast
      else if (secs < 5) learn(w.item, 0.3);
      else learn(w.item, Math.min(secs / 6, 4));  // watched it: more like this
      const seen = tasteRef.current.seen;
      if (!seen.includes(w.item.id)) {
        seen.push(w.item.id);
        if (seen.length > 800) seen.splice(0, seen.length - 800);
      }
      saveTaste();
    }
    watchRef.current = { item: next, since: Date.now() };
  };

  // Endless reels: when you get near the end, fetch another batch and add only new ones
  const loadMoreReels = async () => {
    if (loadingMore || reels.loading || reelsOverride) return;
    setLoadingMore(true);
    try {
      const [general, liked] = await Promise.all([
        fetchArticles({ shorts: '1', limit: '200', language: reelsWorld ? '' : langKey }),
        interestReels(),
      ]);
      const more = [...liked, ...general];
      const have = new Set(rankedRef.current.map(a => a.id));
      const fresh = more.filter(a => !have.has(a.id));
      if (fresh.length) setRankedReels(old => [...old, ...rankReels(fresh)]);
    } catch { } finally {
      setLoadingMore(false);
    }
  };

  // "Not for me": show much less of this topic and creator, and skip it
  const notInterested = useCallback((item: NewsArticle) => {
    learn(item, -8);
    saveTaste();
    setFailedIds(old => ({ ...old, [item.id]: true }));
    showToast('Got it, you will see less like this');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showToast]);

  // More control over Reels: hide a creator, or mute a whole topic
  const hideReelsFrom = (a: NewsArticle) => {
    const src = a.source || '';
    tasteRef.current.sources[src] = -30;
    saveTaste();
    setFailedIds(old => {
      const n = { ...old };
      rankedReels.forEach(r => { if (r.source === src) n[r.id] = true; });
      return n;
    });
    showToast(`You won't see ${src || 'this creator'} any more`);
  };
  const muteReelTopic = (a: NewsArticle) => {
    const cat = a.category || '';
    tasteRef.current.topics[cat] = -30;
    saveTaste();
    setFailedIds(old => {
      const n = { ...old };
      rankedReels.forEach((r, i) => { if (r.category === cat && i > reelIndexRef.current) n[r.id] = true; });
      return n;
    });
    showToast(`Muted ${cat}. Settings → Reset Reels brings it back.`);
  };

  const toggleMute = useCallback(() => {
    setMuted(m => {
      AsyncStorage.setItem(MUTE_KEY, m ? '0' : '1').catch(() => { });
      return !m;
    });
  }, []);

  // ----- loaders -----
  const loadFeed = () => feed.load({ stories: '1', limit: '300', language: langKey });

  const loadExplore = () => {
    const p: Record<string, string> = { stories: '1', limit: '300' };
    if (newsFilter !== 'All') p.category = newsFilter;
    if (countryFilter !== 'All') p.country = countryFilter;
    if (languageFilter !== 'All') p.language = languageFilter;
    return explore.load(p);
  };

  const loadReels = () => {
    setReelIndex(0);
    // CIVIX videos from people on the app
    supabase
      .from('posts')
      .select(POST_FIELDS)
      .eq('media_type', 'video')
      .order('created_at', { ascending: false })
      .limit(40)
      .then(({ data }) => {
        const list = ((data as any[]) || []).map((p: any): NewsArticle => {
          const prof = (Array.isArray(p.profiles) ? p.profiles[0] : p.profiles) || { id: p.user_id, username: null, display_name: null };
          return {
            id: `civix-${p.id}`,
            title: p.caption || '',
            description: '',
            link: p.media_url,
            publishedAt: p.created_at,
            source: `@${prof.username || 'civix.user'}`,
            category: p.topic || 'Entertainment',
            videoUrl: p.media_url,
            videoType: 'file',
            isShort: true,
            kind: 'creator',
            civixUser: prof,
          };
        });
        setCivixReels(list);
      });
    return reels.load({ shorts: '1', limit: '200', language: reelsWorld ? '' : langKey });
  };

  // ----- restore + save -----
  useEffect(() => {
    let active = true;
    const restore = async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw && active) {
          const saved: SavedState = JSON.parse(raw);
          setAge(saved.age || '');
          setUsername(saved.username || '');
          setEmail(saved.email || '');
          setDisplayName(saved.displayName || '');
          setBio(saved.bio || '');
          setSelectedInterests((saved.selectedInterests || []).filter(t => interests.includes(t)));
          setSelectedLanguages(saved.languages && saved.languages.length ? saved.languages : ['en']);
          setUserPosts(saved.userPosts || []);
          setLikedPosts(saved.likedPosts || []);
          setSavedArticles(Array.isArray(saved.savedArticles) ? saved.savedArticles : []);
          setFollowing(Array.isArray(saved.following) ? saved.following : []);
          setOnboarded(!!saved.completed);
          setScreen(saved.completed ? 'feed' : 'welcome');
        }
      } catch (error) {
        console.warn('Could not restore CIVIX data:', error);
      } finally {
        if (active) setRestoring(false);
      }
    };
    restore();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (restoring) return;
    const completed = onboarded || !['welcome', 'age', 'interests', 'languages', 'account'].includes(screen);
    if (completed && !onboarded) setOnboarded(true);
    const saved: SavedState = {
      completed, age, username, email, displayName, bio, selectedInterests,
      languages: selectedLanguages, userPosts, likedPosts, savedArticles, following,
    };
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(saved)).catch(error =>
      console.warn('Could not save CIVIX data:', error)
    );
  }, [restoring, onboarded, screen, age, username, email, displayName, bio, selectedInterests, selectedLanguages, userPosts, likedPosts, savedArticles, following]);

  // ----- sound setting and pausing reels when the app is in the background -----
  useEffect(() => {
    AsyncStorage.getItem(MUTE_KEY).then(v => setMuted(v === '1')).catch(() => { });
    const sub = AppState.addEventListener('change', state => setAppActive(state === 'active'));
    return () => sub.remove();
  }, []);

  // ----- load saved reels taste -----
  useEffect(() => {
    AsyncStorage.getItem(REELS_KEY)
      .then(raw => {
        if (raw) {
          const saved = JSON.parse(raw);
          tasteRef.current = {
            topics: saved.topics || {},
            sources: saved.sources || {},
            seen: Array.isArray(saved.seen) ? saved.seen : [],
            words: saved.words || {},
            parts: saved.parts || {},
          };
        }
      })
      .catch(() => { });
  }, []);

  // Rank reels each time a fresh list arrives from the server
  useEffect(() => {
    const ranked = rankReels(reels.items);
    // Videos posted on CIVIX: one in every 3 reels near the top
    const mine = civixReels.filter(r => !ranked.some(x => x.id === r.id));
    const out: NewsArticle[] = [];
    let i = 0;
    while (i < ranked.length || mine.length) {
      if (mine.length && out.length % 3 === 1) out.push(mine.shift() as NewsArticle);
      else if (i < ranked.length) out.push(ranked[i++]);
      else out.push(mine.shift() as NewsArticle);
    }
    setRankedReels(out);
    // Then add "more like this" reels for your interests (mixed in from the 4th reel on)
    let alive = true;
    interestReels().then(extra => {
      if (!alive || !extra.length) return;
      setRankedReels(old => {
        const have = new Set(old.map(a => a.id));
        const fresh = rankReels(extra.filter(a => !have.has(a.id))).slice(0, 25);
        if (!fresh.length) return old;
        // Never move the reel you are watching (or the next two): add only after them
        const keep = Math.max(1, reelIndexRef.current + 2);
        const res = old.slice(0, keep);
        const rest = old.slice(keep);
        while (rest.length || fresh.length) {
          if (fresh.length && res.length % 3 === 0) res.push(fresh.shift() as NewsArticle);
          else if (rest.length) res.push(rest.shift() as NewsArticle);
          else res.push(fresh.shift() as NewsArticle);
        }
        return res;
      });
    }).catch(() => { });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reels.items, civixReels]);

  // ✨ Discover photos (fresh every refresh)
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [photosHidden, setPhotosHidden] = useState<Record<string, boolean>>({});
  const loadPhotosFeed = useCallback(async () => {
    try {
      const top = Object.entries(tasteRef.current.topics).filter(([k, v]) => v > 2 && k !== 'Other').sort((x, y) => y[1] - x[1]).slice(0, 2).map(([k]) => k);
      const topics = [...new Set([...selectedInterests, ...top])].join(',');
      const r = await fetch(`${SERVER}/api/photo-feed?n=14&topics=${encodeURIComponent(topics)}`);
      const j = await r.json();
      if (Array.isArray(j.items) && j.items.length) { setPhotos(j.items); setPhotosHidden({}); }
    } catch { }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedInterests.join(',')]);
  useEffect(() => { if (uid !== undefined) loadPhotosFeed(); }, [uid]); // eslint-disable-line react-hooks/exhaustive-deps

  // ✨ CIVIX logo on Home: it plays a little animation each time you come back to Home (at most once every 2 minutes)
  const [logoPlay, setLogoPlay] = useState(0);
  const lastLogoAt = useRef(0);
  const wasActive = useRef(true);
  useEffect(() => {
    const resumed = appActive && !wasActive.current; // came back to the app
    wasActive.current = appActive;
    if (screen !== 'feed' || !appActive) return;
    // plays when the app opens, every time you come back to the app, and when you return to Home after 2 minutes
    if (!resumed && lastLogoAt.current && Date.now() - lastLogoAt.current < 120000) return;
    const first = lastLogoAt.current === 0;
    lastLogoAt.current = Date.now();
    const t = setTimeout(() => setLogoPlay(n => n + 1), first ? 1900 : 400); // first time: after the intro
    return () => clearTimeout(t);
  }, [screen, appActive]);

  // 🧠 Every 4 reels CIVIX re-thinks what you will see NEXT (your mood and taste change while you watch)
  useEffect(() => {
    if (screen !== 'reels' || reelsOverride || reelIndex < 1 || reelIndex % 4 !== 0) return;
    setRankedReels(old => {
      const keep = Math.min(old.length, reelIndexRef.current + 4); // never touch what you see now or the next three
      if (old.length - keep < 6) return old;
      return [...old.slice(0, keep), ...rankReels(old.slice(keep))];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reelIndex]);

  // Track which reel is on screen (and stop the clock when leaving Reels)
  useEffect(() => {
    if (screen === 'reels') noteWatched(reelItems[reelIndex] || null);
    else noteWatched(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, reelIndex, reelItems]);

  // ----- load data -----
  useEffect(() => {
    if (!restoring) loadFeed();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restoring, langKey]);

  useEffect(() => {
    if (!restoring && screen === 'reels' && !reelsOverride) loadReels();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, restoring, reelsWorld, langKey, reelsOverride]);

  useEffect(() => {
    if (!restoring && screen === 'explore' && exploreActive) loadExplore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, restoring, newsFilter, countryFilter, languageFilter, exploreActive]);

  // ----- auto refresh every 5 minutes and when returning to the app -----
  const refreshRef = useRef<() => void>(() => { });
  refreshRef.current = () => {
    const s = screenRef.current;
    if (s === 'feed') loadFeed();
    // Reels are not auto-refreshed, so you never jump back to the start while watching
    if (s === 'explore' && exploreActive) loadExplore();
  };

  useEffect(() => {
    if (restoring) return;
    const timer = setInterval(() => refreshRef.current(), 5 * 60 * 1000);
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') refreshRef.current();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [restoring]);

  // ----- Android back button: goes back to the screen you were on before (like Instagram) -----
  const screenHistory = useRef<Screen[]>([]);
  const goingBack = useRef(false);
  const lastScreen = useRef<Screen>(screen);
  useEffect(() => {
    const prev = lastScreen.current;
    lastScreen.current = screen;
    if (goingBack.current) {
      goingBack.current = false;
      return;
    }
    if (prev !== screen && prev !== 'welcome' && prev !== 'account') {
      screenHistory.current.push(prev);
      if (screenHistory.current.length > 30) screenHistory.current.shift();
    }
  }, [screen]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      // Inner pages first (close a chat, a sub-page, the music player…)
      if (runBackHandlers()) return true;
      if (screen === 'account' && accountReturn) {
        setScreen(accountReturn);
        setAccountReturn(null);
        return true;
      }
      // The previous screen (skipping the one you are on)
      let prev: Screen | undefined;
      while (screenHistory.current.length) {
        const s2 = screenHistory.current.pop() as Screen;
        if (s2 !== screen) {
          prev = s2;
          break;
        }
      }
      if (screen === 'reels' && reelsOverride) setReelsOverride(null);
      if (prev) {
        goingBack.current = true;
        setScreen(prev);
        return true;
      }
      if (screen !== 'feed' && screen !== 'welcome') {
        goingBack.current = true;
        setScreen('feed');
        return true;
      }
      return false; // on Home with nothing before: leave CIVIX
    });
    return () => sub.remove();
  }, [screen, reelsOverride, accountReturn]);

  // ----- Reels: which video is on screen -----
  const onViewable = useRef(({ viewableItems }: { viewableItems: any[] }) => {
    if (viewableItems.length > 0 && viewableItems[0].index != null) {
      setReelIndex(viewableItems[0].index);
    }
  }).current;
  // Load the pictures of the next reels early, so swiping feels instant
  useEffect(() => {
    if (screen !== 'reels' || prefs.dataSaver) return;
    reelItems.slice(reelIndex + 1, reelIndex + 7).forEach(a => {
      const u = a.imageUrl || a.thumbUrl;
      if (u) Image.prefetch(u).catch(() => { });
    });
  }, [screen, reelIndex, reelItems, prefs.dataSaver]);
  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 55 }).current;

  // ----- actions -----
  const toggleInterest = (item: string) =>
    setSelectedInterests(old => old.includes(item) ? old.filter(v => v !== item) : [...old, item]);

  const toggleLanguage = (code: string) =>
    setSelectedLanguages(old => old.includes(code) ? old.filter(v => v !== code) : [...old, code]);

  const toggleLike = useCallback((id: string) => {
    setLikedPosts(old => {
      const liking = !old.includes(id);
      const reel = rankedRef.current.find(a => a.id === id);
      if (reel) {
        learn(reel, liking ? 5 : -5); // likes count a lot
        if (liking) moodEventsRef.current = [...moodEventsRef.current.slice(-30), { cat: reel.category, title: reel.title, source: reel.source, secs: 8, liked: true }];
        saveTaste();
      }
      return liking ? [...old, id] : old.filter(item => item !== id);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Open something from 🔖 Saved
  const [savedRecipe, setSavedRecipe] = useState<any>(null);
  useEffect(() => {
    if (uid) loadSaved(true);
  }, [uid]);
  const savedItemsNow = useSavedItems();
  // 🎥 from the music player: watch the song as a video
  musicStore.onVideo = (songs, i) => openReelsList(songs as any, i, '🎵 Songs');
  // 🩺 Status
  const [appStatus, setAppStatus] = useState<any>(null);
  const loadStatus = () => {
    fetch(`${SERVER}/api/status`).then(r => r.json()).then(setAppStatus).catch(() => setAppStatus({ checked: new Date().toISOString(), notice: '', services: [{ key: 'server', name: 'CIVIX server', ok: false, note: 'Cannot reach the CIVIX server (check your internet)' }] }));
  };
  useEffect(() => {
    if (screen === 'status') loadStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);
  // 🪪 My CIVIX card (QR code that opens my public profile)
  const [cardOpen, setCardOpen] = useState(false);
  // A chat is open: full screen (no bottom bar), like WhatsApp
  const [chatFull, setChatFull] = useState(false);
  const openSavedItem = (i: SavedItem) => {
    const d = i.data || {};
    if (i.kind === 'recipe') return setSavedRecipe(d.id ? d : null);
    if (i.kind === 'song') return openReelsList([d as NewsArticle], 0, '🔖 Saved songs');
    if (i.kind === 'reel' && d.videoUrl) return openReelsList([d as NewsArticle], 0, '🔖 Saved');
    if (i.kind === 'article' && d.link) return openArticle(d as NewsArticle);
    if (i.kind === 'post') {
      supabase.from('posts').select(POST_FIELDS).eq('id', i.ref).maybeSingle().then(({ data }) => {
        if (data) openPost(data as any);
        else showToast('This post was deleted');
      });
    }
  };

  const toggleSave = useCallback((article: NewsArticle) => {
    setSavedArticles(old => {
      const on = !old.some(a => a.id === article.id);
      // Also keep it in 🔖 Saved & folders (part24.sql), so it is on all your phones
      setTimeout(() => {
        setSavedItem({ kind: article.videoUrl ? 'reel' : 'article', ref: article.id, title: article.title, image: article.imageUrl || null, data: { ...article, description: (article.description || '').slice(0, 400) } }, on).catch(() => { });
      }, 0);
      if (!on) {
        showToast('Removed from saved');
        return old.filter(a => a.id !== article.id);
      }
      showToast('Saved 🔖 · Profile → Saved');
      return [article, ...old].slice(0, 200);
    });
  }, [showToast]);

  const shareArticle = useCallback((article: NewsArticle) => {
    Share.share({ message: `${article.title}\n\nShared from CIVIX: ${article.link}` }).catch(() => { });
  }, []);

  const failReel = useCallback((id: string) => {
    setFailedIds(old => (old[id] ? old : { ...old, [id]: true }));
  }, []);

  const openArticle = useCallback((article: NewsArticle) => {
    setArticleFrom(screenRef.current === 'article' ? 'feed' : screenRef.current);
    setSelectedArticle(article);
    setArticleWebError(false);
    setScreen('article');
  }, []);

  const keyOf = useCallback((item: NewsArticle) => item.id, []);

  const renderStory = useCallback(
    ({ item }: { item: NewsArticle }) => (
      <StoryCard
        article={item}
        liked={likedSet.has(item.id)}
        saved={savedIds.has(item.id)}
        onOpen={openArticle}
        onLike={toggleLike}
        onSave={toggleSave}
        onShare={shareArticle}
      />
    ),
    [likedSet, savedIds, openArticle, toggleLike, toggleSave, shareArticle]
  );

  const renderRow = useCallback(
    ({ item }: { item: NewsArticle }) => <CompactRow article={item} onOpen={openArticle} />,
    [openArticle]
  );

  const renderReel = useCallback(
    ({ item, index }: { item: NewsArticle; index: number }) => (
      <ReelPage
        article={item}
        active={index === reelIndex}
        // Load ahead only the next 1–2 videos: loading 3 at once made the one you watch stutter
        preload={index === reelIndex + 1}
        next={index === reelIndex + 1}
        appActive={appActive && screen === 'reels'}
        height={reelH}
        liked={likedSet.has(item.id)}
        muted={muted}
        onLike={toggleLike}
        onShare={shareArticle}
        onFail={failReel}
        onNotInterested={notInterested}
        onToggleMute={toggleMute}
        followed={following.includes(sourceKey(item.source))}
        reason={reelReason(item)}
        onFollow={toggleFollow}
        onOpenCreator={openCreatorOf}
        reposted={myReposts.has(item.id)}
        saved={savedIds.has(item.id)}
        bump={reelBump}
        onAction={reelAction}
      />
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [reelIndex, reelH, likedSet, muted, appActive, screen, toggleLike, shareArticle, failReel, notInterested, toggleMute, following, myReposts, savedIds, reelBump, reelAction, prefs.dataSaver, selectedInterests, reelsOverride]
  );

  // "Why am I seeing this?" – a short honest reason for each reel
  const reelReason = (a: NewsArticle) => {
    if (reelsOverride) return '';
    if (following.includes(sourceKey(a.source))) return 'From a creator you follow';
    const cat = a.category || topicOfWords(a.title);
    if (selectedInterests.includes(cat)) return `Because you picked ${cat}`;
    if ((tasteRef.current.topics[cat] || 0) >= 5) return `Because you watch ${cat}`;
    if (moodBoost(inferMood(moodEventsRef.current, fastSkipsRef.current), a) >= 6) return 'Picked for your mood right now';
    return '';
  };

  const openExternal = async (url: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('Link error', 'The link could not be opened.');
    }
  };

  const chooseMedia = async () => {
    const p = await pickMedia('gallery');
    if (p) setPicked(p);
  };

  const takePhoto = async () => {
    const p = await pickMedia('camera');
    if (p) setPicked(p);
  };

  // Share a post with everyone on CIVIX
  const publishPost = async (asStory = false) => {
    if (!uid) return needAccount();
    if (!picked) {
      Alert.alert('Choose a photo or video first');
      return;
    }
    if (asStory) {
      setStoryDraft(picked); // open the story editor first
      return;
    }
    setPublishing(true);
    try {
      const url = await uploadMedia(picked, uid);
      const { error } = asStory
        ? await supabase.from('stories').insert({ media_url: url, media_type: picked.type })
        : await supabase.from('posts').insert({
          media_url: url,
          media_type: picked.type,
          caption: caption.trim() || null,
          topic: postTopic || null,
          ...(postCircleId ? { circle_id: postCircleId } : {}),
          ...(postRemix ? { remix_of: postRemix } : {}),
          ...(postMusic
            ? { music: { id: postMusic.id, title: postMusic.title.slice(0, 80), artist: postMusic.artist.slice(0, 60), artwork: postMusic.artwork, stream: postMusic.stream, link: postMusic.link, clip: postMusic.clip, start: postMusic.start || 0, len: postMusic.len || 0 } }
            : {}),
        });
      if (error) throw new Error(error.message);
      setPicked(null);
      setCaption('');
      setPostTopic('');
      setPostCircleId(null);
      setPostMusic(null);
      setPostRemix(null);
      stopMusic();
      showToast(asStory ? 'Added to your story ✓' : 'Posted ✓');
      await loadSocial();
      setScreen('feed');
    } catch (e: any) {
      Alert.alert('Could not share', e?.message || 'Please check your internet and try again.');
    } finally {
      setPublishing(false);
    }
  };

  const deletePost = (id: string) => {
    Alert.alert('Delete this post?', 'This removes it from this device.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => setUserPosts(old => old.filter(p => p.id !== id)) },
    ]);
  };

  // Create the real CIVIX account (or sign in), then save the @username and name
  const finishSetup = async () => {
    const clean = username.trim().toLowerCase().replace(/[^a-z0-9._]/g, '');
    const mail = email.trim().toLowerCase();
    const already = (await supabase.auth.getSession()).data.session;
    if (already && clean && /^[a-z0-9._]{3,20}$/.test(clean)) {
      // Already signed in (for example in Messages): just save the profile
    } else if (!/^\S+@\S+\.\S+$/.test(mail) && !(authMode === 'signin' && /^@?[a-z0-9._]{3,20}$/.test(mail))) {
      Alert.alert('Check your email', authMode === 'signin' ? 'Enter your email or @username.' : 'Enter a valid email address.');
      return;
    }
    if (already) {
      // signed in already, nothing more to check
    } else if (authMode === 'signup') {
      if (!/^[a-z0-9._]{3,20}$/.test(clean)) {
        Alert.alert('Pick a username', 'Use 3–20 small letters, numbers, dots or underscores.');
        return;
      }
      if (!passwordOk(password)) {
        Alert.alert('Make your password stronger', 'Use at least 8 characters with a capital letter, a small letter, a number and a symbol.');
        return;
      }
    } else if (!password) {
      Alert.alert('Enter your password');
      return;
    }

    setAuthBusy(true);
    try {
      let userId: string | undefined = (await supabase.auth.getSession()).data.session?.user?.id;
      if (!userId) {
        if (authMode === 'signup') {
          const { data, error } = await supabase.auth.signUp({ email: mail, password });
          if (error) {
            if (/already registered|already exists/i.test(error.message)) {
              setAuthMode('signin');
              Alert.alert('You already have an account', 'Sign in with your password.');
            } else {
              Alert.alert('Could not create your account', error.message);
            }
            return;
          }
          if (!data.session) {
            AsyncStorage.setItem('civix_signup_private', wantPrivate ? '1' : '0').catch(() => { });
            Alert.alert('Check your email', 'Open the link we sent you, then sign in here.');
            setAuthMode('signin');
            return;
          }
          userId = data.session.user.id;
        } else {
          const r = await signInWithLogin(mail, password);
          if (r.error || !r.userId) {
            Alert.alert('Could not sign in', r.error || 'Check your email and password.');
            return;
          }
          userId = r.userId;
        }
      }

      // Save @username and name online
      const { data: prof } = await supabase.from('profiles').select('id, username, display_name').eq('id', userId).maybeSingle();
      const current = prof as Profile | null;
      const wantName = clean || current?.username || '';
      if (wantName && /^[a-z0-9._]{3,20}$/.test(wantName) && (wantName !== current?.username || (displayName.trim() && displayName.trim() !== current?.display_name))) {
        const up = await supabase
          .from('profiles')
          .update({ username: wantName, display_name: displayName.trim().slice(0, 50) || current?.display_name || null })
          .eq('id', userId);
        if (up.error) {
          if ((up.error as any).code === '23505') Alert.alert('Username taken', `@${wantName} is already used. Try another one.`);
          else Alert.alert('Could not save your profile', up.error.message);
          return;
        }
      }
      // Private or public, as chosen when creating the account
      try {
        const saved = await AsyncStorage.getItem('civix_signup_private');
        const choice = authMode === 'signup' ? wantPrivate : saved === '1' ? true : saved === '0' ? false : null;
        if (choice !== null) {
          await supabase.from('profiles').update({ is_private: choice }).eq('id', userId);
          AsyncStorage.removeItem('civix_signup_private').catch(() => { });
        }
      } catch { }
      if (wantName) setUsername(wantName);
      else if (current?.username) setUsername(current.username);
      if (!displayName && current?.display_name) setDisplayName(current.display_name);
      setEmail(mail);
      setPassword('');
      loadMyProfile();
      const back = accountReturn;
      setAccountReturn(null);
      showToast(authMode === 'signup' ? 'Welcome to CIVIX 🎉' : 'Signed in ✓');
      setScreen(back || 'feed');
    } catch (e: any) {
      Alert.alert('Something went wrong', e?.message || 'Please check your internet and try again.');
    } finally {
      setAuthBusy(false);
    }
  };

  const skipAccount = () => {
    setPassword('');
    if (!username) setUsername('');
    const back = accountReturn;
    setAccountReturn(null);
    setScreen(back || 'feed');
  };

  const resetLocalSession = () => {
    Alert.alert(
      'Reset this device?',
      'This clears your CIVIX profile, saved stories and local posts from this phone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            await AsyncStorage.removeItem(STORAGE_KEY);
            await AsyncStorage.removeItem(REELS_KEY);
            await forgetThisPhone();
            await supabase.auth.signOut();
            setFollowing([]);
            setOnboarded(false);
            tasteRef.current = { topics: {}, sources: {}, seen: [] };
            setAge('');
            setUsername('');
            setEmail('');
            setDisplayName('');
            setBio('');
            setSelectedInterests([]);
            setSelectedLanguages(['en']);
            setUserPosts([]);
            setLikedPosts([]);
            setSavedArticles([]);
            setScreen('welcome');
          },
        },
      ]
    );
  };

  // 📦 Download everything CIVIX keeps about you (chats are end-to-end encrypted, so they are not in it)
  const exportMyData = async () => {
    if (!uid) return needAccount();
    showToast('Collecting your data…');
    try {
      const q = async (p: any) => { try { const r = await p; return r.data ?? null; } catch { return null; } };
      const [prof, posts, followers, followingRows, saved] = await Promise.all([
        q(supabase.from('profiles').select('*').eq('id', uid).maybeSingle()),
        q(supabase.from('posts').select('id, caption, topic, media_type, media_url, created_at, like_count, comment_count').eq('user_id', uid).order('created_at', { ascending: false }).limit(1000)),
        q(supabase.from('follows').select('follower_id, status, created_at').eq('following_id', uid).limit(2000)),
        q(supabase.from('follows').select('following_id, status, created_at').eq('follower_id', uid).limit(2000)),
        q(supabase.from('saved_items').select('*').eq('user_id', uid).limit(2000)),
      ]);
      const out = {
        exportedAt: new Date().toISOString(),
        note: 'Your CIVIX data. Chats and calls are end-to-end encrypted, so CIVIX cannot read them and they are not included.',
        profile: prof, posts, followers, following: followingRows, saved,
        reelsTaste: tasteRef.current.topics,
      };
      await Share.share({ title: 'My CIVIX data', message: JSON.stringify(out, null, 2) });
    } catch {
      showToast('Could not collect your data. Try again.');
    }
  };

  // 📞 Phones (Xiaomi / Redmi / Poco, Samsung ...) block ringing, pop-ups and lock-screen calls unless you allow them
  const showCallHelp = () => {
    setSheet({
      title: '📞 Make calls ring like WhatsApp',
      sub: [
        'Open CIVIX settings and check:',
        '1. Notifications → "Incoming calls (ringing)": ON, with sound and pop-up',
        '2. Notifications → allow full-screen / lock-screen notifications',
        '3. Battery → "No restrictions" (Unrestricted)',
        '4. Xiaomi / Redmi / Poco: Other permissions → "Display pop-up windows while running in the background" and "Show on lock screen": Allow, and turn Autostart ON',
        '5. Do Not Disturb: OFF',
      ].join('\n'),
      options: [
        { label: 'Open CIVIX settings', icon: 'settings-outline', onPress: () => { Linking.openSettings().catch(() => { }); } },
        { label: 'Send me a test call', icon: 'call-outline', onPress: async () => { const err = await testNotifications('call'); if (err) Alert.alert('Not ready', err); else showToast('Now close CIVIX and wait 10 seconds'); } },
      ],
    });
  };

  // 📊 Your week on CIVIX
  const showWeeklyRecap = async () => {
    const since = new Date(Date.now() - 7 * 86400000).toISOString();
    let posts = 0, likes = 0, comments = 0;
    let newFollowers: number | null = null;
    if (uid) {
      try {
        const { data } = await supabase.from('posts').select('like_count, comment_count').eq('user_id', uid).gte('created_at', since);
        ((data as any[]) || []).forEach(p => { posts += 1; likes += p.like_count || 0; comments += p.comment_count || 0; });
      } catch { }
      try {
        const { count } = await supabase.from('follows').select('follower_id', { count: 'exact', head: true }).eq('following_id', uid).eq('status', 'accepted').gte('created_at', since);
        if (typeof count === 'number') newFollowers = count;
      } catch { }
    }
    const t = tasteRef.current;
    const top = Object.entries(t.topics).filter(([k, v]) => v > 0 && k !== 'Other').sort((x, y) => y[1] - x[1]).slice(0, 3).map(([k]) => k);
    const lines = [
      uid ? `📝 ${posts} post${posts === 1 ? '' : 's'} this week` : '',
      uid ? `❤️ ${likes} likes · 💬 ${comments} comments on them` : '',
      newFollowers !== null ? `👥 ${newFollowers} new follower${newFollowers === 1 ? '' : 's'}` : '',
      `🎬 ${t.seen.length} reels watched so far`,
      top.length ? `🔥 You love: ${top.join(', ')}` : 'Watch some reels and CIVIX will learn what you love.',
    ].filter(Boolean);
    setSheet({ title: '📊 Your week on CIVIX', sub: lines.join('\n'), options: [{ label: 'Nice 👍', icon: 'checkmark-circle-outline', onPress: () => { } }] });
  };

  const resetReelsTaste = () => {
    Alert.alert('Reset your Reels?', 'CIVIX will forget what you watched and start learning again.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reset',
        onPress: () => {
          tasteRef.current = { topics: {}, sources: {}, seen: [] };
          saveTaste();
          showToast('Reels reset');
        },
      },
    ]);
  };

  // ----- Account needed (post, like, comment, follow) -----
  const needAccount = useCallback(() => {
    Alert.alert('Create your CIVIX account', 'Sign up or sign in to post, like, comment, follow and message.', [
      { text: 'Not now', style: 'cancel' },
      {
        text: 'Continue',
        onPress: () => {
          setAccountReturn(screenRef.current);
          setAuthMode('signup');
          setScreen('account');
        },
      },
    ]);
  }, []);

  // ----- Follow creators (saved on this phone, used by Reels) -----
  const toggleFollow = useCallback((name: string) => {
    const k = sourceKey(name);
    const on = !followingRef.current.includes(k);
    setFollowing(old => (on ? [...old.filter(x => x !== k), k] : old.filter(x => x !== k)));
    showToast(on ? `Following ${name}` : `Unfollowed ${name}`);
  }, [showToast]);

  // ----- Open profiles -----
  const openPerson = useCallback((ref: PersonRef) => {
    setSelectedPerson(ref);
    setPersonFrom(screenRef.current === 'person' ? 'explore' : screenRef.current);
    setScreen('person');
  }, []);

  const openUser = useCallback((p: Profile) => {
    if (p.id !== uid) {
      const A = affRef.current;
      A.a[p.id] = Math.min(20, (A.a[p.id] || 0) + 1);
      AsyncStorage.setItem('civix_aff', JSON.stringify(A)).catch(() => { });
      notePerson(p.id, 'profile');
    }
    if (p.id === uid) {
      setScreen('profile');
      return;
    }
    openPerson({ type: 'user', user: p });
  }, [uid, openPerson]);

  const openCreatorOf = useCallback((a: NewsArticle) => {
    if (a.provider && a.provider !== 'youtube' && a.provider !== 'pixabay' && !a.civixUser) {
      if (a.link) Linking.openURL(a.link).catch(() => { });
      return;
    }
    if (a.civixUser) {
      openPerson({ type: 'user', user: a.civixUser });
      return;
    }
    openPerson({
      type: 'creator',
      creator: {
        id: sourceKey(a.source), name: a.source, kind: isNewsReel(a) ? 'news' : 'creator',
        category: a.category, language: a.language, country: a.country, channelId: a.channelId, reels: 0, stories: 0,
      },
    });
  }, [openPerson]);

  const openReelsList = useCallback((items: NewsArticle[], index: number, title: string) => {
    reelsBackRef.current = screenRef.current === 'reels' ? reelsBackRef.current : screenRef.current;
    setReelsOverride({ items, start: index, title });
    setReelIndex(index);
    setScreen('reels');
  }, []);

  useEffect(() => {
    if (!uid) return;
    supabase.from('profiles').select('show_last_seen, show_read').eq('id', uid).maybeSingle().then(({ data }) => {
      if (data) setChatPriv({ last: (data as any).show_last_seen !== false, read: (data as any).show_read !== false });
    }, () => { });
    // Tell friends you are active (only shown if you allow it)
    const tick = () => { if (appActive) supabase.rpc('touch_seen').then(() => { }, () => { }); };
    tick();
    const t = setInterval(tick, 2 * 60 * 1000);
    return () => clearInterval(t);
  }, [uid, appActive]);
  const setChatPrivacy = async (key: 'last' | 'read', v: boolean) => {
    if (!uid) return;
    setChatPriv(old => ({ ...old, [key]: v }));
    const { error } = await supabase.from('profiles').update(key === 'last' ? { show_last_seen: v } : { show_read: v }).eq('id', uid);
    if (error) {
      setChatPriv(old => ({ ...old, [key]: !v }));
      Alert.alert('Not saved', /show_/.test(error.message) ? 'Please ask the CIVIX admin to run part9.sql.' : error.message);
    }
  };

  // "What's new" poster after each update
  const whatsNew = useWhatsNew(!restoring, !onboarded && !uid);
  // 📖 The CIVIX guide: once for everyone (after the What's new poster), any time from Settings
  const tour = useTour(!restoring && !!uid && screen === 'feed' && !whatsNew.show);
  const [securityOpen, setSecurityOpen] = useState(false);

  const cameFromHub = useRef(false);
  const openMore = useCallback((start = 'menu') => {
    cameFromHub.current = screenRef.current === 'hub';
    setMoreStart(start);
    setScreen('more');
  }, []);

  // Your highlights (profile)
  useEffect(() => {
    if (uid && screen === 'profile') loadHighlights(uid).then(setMyHighlights).catch(() => { });
  }, [uid, screen]);

  // Profile links: civix://u/<name> or https://…/u/<name> open that profile
  useEffect(() => {
    const handle = async (url: string | null) => {
      const m = url && /\/u\/([a-z0-9._]{3,20})/i.exec(url);
      if (!m) return;
      const { data } = await supabase.from('profiles').select(PROFILE_FIELDS).eq('username', m[1].toLowerCase()).maybeSingle();
      if (data) openUser(data as Profile);
    };
    Linking.getInitialURL().then(u => handle(u ?? null)).catch(() => { });
    const sub = Linking.addEventListener('url', e => handle(e.url));
    return () => sub.remove();
  }, [openUser]);

  // Continue watching: remember the last reel you watched
  useEffect(() => {
    AsyncStorage.getItem('civix_last_reel').then(v => v && setLastReel(JSON.parse(v))).catch(() => { });
  }, []);
  useEffect(() => {
    if (screen !== 'reels' || reelsOverride) return;
    const a = reelItems[reelIndex];
    if (!a || (a.videoUrl || '').startsWith('file')) return;
    const t = setTimeout(() => {
      AsyncStorage.setItem('civix_last_reel', JSON.stringify(liteReel(a))).catch(() => { });
    }, 4000);
    return () => clearTimeout(t);
  }, [screen, reelIndex, reelItems, reelsOverride]);

  // Screen-time reminder after every hour of reels
  const reelMinutes = useRef(0);
  useEffect(() => {
    if (screen !== 'reels' || !appActive || !prefs.screenTime) return;
    const t = setInterval(() => {
      reelMinutes.current += 1;
      if (reelMinutes.current % 60 === 0) {
        const h = reelMinutes.current / 60;
        Alert.alert('Time for a break? 🌿', `You've watched reels for ${h} hour${h > 1 ? 's' : ''}. Stretch, drink some water, and come back later!`, [
          { text: 'Keep watching', style: 'cancel' },
          { text: 'Take a break', onPress: () => setScreen('feed') },
        ]);
      }
    }, 60 * 1000);
    return () => clearInterval(t);
  }, [screen, appActive, prefs.screenTime]);

  // Cleared notifications on the phone → clear the dot inside CIVIX too
  const shownBefore = useRef(0);
  useEffect(() => {
    let N: any = null;
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      N = require('expo-notifications');
    } catch { }
    if (!N?.getPresentedNotificationsAsync) return;
    const sub = AppState.addEventListener('change', async st => {
      try {
        const list = await N.getPresentedNotificationsAsync();
        if (st !== 'active') {
          shownBefore.current = list.length;
          return;
        }
        if (list.length === 0 && shownBefore.current > 0) setActivityUnread(0);
        shownBefore.current = list.length;
      } catch { }
    });
    return () => sub.remove();
  }, []);

  const openDraft = useCallback((d: Draft) => {
    setPicked({ uri: d.uri, type: d.type } as Picked);
    setCaption(d.caption);
    setScreen('create');
  }, []);

  const openHub = useCallback((q = '') => {
    setHubQuery(q);
    setHubFrom(screenRef.current === 'hub' ? 'feed' : screenRef.current);
    setScreen('hub');
  }, []);

  // Search: also find videos on YouTube (creators, cartoons, anything) and play them as reels
  useEffect(() => {
    const q = query.trim();
    if (screen !== 'explore' || q.length < 2) {
      setVideoResults([]);
      return;
    }
    let alive = true;
    const t = setTimeout(async () => {
      setVideoLoading(true);
      try {
        const r = await fetch(`${SERVER}/api/video-search?q=${encodeURIComponent(q)}`);
        const j = await r.json();
        if (alive) setVideoResults(Array.isArray(j.items) ? j.items : []);
      } catch {
        if (alive) setVideoResults([]);
      } finally {
        if (alive) setVideoLoading(false);
      }
    }, 700);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [query, screen]);

  const loadReposts = useCallback(async () => {
    if (!uid) {
      setMyReposts(new Set());
      setRepostFeed([]);
      setMyRepostList([]);
      return;
    }
    const mine = await supabase.from('reposts').select('reel_id, reel').eq('user_id', uid).order('created_at', { ascending: false }).limit(200);
    const rows = (mine.data as any[]) || [];
    setMyReposts(new Set(rows.map(r => r.reel_id)));
    setMyRepostList(rows.map(r => r.reel));
    const f = await supabase.from('follows').select('following_id').eq('follower_id', uid).eq('status', 'accepted').limit(500);
    const ids = ((f.data as any[]) || []).map(r => r.following_id);
    if (!ids.length) return setRepostFeed([]);
    const r = await supabase
      .from('reposts')
      .select('reel, created_at, profiles!reposts_user_id_fkey(username)')
      .in('user_id', ids)
      .order('created_at', { ascending: false })
      .limit(30);
    const seen = new Set<string>();
    setRepostFeed(
      ((r.data as any[]) || [])
        .map(x => ({ user: (Array.isArray(x.profiles) ? x.profiles[0] : x.profiles)?.username || 'civix.user', reel: x.reel as ReelLite }))
        .filter(x => x.reel && !seen.has(x.reel.id) && !!seen.add(x.reel.id))
    );
  }, [uid]);
  useEffect(() => {
    loadReposts().catch(() => { });
  }, [loadReposts]);

  const toggleRepost = useCallback(async (a: NewsArticle) => {
    if (!uid) return needAccount();
    const on = !myReposts.has(a.id);
    setMyReposts(old => {
      const n = new Set(old);
      if (on) n.add(a.id); else n.delete(a.id);
      return n;
    });
    const { error } = on
      ? await supabase.from('reposts').insert({ reel_id: a.id, reel: liteReel(a) })
      : await supabase.from('reposts').delete().eq('user_id', uid).eq('reel_id', a.id);
    if (error) {
      showToast(error.message.includes('reposts') ? 'Ask the admin to run part8.sql' : 'Could not repost');
      loadReposts().catch(() => { });
      return;
    }
    if (on) {
      learn(a, 4);
      saveTaste();
    }
    showToast(on ? 'Reposted 🔁 Your followers will see it' : 'Repost removed');
    loadReposts().catch(() => { });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, myReposts, needAccount, showToast, loadReposts]);

  const reelToStory = useCallback(async (a: NewsArticle) => {
    if (!uid) return needAccount();
    const pic = a.imageUrl || a.thumbUrl;
    if (!pic) {
      Alert.alert('Not possible', 'This reel has no picture to show in a story.');
      return;
    }
    const { error } = await supabase.from('stories').insert({ media_url: pic, media_type: 'image', overlay: { reel: liteReel(a) } });
    if (error) {
      Alert.alert('Could not add to story', error.message);
      return;
    }
    showToast('Added to your story ✓');
    loadStories().then(setStories).catch(() => { });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, needAccount, showToast]);

  const downloadReel = useCallback(async (a: NewsArticle) => {
    if (a.videoType !== 'file' || !a.videoUrl) {
      Alert.alert('Download not allowed', 'YouTube, Vimeo and Dailymotion do not allow downloads. You can Save it or Send it instead.');
      return;
    }
    showToast('Downloading…');
    const err = await saveToGallery(a.videoUrl);
    if (err) Alert.alert('Not saved', err);
    else showToast('Saved to your gallery ✓');
  }, [showToast]);

  const startRemix = useCallback(async (a: NewsArticle) => {
    if (!uid) return needAccount();
    Alert.alert('Remix this reel', 'Record your reaction. It will show next to the original reel.', [
      { text: 'Cancel', style: 'cancel' },
      ...(['camera', 'gallery'] as const).map(from => ({
        text: from === 'camera' ? 'Record now' : 'Choose a video',
        onPress: async () => {
          const p = await pickMedia(from);
          if (!p) return;
          setPicked(p);
          setPostRemix(liteReel(a));
          if (!caption) setCaption(`Remix of ${a.source} 🔁`);
          setScreen('create');
        },
      })),
    ]);
  }, [uid, needAccount, caption]);

  const onReelAction = useCallback((kind: ReelActionKind, a: NewsArticle) => {
    if (kind === 'comment') {
      setCommentReel(a);
      return;
    }
    if (kind === 'repost') {
      toggleRepost(a);
      return;
    }
    if (kind === 'send') {
      if (!uid) return needAccount();
      setSendReel(a);
      return;
    }
    if (kind === 'save') {
      const was = savedIds.has(a.id);
      toggleSave(a);
      if (!was) {
        learn(a, 3);
        saveTaste();
      }
      return;
    }
    setSheet({
      title: a.source || 'Reel',
      sub: a.title ? a.title.slice(0, 80) : undefined,
      options: [
        { label: savedIds.has(a.id) ? 'Remove from saved' : 'Save (watch later)', icon: savedIds.has(a.id) ? 'bookmark' : 'bookmark-outline', onPress: () => reelActionRef.current('save', a) },
        { label: 'Share to your story', icon: 'add-circle-outline', onPress: () => reelToStory(a) },
        { label: 'Remix (react to it)', icon: 'git-compare-outline', onPress: () => startRemix(a) },
        { label: 'Download to gallery', icon: 'download-outline', onPress: () => downloadReel(a) },
        { label: 'Share outside CIVIX', icon: 'share-social-outline', onPress: () => shareArticle(a) },
        { label: 'Dislike – show less like this', icon: 'thumbs-down-outline', onPress: () => notInterested(a) },
        { label: `Hide ${a.source || 'this creator'}`, icon: 'eye-off-outline', onPress: () => hideReelsFrom(a) },
        ...(a.category ? [{ label: `Mute topic: ${a.category}`, icon: 'volume-mute-outline' as const, onPress: () => muteReelTopic(a) }] : []),
        { label: 'Tune my Reels taste', icon: 'options-outline', onPress: () => setTasteOpen(true) },
      ],
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, needAccount, toggleRepost, toggleSave, savedIds, reelToStory, startRemix, downloadReel, shareArticle, notInterested]);

  reelActionRef.current = onReelAction;

  const offlineMenu = async () => {
    const have = await getOfflineReels();
    setSheet({
      title: 'Offline reels',
      sub: `${have.length} saved. Watch them without internet. Only CIVIX video files can be saved (not YouTube). Best on Wi-Fi.`,
      options: [
        ...(have.length ? [{ label: `Watch offline reels (${have.length})`, icon: 'play-circle-outline' as const, onPress: () => openReelsList(have as NewsArticle[], 0, 'Offline reels') }] : []),
        {
          label: 'Download 20 reels now',
          icon: 'cloud-download-outline' as const,
          onPress: async () => {
            const pool = [...rankedRef.current, ...civixReels];
            setOfflineBusy('Starting…');
            const n = await downloadOfflineReels(pool, (d, t) => setOfflineBusy(`Downloading ${d}/${t}…`));
            setOfflineBusy('');
            showToast(n ? `Saved ${n} reels for offline ✓` : 'No new video files to save right now. Open Reels first, then try again.');
          },
        },
        ...(have.length ? [{ label: 'Delete offline reels', icon: 'trash-outline' as const, danger: true, onPress: () => clearOfflineReels().then(() => showToast('Offline reels deleted')) }] : []),
      ],
    });
  };

  const openPost = useCallback((p: PostRow) => {
    learnPost(p, 1.5);
    noteInterest(p, 'open');
    setEditPostOnOpen(false);
    setSelectedPost(p);
    setPostFrom(screenRef.current === 'post' ? 'feed' : screenRef.current);
    setScreen('post');
  }, []);

  const sendPostToChat = useCallback((post: PostRow) => {
    if (!uid) return needAccount();
    noteInterest(post, 'share');
    supabase.rpc('count_share', { post: post.id }).then(() => { });
    const author = Array.isArray(post.profiles) ? post.profiles[0] : post.profiles;
    const uname = author?.username || 'civix.user';
    setSendReel({
      id: `post-${post.id}`,
      title: post.caption || `@${uname}'s post`,
      description: post.caption || '',
      source: `@${uname}`,
      link: `https://civix-app-seven.vercel.app/p/${post.id}`,
      publishedAt: post.created_at,
      imageUrl: post.media_type === 'image' ? post.media_url : undefined,
      videoUrl: post.media_type === 'video' ? post.media_url : undefined,
      videoType: post.media_type === 'video' ? 'file' : undefined,
      provider: 'civix',
      category: post.topic || undefined,
    } as NewsArticle);
  }, [uid, needAccount]);

  // A reel card or shared post in a chat, story or remix opens here
  useEffect(() => {
    setReelOpener((r: ReelLite) => {
      if (r.id?.startsWith('post-')) {
        const pid = r.id.slice(5);
        supabase.from('posts').select(POST_FIELDS).eq('id', pid).maybeSingle().then(({ data }) => {
          if (data) openPost(data as PostRow);
          else openReelsList([r as NewsArticle], 0, r.source || 'Post');
        });
        return;
      }
      openReelsList([r as NewsArticle], 0, r.source || 'Reel');
    });
    return () => setReelOpener(null);
  }, [openReelsList, openPost]);

  // ----- Online: my profile, posts, stories -----
  const loadMyProfile = useCallback(async () => {
    if (!uid) {
      setMyProfile(null);
      return;
    }
    const { data } = await supabase.from('profiles').select(PROFILE_FIELDS).eq('id', uid).maybeSingle();
    if (data) {
      const p = data as Profile;
      setMyProfile(p);
      if (p.username) setUsername(p.username);
      if (p.display_name) setDisplayName(d => d || (p.display_name as string));
      if (p.bio) setBio(b => b || (p.bio as string));
    }
  }, [uid]);

  // ----- Posts you have already seen go down after a refresh (new ones first) -----
  // id -> when you saw it. Posts you saw most recently go to the very bottom.
  // id -> [last time you saw it, how many times you saw it]
  const seenPosts = useRef<Map<string, [number, number]>>(new Map());
  const [freshCount, setFreshCount] = useState(-1); // where "You're all caught up" goes
  const [hiddenSeen, setHiddenSeen] = useState<Set<string>>(new Set()); // posts you already saw: not shown on For you
  const feedListRef = useRef<any>(null);
  const reelsListRef = useRef<any>(null);
  const exploreInputRef = useRef<any>(null);
  const profileScrollRef = useRef<any>(null);
  // New posts first (newest first). Then the ones you already saw: seen fewer times first,
  // so a post you keep seeing goes further and further down.
  const likedRef = useRef<Set<string>>(new Set());
  // Home: "For you" (smart order) or "Following" (only people you follow, newest first)
  const [feedMode, setFeedModeState] = useState<'foryou' | 'following'>('foryou');
  const [civixFollowing, setCivixFollowing] = useState<Set<string>>(new Set());
  useEffect(() => {
    AsyncStorage.getItem('civix_feed_mode').then(v => v === 'following' && setFeedModeState('following')).catch(() => { });
  }, []);
  const setFeedMode = (m: 'foryou' | 'following') => {
    setFeedModeState(m);
    AsyncStorage.setItem('civix_feed_mode', m).catch(() => { });
    feedListRef.current?.scrollToOffset({ offset: 0, animated: false });
  };
  const openHubTab = (tab: string) => {
    AsyncStorage.setItem('civix_hub_tab', tab).catch(() => { }).finally(() => openHub(''));
  };
  // CIVIX feed algorithm (like Instagram):
  //  1) posts you have NOT seen come first, best first
  //  2) "best" = people you follow + people whose posts you like + likes/comments/shares + newness
  //  3) posts you already saw go below "You're all caught up" – the more often you saw one, the lower it goes
  // 🧠 What CIVIX learns about you (saved on this phone): people and topics you like / open
  const affRef = useRef<{ a: Record<string, number>; t: Record<string, number>; day: number }>({ a: {}, t: {}, day: 0 });
  // Posts that were put on the first screen (counted even if the "seen" signal never came)
  const imprPosts = useRef<Map<string, [number, number]>>(new Map());
  const orderPosts = (list: PostRow[]) => {
    const seen = seenPosts.current;
    const impr = imprPosts.current;
    const A = affRef.current;
    const now = Date.now();
    const shownN = (id: string) => impr.get(id)?.[1] || 0;
    const touch = (id: string) => Math.max(seen.get(id)?.[0] || 0, impr.get(id)?.[0] || 0);
    const times = (id: string) => (seen.get(id)?.[1] || 0) + shownN(id) * 0.5;
    // Who you like: authors of posts you liked
    const fan: Record<string, number> = {};
    list.forEach(p => { if (likedRef.current.has(p.id)) fan[p.user_id] = (fan[p.user_id] || 0) + 1; });
    const score = (p: PostRow, i: number) => {
      const hours = (now - new Date(p.created_at).getTime()) / 3600000;
      let n = -i * 0.25; // the order from the server already puts people you follow first
      n += Math.min(6, (fan[p.user_id] || 0) * 1.5);
      n += Math.max(-3, Math.min(8, A.a[p.user_id] || 0)) * 0.8; // people you like / open
      if (p.topic) n += Math.max(-3, Math.min(8, A.t[p.topic] || 0)) * 0.6; // topics you like
      n += interestScore(p); // local feed learning: creators, captions, hashtags, photos/videos
      n += Math.log1p((p.like_count || 0) + 2 * (p.comment_count || 0) + 3 * (p.share_count || 0)) * 1.4;
      n += Math.max(0, 6 - hours / 8); // new posts get a boost for about 2 days
      n -= shownN(p.id) * 1.2; // already put in front of you
      n += Math.random() * 1.2; // a little surprise, so it never looks the same twice
      if (p.user_id === uid && hours < 3) n += 8; // your own new post shows at the top for a while
      return n;
    };
    const scored = list.map((p, i) => ({ p, n: score(p, i) }));
    const isOld = (id: string) => seen.has(id) || shownN(id) >= 3;
    const fresh = scored.filter(x => !isOld(x.p.id)).sort((a, b) => b.n - a.n).map(x => x.p);
    // Posts you already saw: seen fewer times first, then the one you looked at the LONGEST ago.
    // The post you saw last always goes to the bottom, so the list keeps turning round.
    const old = scored
      .filter(x => isOld(x.p.id))
      .sort((a, b) => times(a.p.id) - times(b.p.id) || touch(a.p.id) - touch(b.p.id) || b.p.created_at.localeCompare(a.p.created_at))
      .map(x => x.p);
    // The post that was on top last time never stays on top
    const rot = (arr: PostRow[]) => {
      if (arr.length > 1 && arr[0].id === lastTopRef.current) {
        const k = Math.min(3, arr.length - 1);
        return [...arr.slice(1, k + 1), arr[0], ...arr.slice(k + 1)];
      }
      return arr;
    };
    const fresh2 = rot(mixAuthors(fresh));
    const old2 = fresh.length ? mixAuthors(old) : rot(mixAuthors(old));
    // Posts you already saw (or that were put in front of you twice) are hidden from For you after a refresh
    const hide = list.filter(p => seen.has(p.id) || shownN(p.id) >= 2).map(p => p.id);
    return { fresh: fresh2, old: old2, all: [...fresh2, ...old2], hide };
  };
  const learnPost = (p: PostRow | null | undefined, pts: number) => {
    if (!p) return;
    const A = affRef.current;
    const clamp = (v: number) => Math.max(-6, Math.min(20, v));
    if (p.user_id) A.a[p.user_id] = clamp((A.a[p.user_id] || 0) + pts);
    if (p.topic) A.t[p.topic] = clamp((A.t[p.topic] || 0) + pts * 0.7);
    A.day = Math.floor(Date.now() / 86400000);
    AsyncStorage.setItem('civix_aff', JSON.stringify(A)).catch(() => { });
  };
  const seenSave = useRef<any>(null);
  const lastTopRef = useRef<string>('');
  // The "seen" list must be ready BEFORE the feed is sorted
  const seenReady = useRef<Promise<void> | null>(null);
  if (!seenReady.current) {
    seenReady.current = Promise.all([AsyncStorage.getItem('civix_seen_posts'), AsyncStorage.getItem('civix_last_top'), AsyncStorage.getItem('civix_impr'), AsyncStorage.getItem('civix_aff'), loadInterest()])
      .then(([v, top, im, af]) => {
        lastTopRef.current = top || '';
        try {
          if (im) {
            imprPosts.current = new Map(Object.entries(JSON.parse(im)).map(([k, t]) => [k, [Number((t as any)[0]) || 0, Number((t as any)[1]) || 1] as [number, number]]));
          }
        } catch { }
        try {
          if (af) {
            const j = JSON.parse(af);
            const A = { a: j.a || {}, t: j.t || {}, day: j.day || 0 };
            // forget a little every day (3 %), so your taste can change
            const today = Math.floor(Date.now() / 86400000);
            const f = Math.pow(0.97, Math.max(0, Math.min(60, today - (A.day || today))));
            Object.keys(A.a).forEach(k => { A.a[k] *= f; });
            Object.keys(A.t).forEach(k => { A.t[k] *= f; });
            A.day = today;
            affRef.current = A;
          }
        } catch { }
        if (!v) return;
        const j = JSON.parse(v);
        // (older versions saved a plain list)
        seenPosts.current = new Map(
          Array.isArray(j)
            ? j.map((id: string, i: number) => [id, [i, 1]] as [string, [number, number]])
            : Object.entries(j).map(([k, t]) => [k, Array.isArray(t) ? [Number(t[0]), Number(t[1]) || 1] : [Number(t), 1]] as [string, [number, number]]),
        );
      })
      .catch(() => { });
  }
  const onFeedViewable = useRef(({ viewableItems, changed }: { viewableItems: Array<{ item: any; isViewable?: boolean }>; changed?: Array<{ item: any; isViewable?: boolean }> }) => {
    let added = false;
    let firstVideo: string | null = null;
    (changed || []).forEach(c => {
      const p: PostRow | undefined = c.item?.k === 'post' ? c.item.post : undefined;
      if (!p?.id) return;
      if (c.isViewable) viewStart(p.id);
      else viewEnd(p);
    });
    viewableItems.forEach(v => {
      const p: PostRow | undefined = v.item?.k === 'post' ? v.item.post : undefined;
      const id = p?.id || null;
      if (id) {
        if (!firstVideo && p?.media_type === 'video') firstVideo = id;
        // Seeing it again later counts again, so it goes further down
        const was = seenPosts.current.get(id);
        const now = Date.now();
        if (was && now - was[0] < 2 * 60 * 1000) return;
        seenPosts.current.delete(id);
        seenPosts.current.set(id, [now, (was?.[1] || 0) + 1]);
        added = true;
      }
    });
    setActiveFeedPostId(prev => (prev === firstVideo ? prev : firstVideo));
    if (!added) return;
    if (seenSave.current) clearTimeout(seenSave.current);
    seenSave.current = setTimeout(() => {
      AsyncStorage.setItem('civix_seen_posts', JSON.stringify(Object.fromEntries([...seenPosts.current.entries()].slice(-600)))).catch(() => { });
    }, 1500);
  }).current;
  // A post counts as "seen" when it fills a third of the screen for 0.7 s (tall photos count too)
  const feedViewConfig = useRef({ viewAreaCoveragePercentThreshold: 25, minimumViewTime: 500 }).current;

  // Show the last posts and stories from the phone right away, while the internet loads new ones
  useEffect(() => {
    AsyncStorage.getItem(SOCIAL_CACHE_KEY)
      .then(raw => {
        if (!raw) return;
        const c = JSON.parse(raw);
        const now = Date.now();
        if (Array.isArray(c.posts)) setHiddenSeen(old => (old.size ? old : new Set(orderPosts(c.posts).hide)));
        setPosts(old => (old.length ? old : Array.isArray(c.posts) ? orderPosts(c.posts).all : []));
        setStories(old =>
          old.length
            ? old
            : (Array.isArray(c.stories) ? c.stories : [])
              .map((g: StoryGroup) => ({ ...g, stories: g.stories.filter(st => new Date(st.expires_at).getTime() > now) }))
              .filter((g: StoryGroup) => g.stories.length)
        );
      })
      .catch(() => { });
  }, []);

  const loadSocial = useCallback(async () => {
    setPostsLoading(true);
    setNewPosts(false);
    try {
      const [{ posts: list, liked, following: fol }, groups, savedIds2, act] = await Promise.all([
        loadFeedPosts(uid),
        loadStories(),
        uid ? loadSavedIds(uid) : Promise.resolve(new Set<string>()),
        uid ? countUnreadActivity(uid) : Promise.resolve(0),
      ]);
      // New (not yet seen) posts first, then the ones you already saw
      // Even when you have seen everything, the posts you saw last move to the bottom
      likedRef.current = liked;
      setCivixFollowing(fol);
      await seenReady.current;
      const ranked = orderPosts(list);
      // remember which post is on top now (next time it will not be on top again if you already saw it)
      if (ranked.all[0]) {
        lastTopRef.current = ranked.all[0].id;
        AsyncStorage.setItem('civix_last_top', ranked.all[0].id).catch(() => { });
      }
      // The first posts you are shown now count as "shown": next refresh they go down and others come up
      const stamp = Date.now();
      ranked.all.slice(0, 3).forEach(p => {
        const was = imprPosts.current.get(p.id);
        if (was && stamp - was[0] < 20000) return;
        imprPosts.current.delete(p.id);
        imprPosts.current.set(p.id, [stamp, (was?.[1] || 0) + 1]);
      });
      AsyncStorage.setItem('civix_impr', JSON.stringify(Object.fromEntries([...imprPosts.current.entries()].slice(-400)))).catch(() => { });
      setPosts(ranked.all);
      setFreshCount(ranked.old.length ? ranked.fresh.length : -1);
      setHiddenSeen(new Set(ranked.hide));
      setLikedOnline(liked);
      setStories(groups);
      AsyncStorage.setItem(SOCIAL_CACHE_KEY, JSON.stringify({ posts: list.slice(0, 30), stories: groups.slice(0, 30) })).catch(() => { });
      setSavedOnline(savedIds2);
      setActivityUnread(act);
    } catch (e) {
      console.warn('Could not load posts:', e);
    } finally {
      setPostsLoading(false);
    }
  }, [uid]);
  const loadSocialRef = useRef(loadSocial);
  loadSocialRef.current = loadSocial;

  const loadMine = useCallback(async () => {
    if (!uid) {
      setMyPosts([]);
      setMyCounts({ followers: 0, following: 0, posts: 0 });
      return;
    }
    const [list, counts] = await Promise.all([loadUserPosts(uid), followCounts(uid)]);
    setMyPosts(list);
    setMyCounts(counts);
  }, [uid]);

  useEffect(() => {
    if (uid === undefined) return;
    loadMyProfile();
    loadSocial();
    if (uid) registerForNotifications();
  }, [uid, loadMyProfile, loadSocial]);

  useEffect(() => {
    if (screen === 'profile') loadMine();
  }, [screen, loadMine]);

  // New posts and stories from other people appear live
  useEffect(() => {
    const ch = supabase
      .channel('feed-live')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'posts' }, (payload: any) => {
        if (payload?.new?.user_id !== uid) setNewPosts(true);
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'stories' }, () => {
        loadStories().then(setStories).catch(() => { });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [uid]);

  // Stories you have already seen (grey ring)
  useEffect(() => {
    AsyncStorage.getItem(SEEN_STORIES_KEY)
      .then(raw => raw && setSeenStories(new Set(JSON.parse(raw))))
      .catch(() => { });
  }, []);
  const markStorySeen = useCallback((id: string) => {
    setSeenStories(old => {
      if (old.has(id)) return old;
      const next = new Set(old);
      next.add(id);
      AsyncStorage.setItem(SEEN_STORIES_KEY, JSON.stringify([...next].slice(-500))).catch(() => { });
      return next;
    });
  }, []);

  const addStory = () => {
    if (!uid) return needAccount();
    setSheet({
      title: 'Add to your story',
      sub: 'Your story disappears after 24 hours.',
      options: [
        { label: 'Camera', icon: 'camera' as const, onPress: () => uploadStory('camera') },
        { label: 'Gallery', icon: 'images' as const, onPress: () => uploadStory('gallery') },
      ],
    });
  };

  // Pick a photo / video, then open the story editor (filters, text, stickers, drawing)
  const uploadStory = async (from: 'camera' | 'gallery') => {
    const p = await pickMedia(from);
    if (!p || !uid) return;
    setStoryDraft(p);
  };

  const shareStory = async (overlay: StoryOverlayData | null) => {
    const closeOnly = await new Promise<boolean | null>(resolve =>
      Alert.alert('Share your story with', undefined, [
        { text: 'Everyone', onPress: () => resolve(false) },
        { text: '💚 Close friends', onPress: () => resolve(true) },
      ], { cancelable: true, onDismiss: () => resolve(null) })
    );
    if (closeOnly === null) return;
    const p = storyDraft;
    if (!p || !uid) return;
    setStoryUploading(true);
    try {
      const url = await uploadMedia(p, uid);
      const { error } = await supabase.from('stories').insert({ media_url: url, media_type: p.type, ...(overlay ? { overlay } : {}), ...(closeOnly ? { close_only: true } : {}) });
      if (error) throw new Error(error.message);
      setStoryDraft(null);
      setPicked(null);
      showToast('Added to your story ✓');
      setStories(await loadStories());
    } catch (e: any) {
      Alert.alert('Could not add your story', e?.message || 'Please try again.');
    } finally {
      setStoryUploading(false);
    }
  };

  const toggleOnlineLike = useCallback(async (post: PostRow) => {
    if (!uid) return needAccount();
    const on = !likedOnline.has(post.id);
    learnPost(post, on ? 4 : -4);
    noteInterest(post, on ? 'like' : 'unlike');
    setLikedOnline(old => {
      const n = new Set(old);
      if (on) n.add(post.id);
      else n.delete(post.id);
      return n;
    });
    setPosts(old => old.map(p => (p.id === post.id ? { ...p, like_count: Math.max(0, p.like_count + (on ? 1 : -1)) } : p)));
    const { error } = await setLike(post.id, on);
    if (error && !/duplicate/i.test(error.message)) showToast('Could not like, try again');
  }, [uid, likedOnline, needAccount, showToast]);

  const removePost = useCallback((p: PostRow) => {
    Alert.alert('Delete this post?', 'It will be removed for everyone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteOnlinePost(p);
            setPosts(old => old.filter(x => x.id !== p.id));
            setMyPosts(old => old.filter(x => x.id !== p.id));
            showToast('Post deleted');
          } catch (e: any) {
            Alert.alert('Could not delete', e?.message || 'Please try again.');
          }
        },
      },
    ]);
  }, [showToast]);

  // ----- Messages: unread badge + a small alert when a message arrives -----
  const loadUnread = useCallback(async () => {
    if (!uid) {
      setUnread(0);
      return;
    }
    const { data } = await supabase
      .from('conversation_members')
      .select('last_read_at, conversations(last_message_at)')
      .eq('user_id', uid);
    const n = ((data as any[]) || []).filter(r => {
      const c = Array.isArray(r.conversations) ? r.conversations[0] : r.conversations;
      return c?.last_message_at && new Date(c.last_message_at).getTime() > new Date(r.last_read_at).getTime() + 1000;
    }).length;
    setUnread(n);
  }, [uid]);
  const loadUnreadRef = useRef(loadUnread);
  loadUnreadRef.current = loadUnread;

  useEffect(() => {
    loadUnread();
  }, [loadUnread, screen]);

  useEffect(() => {
    if (!uid) return;
    const ch = supabase
      .channel(`alerts-${uid}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, async (payload: any) => {
        const m = payload?.new;
        if (!m || m.sender_id === uid) return;
        loadUnreadRef.current();
        markDelivered(m.conversation_id);
        const { data: who } = await supabase.from('profiles').select('username').eq('id', m.sender_id).maybeSingle();
        // A real phone notification (message + 🔒 badge + Reply) from any screen in CIVIX,
        // except when you are reading that chat right now
        if (await showMessageNotification(m.conversation_id, m.id, `@${(who as any)?.username || 'someone'}`)) return;
        if (screenRef.current !== 'inbox') {
          const data = who;
          // Encrypted messages are unlocked here on the phone, so the alert shows the real text
          let text = String(m.body || '');
          if (m.cipher && !m.media_type) {
            try {
              if (await loadLocalKeys(uid)) text = unlockText(m.cipher, uid) || text;
            } catch { }
          }
          showToast(`💬 @${(data as any)?.username || 'someone'}: ${text.slice(0, 40)}`);
        }
      })
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [uid, showToast]);

  // A notification asked to open a post or a profile: do it as soon as you're signed in
  const [pendingOpen, setPendingOpen] = useState<{ kind: string; ref: string } | null>(null);
  useEffect(() => {
    if (!pendingOpen || !uid) return;
    const { kind, ref } = pendingOpen;
    setPendingOpen(null);
    (async () => {
      try {
        if (kind === 'message') {
          // Open that chat directly (find its name first)
          const { data: c } = await supabase.from('conversations').select('title, is_group').eq('id', ref).maybeSingle();
          let title = String((c as any)?.title || '');
          if (!(c as any)?.is_group) {
            const { data: m } = await supabase.from('conversation_members').select('user_id, profiles(username)').eq('conversation_id', ref).neq('user_id', uid).limit(1);
            const u = (m as any[])?.[0]?.profiles?.username;
            if (u) title = `@${u}`;
          }
          setInboxStartWith(`#chat:${ref}:${(c as any)?.is_group ? 'g' : 'd'}:${title || 'Chat'}`);
          return setScreen('inbox');
        }
        if (kind === 'follow') {
          const { data } = await supabase.from('profiles').select(PROFILE_FIELDS).eq('id', ref).maybeSingle();
          if (data) return openUser(data as Profile);
        } else {
          const { data } = await supabase.from('posts').select(POST_FIELDS).eq('id', ref).maybeSingle();
          if (data) return openPost(data as PostRow);
        }
      } catch { }
      setScreen('activity');
    })();
  }, [pendingOpen, uid, openPost, openUser]);

  // Tapping a notification opens the right place
  useEffect(() => onNotificationTap(d => {
    if (d.type === 'message') {
      // From the new message notification: open that chat directly
      if (d.ref && (d as any).chat) setInboxStartWith(String((d as any).chat));
      else if (d.ref) return setPendingOpen({ kind: 'message', ref: String(d.ref) });
      setScreen('inbox');
    }
    // Likes / comments open THAT post, a follow opens THAT person's profile
    if ((d.type === 'like' || d.type === 'comment' || d.type === 'follow') && d.ref) setPendingOpen({ kind: d.type, ref: String(d.ref) });
    else if (d.type === 'like' || d.type === 'comment' || d.type === 'follow' || d.type === 'story_like') setScreen('activity');
    // Daily CIVIX notifications (goals / news / quiz / your day)
    if (d.type === 'daily') {
      const open = String((d as any).open || 'hub');
      const art = (d as any).article;
      if (open === 'todo' || open === 'quiz') openMore(open);
      else if (open === 'activity') setScreen('activity');
      // Today's news: open THAT news story
      else if (open === 'news' && art && art.link) openArticle({ ...art, id: String(art.id || art.link) } as NewsArticle);
      else setScreen('hub');
    }
    // 'call': the incoming call screen opens by itself when CIVIX comes to the front
  }), []);

  // New version of CIVIX? Download it and restart (no reinstalling)
  useEffect(() => {
    checkForAppUpdate(() => showToast('Updating CIVIX…'));
    const sub = AppState.addEventListener('change', st => {
      if (st === 'active') checkForAppUpdate(() => showToast('Updating CIVIX…'));
    });
    return () => sub.remove();
  }, [showToast]);

  // ----- Explore: search people -----
  useEffect(() => {
    if (screen !== 'explore' || popular.length) return;
    fetch(`${SERVER}/api/people`)
      .then(r => r.json())
      .then(j => Array.isArray(j.people) && setPopular(j.people.slice(0, 20)))
      .catch(() => { });
  }, [screen, popular.length]);

  useEffect(() => {
    if (screen !== 'explore') return;
    const q = query.trim();
    if (q.length < 2) {
      setPeople([]);
      setCivixUsers([]);
      setPeopleLoading(false);
      return;
    }
    let alive = true;
    setPeopleLoading(true);
    const t = setTimeout(async () => {
      const clean = q.replace(/^@/, '').toLowerCase().replace(/[%_,()*]/g, '');
      const [p, u] = await Promise.allSettled([
        fetch(`${SERVER}/api/people?q=${encodeURIComponent(q.replace(/^@/, ''))}`).then(r => r.json()),
        clean
          ? supabase
            .from('profiles')
            .select('id, username, display_name')
            .or(`username.ilike.%${clean}%,display_name.ilike.%${clean}%`)
            .not('username', 'is', null)
            .limit(8)
          : Promise.resolve({ data: [] as Profile[] }),
      ]);
      if (!alive) return;
      setPeople(p.status === 'fulfilled' && Array.isArray(p.value?.people) ? p.value.people : []);
      setCivixUsers(u.status === 'fulfilled' ? (((u.value as any).data as Profile[]) || []) : []);
      setPeopleLoading(false);
    }, 450);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [query, screen]);

  const clearInboxStart = useCallback(() => setInboxStartWith(null), []);

  // ----- Followers / Following lists -----
  const openFollows = useCallback((user: Profile, mode: 'followers' | 'following', locked: boolean) => {
    setFollowsView({ user, mode, locked, from: screenRef.current });
    setScreen('follows');
  }, []);

  // ----- Tap your picture on Profile -----
  const avatarMenu = () => {
    if (!uid) return needAccount();
    const mineStory = stories.findIndex(g => g.user.id === uid);
    setSheet({
      title: 'Your profile photo',
      options: [
        ...(mineStory >= 0 ? [{ label: 'View your story', icon: 'play-circle' as const, onPress: () => setStoryOpen(mineStory) }] : []),
        { label: 'Add to your story', icon: 'add-circle' as const, onPress: addStory },
        { label: 'Change profile photo', icon: 'person-circle' as const, onPress: changeAvatar },
      ],
    });
  };

  // ----- Load story pictures early (no waiting when you tap a story) -----
  useEffect(() => {
    prefetchImages(
      stories.flatMap(g => [g.user.avatar_url, ...g.stories.slice(0, 2).map(st => (st.media_type === 'image' ? st.media_url : null))])
    );
  }, [stories]);

  // ----- Saved posts -----
  const toggleOnlineSave = useCallback(async (post: PostRow) => {
    if (!uid) return needAccount();
    const on = !savedOnline.has(post.id);
    if (on) noteInterest(post, 'save');
    setSavedOnline(old => {
      const n = new Set(old);
      if (on) n.add(post.id);
      else n.delete(post.id);
      return n;
    });
    showToast(on ? 'Saved 🔖 · Profile → Saved' : 'Removed from saved');
    setSavedItem({ kind: 'post', ref: post.id, title: post.caption || 'Post', image: post.media_type === 'image' ? post.media_url : null }, on).catch(() => { });
    await setSaved(post.id, on, uid);
  }, [uid, savedOnline, needAccount, showToast]);

  useEffect(() => {
    if (screen === 'profile' && profileTab === 'saved' && uid) loadSavedPosts(uid).then(setSavedPostsList).catch(() => { });
  }, [screen, profileTab, uid]);

  // ----- Edit caption, block, hashtags -----
  const editPost = useCallback((p: PostRow) => {
    setEditPostOnOpen(true);
    setSelectedPost(p);
    setPostFrom(screenRef.current === 'post' ? 'feed' : screenRef.current);
    setScreen('post');
  }, []);

  const afterBlock = useCallback((p: Profile) => {
    setPosts(old => old.filter(x => x.user_id !== p.id));
    setStories(old => old.filter(g => g.user.id !== p.id));
    showToast(`Blocked @${p.username || 'user'}`);
    setScreen('feed');
  }, [showToast]);

  const blockFromPost = useCallback((p: Profile) => confirmBlock(p, () => afterBlock(p)), [afterBlock]);

  const openTag = useCallback((tag: string) => {
    setQuery(tag);
    setScreen('explore');
  }, []);

  // ----- Activity badge (live) -----
  useEffect(() => {
    if (!uid) {
      setActivityUnread(0);
      return;
    }
    const ch = supabase
      .channel(`activity-${uid}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'activity', filter: `user_id=eq.${uid}` }, () => {
        if (screenRef.current !== 'activity') setActivityUnread(n => n + 1);
      })
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [uid]);

  // ----- Explore: search CIVIX posts and #hashtags -----
  useEffect(() => {
    if (screen !== 'explore') return;
    const q = query.trim();
    if (q.length < 2) {
      setPostResults([]);
      return;
    }
    let alive = true;
    const t = setTimeout(async () => {
      const clean = q.replace(/[%_,()*]/g, '');
      const [{ data }, ch] = await Promise.all([
        supabase.from('posts').select(POST_FIELDS).ilike('caption', `%${clean}%`).order('created_at', { ascending: false }).limit(30),
        // Channels too (one search for everything)
        supabase.from('channels').select('id, name, handle, about, avatar_url, followers').or(`name.ilike.%${clean}%,handle.ilike.%${clean}%`).limit(8),
      ]);
      if (!alive) return;
      setPostResults(((data as any[]) || []) as PostRow[]);
      setChannelResults(((ch.data as any[]) || []));
    }, 450);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [query, screen]);

  // ----- Profile picture -----
  const changeAvatar = async () => {
    if (!uid) return needAccount();
    const p = await pickMedia('gallery', false);
    if (!p) return;
    setAvatarBusy(true);
    try {
      const url = await uploadMedia(p, uid);
      const { error } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', uid);
      if (error) throw new Error(error.message);
      await loadMyProfile();
      showToast('Profile picture updated ✓');
    } catch (e: any) {
      Alert.alert('Could not change picture', e?.message || 'Please try again.');
    } finally {
      setAvatarBusy(false);
    }
  };

  // ----- Daily notifications on/off (part22.sql) -----
  const [dailyPush, setDailyPush] = useState(true);
  useEffect(() => {
    if (!uid) return;
    supabase.from('profiles').select('daily_push').eq('id', uid).maybeSingle()
      .then(({ data, error }) => { if (!error && data) setDailyPush((data as any).daily_push !== false); });
  }, [uid]);

  // ----- Private account -----
  const setPrivate = async (on: boolean) => {
    if (!uid) return needAccount();
    setMyProfile(p => (p ? { ...p, is_private: on } : p));
    const { error } = await supabase.from('profiles').update({ is_private: on }).eq('id', uid);
    if (error) {
      setMyProfile(p => (p ? { ...p, is_private: !on } : p));
      Alert.alert('Could not change', error.message);
      return;
    }
    showToast(on ? '🔒 Your account is private' : 'Your account is public');
  };

  // ----- Delete account -----
  const deleteAccount = () => {
    if (!uid) return;
    Alert.alert(
      'Delete your CIVIX account?',
      'Your profile, posts, stories, comments, likes and chats will be deleted forever. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete forever',
          style: 'destructive',
          onPress: async () => {
            try {
              // Remove your photos and videos from storage
              const { data: files } = await supabase.storage.from('media').list(uid, { limit: 1000 });
              const paths = ((files as any[]) || []).map(f => `${uid}/${f.name}`);
              if (paths.length) await supabase.storage.from('media').remove(paths);
              await forgetThisPhone();
              const { error } = await supabase.rpc('delete_my_account');
              if (error) throw new Error(error.message);
              await supabase.auth.signOut();
              await AsyncStorage.removeItem(STORAGE_KEY);
              await AsyncStorage.removeItem(REELS_KEY);
              setUsername('');
              setEmail('');
              setDisplayName('');
              setBio('');
              setFollowing([]);
              setOnboarded(false);
              setScreen('welcome');
              Alert.alert('Account deleted', 'Your CIVIX account has been deleted.');
            } catch (e: any) {
              Alert.alert('Could not delete', e?.message || 'Please try again.');
            }
          },
        },
      ]
    );
  };

  const goHome = () => setScreen('feed');

  const renderNav = () => (
    <>
    {screen !== 'reels' && <PodcastMiniBar />}
    <View style={styles.nav}>
      {([
        ['Home', 'home', 'feed'],
        ['Explore', 'search', 'explore'],
        ['Create', 'add-circle', 'create'],
        ['Reels', 'film', 'reels'],
        ['Profile', 'person-circle', 'profile'],
      ] as const).map(([label, icon, destination]) => {
        const active = screen === destination || (destination === 'profile' && screen === 'editProfile');
        return (
          <Pressable
            key={label}
            style={styles.navItem}
            onPress={() => {
              // Tap Home while you are on Home: go to the top and refresh (like Instagram)
              if (destination === 'feed' && screen === 'feed') {
                feedListRef.current?.scrollToOffset({ offset: 0, animated: true });
                loadFeed();
                loadSocial();
                return;
              }
              // Tap Reels while watching Reels: back to the first reel with fresh reels
              if (destination === 'reels' && screen === 'reels' && !reelsOverride) {
                reelsListRef.current?.scrollToOffset({ offset: 0, animated: false });
                loadReels();
                return;
              }
              // Tap Search again: jump into the search box (like Instagram)
              if (destination === 'explore' && screen === 'explore') {
                exploreInputRef.current?.focus();
                return;
              }
              // Tap Profile again: back to the top and refresh
              if (destination === 'profile' && screen === 'profile') {
                profileScrollRef.current?.scrollTo({ y: 0, animated: true });
                loadMine();
                return;
              }
              if (destination === 'reels') setReelsOverride(null);
              setScreen(destination);
            }}
          >
            {destination === 'create' ? (
              <Ionicons name={active ? 'add-circle' : 'add-circle-outline'} size={28} color={active ? '#FFFFFF' : '#E0E0E0'} />
            ) : (
              <>
                <Ionicons
                  name={(active ? icon : `${icon}-outline`) as any}
                  size={24}
                  color={active ? '#FFFFFF' : '#8E8E93'}
                />
                {active ? <View style={styles.navDot} /> : <View style={{ height: 6 }} />}
              </>
            )}
          </Pressable>
        );
      })}
    </View>
    </>
  );

  const inboxButton = () => (
    <Pressable style={styles.iconButton} onPress={() => setScreen('inbox')} hitSlop={6}>
      <GlowIcon name="chatbubble-ellipses-outline" size={23} color={T.text} phase={900} />
      {unread > 0 && (
        <View style={styles.badge}>
          <Text style={{ color: '#FFF', fontSize: 10, fontWeight: '900' }}>{unread > 9 ? '9+' : unread}</Text>
        </View>
      )}
    </Pressable>
  );

  const renderHeader = (title: string, subtitle?: string, back: () => void = goHome) => (
    <View style={{ marginBottom: 20 }}>
      <Pressable onPress={back} hitSlop={10} style={{ alignSelf: 'flex-start', paddingVertical: 4, flexDirection: 'row', alignItems: 'center' }}>
        <Ionicons name="chevron-back" size={22} color={T.accentLight} />
        <Text style={{ color: T.accentLight, fontWeight: '800', fontSize: 15 }}>Back</Text>
      </Pressable>
      <Text style={[styles.heading, { marginTop: 16 }]}>{title}</Text>
      {!!subtitle && <Text style={[styles.subtitle, { marginBottom: 0 }]}>{subtitle}</Text>}
    </View>
  );

  const renderWeb = (article: NewsArticle) => {
    if (Platform.OS === 'web') {
      return React.createElement('iframe' as any, {
        src: article.link,
        title: article.title,
        style: { width: '100%', height: '100%', border: 0, backgroundColor: '#FFFFFF' },
      });
    }
    return (
      <WebView
        source={{ uri: article.link }}
        textZoom={readZoom}
        style={{ flex: 1, backgroundColor: '#FFFFFF' }}
        nestedScrollEnabled
        startInLoadingState
        renderLoading={() => <ActivityIndicator style={{ marginTop: 30 }} color={T.accent} />}
        onError={() => setArticleWebError(true)}
        onHttpError={event => {
          if (event.nativeEvent.statusCode >= 400) setArticleWebError(true);
        }}
        javaScriptEnabled
        domStorageEnabled
      />
    );
  };

  // ============================================================
  // Screens
  // ============================================================

  const renderScreen = () => {
    if (restoring) {
      return (
        <SafeAreaView style={styles.root}>
          <View style={styles.center}>
            <Logo size={38} />
            <ActivityIndicator color={T.accent} size="large" style={{ marginTop: 30 }} />
          </View>
        </SafeAreaView>
      );
    }

    // WELCOME
    if (screen === 'welcome') {
      return (
        <SafeAreaView style={styles.root}>
          <ScrollView contentContainerStyle={[styles.scroll, { flexGrow: 1, justifyContent: 'center' }]}>
            <Logo size={42} />
            <Text style={[styles.heading, { fontSize: 36, textAlign: 'center', marginTop: 30, lineHeight: 44 }]}>
              Your voice.{'\n'}Your world.
            </Text>
            <Text style={[styles.subtitle, { textAlign: 'center' }]}>News, reels and people, all in one place.</Text>

            {([
              ['📰', 'News in your language', 'Stories from around the world, picked for you.'],
              ['▶', 'Reels for everything', 'Creators, music, sports, comedy, travel, news. It learns what you like.'],
              ['💬', 'Message anyone', 'Chat on CIVIX, or reach friends by SMS, WhatsApp or email.'],
            ] as const).map(([icon, title, text]) => (
              <View key={title} style={[styles.card, { flexDirection: 'row', alignItems: 'center' }]}>
                <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: T.accentSoft, alignItems: 'center', justifyContent: 'center', marginRight: 14 }}>
                  <Text style={{ fontSize: 22, color: T.accentLight }}>{icon}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{title}</Text>
                  <Text style={[styles.muted, { marginTop: 2 }]}>{text}</Text>
                </View>
              </View>
            ))}

            <Pressable style={styles.button} onPress={() => setScreen('age')}>
              <Text style={styles.buttonText}>Get started</Text>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
      );
    }

    // AGE
    if (screen === 'age') {
      return (
        <SafeAreaView style={styles.root}>
          <ScrollView contentContainerStyle={styles.scroll}>
            <StepDots step={1} />
            <Text style={styles.heading}>How old are you?</Text>
            <Text style={styles.subtitle}>This helps us keep CIVIX right for you.</Text>
            {['13–15', '16–17', '18+'].map(item => (
              <Pressable
                key={item}
                style={[styles.card, age === item && { borderWidth: 1.5, borderColor: T.accent }, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}
                onPress={() => setAge(item)}
              >
                <Text style={[styles.cardTitle, { fontSize: 17 }]}>{item}</Text>
                <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: age === item ? T.accent : T.border, alignItems: 'center', justifyContent: 'center' }}>
                  {age === item && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: T.accent }} />}
                </View>
              </Pressable>
            ))}
            <Pressable
              style={[styles.button, !age && { opacity: 0.5 }]}
              onPress={() => (age ? setScreen('interests') : Alert.alert('Choose your age group first.'))}
            >
              <Text style={styles.buttonText}>Continue</Text>
            </Pressable>
            <Pressable style={styles.secondaryButton} onPress={() => setScreen('welcome')}>
              <Text style={styles.secondaryText}>Back</Text>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
      );
    }

    // INTERESTS
    if (screen === 'interests') {
      return (
        <SafeAreaView style={styles.root}>
          <ScrollView contentContainerStyle={styles.scroll}>
            {!username && <StepDots step={2} />}
            {!!username && renderHeader('Your topics', undefined, () => setScreen('profile'))}
            <Text style={styles.heading}>What do you love?</Text>
            <Text style={styles.subtitle}>Pick a few. Home and Reels will show these first.</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
              {interests.map(item => {
                const on = selectedInterests.includes(item);
                return (
                  <Pressable
                    key={item}
                    onPress={() => toggleInterest(item)}
                    style={{
                      width: '31.5%', aspectRatio: 1, borderRadius: 18, marginBottom: 10,
                      backgroundColor: on ? TOPIC_COLORS[item] : T.surface,
                      borderWidth: 1, borderColor: on ? TOPIC_COLORS[item] : T.border,
                      alignItems: 'center', justifyContent: 'center',
                    }}
                  >
                    <Text style={{ fontSize: 30 }}>{TOPIC_ICONS[item]}</Text>
                    <Text style={{ color: on ? '#FFF' : T.soft, fontWeight: '800', fontSize: 12, marginTop: 8 }}>{item}</Text>
                    {on && <Text style={{ position: 'absolute', top: 8, right: 10, color: '#FFF', fontWeight: '900' }}>✓</Text>}
                  </Pressable>
                );
              })}
            </View>
            <Pressable
              style={[styles.button, !selectedInterests.length && { opacity: 0.5 }]}
              onPress={() =>
                selectedInterests.length
                  ? setScreen(username ? 'profile' : 'languages')
                  : Alert.alert('Choose at least one topic.')
              }
            >
              <Text style={styles.buttonText}>{username ? 'Save' : `Continue (${selectedInterests.length})`}</Text>
            </Pressable>
            {!username && (
              <Pressable style={styles.secondaryButton} onPress={() => setScreen('age')}>
                <Text style={styles.secondaryText}>Back</Text>
              </Pressable>
            )}
          </ScrollView>
        </SafeAreaView>
      );
    }

    // LANGUAGES
    if (screen === 'languages') {
      return (
        <SafeAreaView style={styles.root}>
          <ScrollView contentContainerStyle={styles.scroll}>
            {!username && <StepDots step={3} />}
            {!!username && renderHeader('Your languages', undefined, () => setScreen('profile'))}
            <Text style={styles.heading}>Which languages?</Text>
            <Text style={styles.subtitle}>Home and Reels will show stories and videos in these languages.</Text>
            <View style={styles.chipGrid}>
              {LANGUAGES.map(([name, code]) => (
                <Pressable
                  key={code}
                  style={[styles.chip, selectedLanguages.includes(code) && styles.chipSelected]}
                  onPress={() => toggleLanguage(code)}
                >
                  <Text style={[styles.chipText, selectedLanguages.includes(code) && styles.chipTextOn]}>
                    {selectedLanguages.includes(code) ? '✓ ' : ''}{name}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Pressable
              style={[styles.button, !selectedLanguages.length && { opacity: 0.5 }]}
              onPress={() =>
                selectedLanguages.length
                  ? setScreen(username ? 'profile' : 'account')
                  : Alert.alert('Choose at least one language.')
              }
            >
              <Text style={styles.buttonText}>{username ? 'Save' : 'Continue'}</Text>
            </Pressable>
            {!username && (
              <Pressable style={styles.secondaryButton} onPress={() => setScreen('interests')}>
                <Text style={styles.secondaryText}>Back</Text>
              </Pressable>
            )}
          </ScrollView>
        </SafeAreaView>
      );
    }

    // ACCOUNT: create your real CIVIX account (or sign in)
    if (screen === 'account') {
      const signup = authMode === 'signup';
      return (
        <SafeAreaView style={styles.root}>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            {accountReturn ? (
              <Pressable onPress={skipAccount} hitSlop={10} style={{ alignSelf: 'flex-start', marginBottom: 10 }}>
                <Ionicons name="close" size={26} color={T.text} />
              </Pressable>
            ) : (
              <StepDots step={4} />
            )}
            <Text style={styles.heading}>{signup ? 'Create your account' : 'Welcome back'}</Text>
            <Text style={styles.subtitle}>
              {signup
                ? 'Your CIVIX account lets you post, add stories, follow people, message and call.'
                : 'Sign in with your email and password.'}
            </Text>
            {signup && (
              <>
                <TextInput
                  style={styles.input}
                  placeholder="Your name"
                  placeholderTextColor="#6E6E73"
                  value={displayName}
                  onChangeText={setDisplayName}
                  maxLength={50}
                />
                <View style={[styles.input, { flexDirection: 'row', alignItems: 'center', paddingVertical: 0 }]}>
                  <Text style={{ color: T.muted, fontSize: 15 }}>@</Text>
                  <TextInput
                    style={{ flex: 1, color: T.text, fontSize: 15, paddingVertical: 15, marginLeft: 2 }}
                    placeholder="username"
                    placeholderTextColor="#6E6E73"
                    value={username}
                    onChangeText={v => setUsername(v.toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 20))}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>
              </>
            )}
            <TextInput
              style={styles.input}
              placeholder={signup ? 'Email' : 'Email or @username'}
              placeholderTextColor="#6E6E73"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <PasswordInput
              value={password}
              onChangeText={setPassword}
              placeholder={signup ? 'Create a strong password' : 'Password'}
              style={{ backgroundColor: T.surface, borderColor: T.border, borderRadius: 14, marginBottom: 12 }}
            />
            {signup && <PasswordChecklist password={password} />}
            {signup && (
              <View style={{ marginBottom: 14 }}>
                <Text style={[styles.settingsText, { marginBottom: 8 }]}>Who can see your posts?</Text>
                {([
                  [true, 'lock-closed', 'Private account', 'Only followers you approve see your posts and stories. (Recommended)'],
                  [false, 'earth', 'Public account', 'Anyone on CIVIX can see your posts and follow you.'],
                ] as const).map(([on, icon, title, sub]) => {
                  const picked = wantPrivate === on;
                  return (
                    <Pressable
                      key={title}
                      onPress={() => setWantPrivate(on)}
                      style={{ flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 14, marginBottom: 8, backgroundColor: T.surface, borderWidth: 1.5, borderColor: picked ? T.accent : T.border }}
                    >
                      <Ionicons name={icon} size={20} color={picked ? T.accentLight : T.soft} style={{ width: 30 }} />
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: T.text, fontWeight: '800', fontSize: 15 }}>{title}</Text>
                        <Text style={[styles.muted, { marginTop: 2 }]}>{sub}</Text>
                      </View>
                      <Ionicons name={picked ? 'radio-button-on' : 'radio-button-off'} size={22} color={picked ? T.accent : T.muted} />
                    </Pressable>
                  );
                })}
                <Text style={[styles.muted, { fontSize: 12 }]}>You can change this any time on your profile.</Text>
              </View>
            )}
            <Pressable style={[styles.button, authBusy && { opacity: 0.6 }]} onPress={authBusy ? undefined : finishSetup}>
              {authBusy ? <ActivityIndicator color="#FFF" /> : <Text style={styles.buttonText}>{signup ? 'Create account' : 'Sign in'}</Text>}
            </Pressable>
            {signup && (
              <Text style={[styles.muted, { fontSize: 12, textAlign: 'center', marginTop: 10 }]}>
                By creating an account you agree to the{' '}
                <Text style={{ color: T.accentLight, fontWeight: '800' }} onPress={() => Linking.openURL(`${SERVER}/terms`).catch(() => { })}>Terms of Use</Text> and{' '}
                <Text style={{ color: T.accentLight, fontWeight: '800' }} onPress={() => Linking.openURL(`${SERVER}/privacy`).catch(() => { })}>Privacy Policy</Text>.
              </Text>
            )}
            <Pressable style={styles.secondaryButton} onPress={() => setAuthMode(signup ? 'signin' : 'signup')}>
              <Text style={styles.secondaryText}>{signup ? 'I already have an account' : 'Create a new account'}</Text>
            </Pressable>
            {!signup && (
              <Pressable onPress={() => setForgotOpen(true)} style={{ alignItems: 'center', paddingTop: 14 }}>
                <Text style={{ color: T.accentLight, fontWeight: '800' }}>Forgot password?</Text>
              </Pressable>
            )}
            <ForgotPassword
              visible={forgotOpen}
              startEmail={email}
              onClose={() => setForgotOpen(false)}
              onDone={e => {
                setEmail(e);
                setPassword('');
                setAuthMode('signin');
              }}
            />
            <Pressable onPress={accountReturn ? skipAccount : () => setScreen('languages')} style={{ alignItems: 'center', padding: 14 }}>
              <Text style={styles.muted}>{accountReturn ? 'Not now' : 'Back'}</Text>
            </Pressable>
            {!accountReturn && (
              <Pressable onPress={skipAccount} style={{ alignItems: 'center', paddingBottom: 10 }}>
                <Text style={[styles.muted, { textDecorationLine: 'underline' }]}>Skip for now (just look around)</Text>
              </Pressable>
            )}
          </ScrollView>
        </SafeAreaView>
      );
    }

    // HOME: stories, posts from people (like Instagram), then news
    if (screen === 'feed') {
      type Row =
        | { k: 'post'; post: PostRow }
        | { k: 'caughtUp' }
        | { k: 'reelsRow' }
        | { k: 'daily' }
        | { k: 'noPosts' }
        | { k: 'disc'; d: PhotoItem }
        | { k: 'discNote'; n: number }
        | { k: 'newsHead' }
        | { k: 'news'; a: NewsArticle };
      const following = feedMode === 'following';
      const activeCircle = circleFilter ? circles.find(c => c.id === circleFilter) || null : null;
      // Circle filter: only posts from members of that circle.
      // Following: everything from the people you follow, newest first.
      // For you: only posts you have NOT seen yet (the ones you saw disappear after a refresh).
      const shownPosts = activeCircle
        ? posts
            .filter(p => ((p as any).circle_id ? (p as any).circle_id === activeCircle.id : p.user_id === uid || activeCircle.members.includes(p.user_id)))
            .sort((a, b) => b.created_at.localeCompare(a.created_at))
        : following
        ? posts.filter(p => civixFollowing.has(p.user_id)).sort((a, b) => b.created_at.localeCompare(a.created_at))
        : posts.filter(p => !hiddenSeen.has(p.id));
      const hiddenCount = following || activeCircle ? 0 : posts.length - shownPosts.length;
      const storyMap = new Map<string, { idx: number; state: 'new' | 'seen' }>();
      stories.forEach((g, idx) => {
        const hasNew = g.stories.some(st => !seenStories.has(st.id));
        storyMap.set(g.user.id, { idx, state: hasNew ? 'new' : 'seen' });
      });
      const discList = photos.filter(d => !photosHidden[d.id]);
      let discUsed = 0;
      const rows: Row[] = [
        ...shownPosts.flatMap((post, i) => {
          const out: Row[] = [];
          // New posts first, then "You're all caught up" + CIVIX Daily.
          // If there is nothing new at all, no big "caught up" sign at the top – just the posts, and Daily after the 3rd one.
          out.push({ k: 'post' as const, post });
          // "Reels for you" strip after the 2nd post (or after the only post), like Instagram
          if (!following && (i === 1 || (shownPosts.length === 1 && i === 0)) && feedReels.length >= 3) out.push({ k: 'reelsRow' as const });
          // With many posts: one Discover photo after every 3rd post
          if (!following && shownPosts.length >= 6 && i % 3 === 2 && discList[discUsed]) out.push({ k: 'disc' as const, d: discList[discUsed++] });
          return out;
        }),
        // Everything else Discover: so refreshing always brings something new, even when friends have posted little
        ...(!following && discList.length > discUsed
          ? [
              ...(shownPosts.length < 6 ? [{ k: 'discNote' as const, n: shownPosts.length }] : []),
              ...discList.slice(discUsed, discUsed + 8).map(d => ({ k: 'disc' as const, d })),
            ]
          : []),
        // After the new posts: "all caught up" (when you have seen some), then CIVIX Daily
        ...(!following && uid ? [...(hiddenCount > 0 ? [{ k: 'caughtUp' as const }] : []), { k: 'daily' as const }] : []),
        ...(following && !shownPosts.length && !postsLoading ? [{ k: 'noPosts' as const }] : []),
        ...(posts.length || postsLoading || hideNoPosts ? [] : [{ k: 'noPosts' as const }]),
        { k: 'newsHead' as const },
        ...homeStories.map(a => ({ k: 'news' as const, a })),
      ];

      const header = (
        <View>
          <StoriesBar
            groups={stories}
            me={uid}
            myProfile={myProfile || (username ? { id: 'me', username, display_name: displayName || null } : null)}
            seen={seenStories}
            uploading={storyUploading}
            onOpen={i => setStoryOpen(i)}
            onAdd={addStory}
          />
          <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: T.border, marginBottom: 8 }} />
          {/* Clean pitch-black top bar: For you · Following · Private Circles · Quick tools */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 10, alignItems: 'center' }}>
            {!!uid && ([['foryou', 'For you'], ['following', 'Following']] as const).map(([k, l]) => {
              const on = !circleFilter && feedMode === k;
              return (
                <Pressable key={k} onPress={() => { setCircleFilter(null); setFeedMode(k); }} style={{ paddingVertical: 7, paddingHorizontal: 15, borderRadius: 999, marginRight: 8, borderWidth: 1, borderColor: on ? '#FFFFFF' : '#222226', backgroundColor: on ? '#FFFFFF' : '#121214' }}>
                  <Text style={{ color: on ? '#000000' : '#D4D4D8', fontWeight: '800', fontSize: 13 }}>{l}</Text>
                </Pressable>
              );
            })}
            {!!uid && (
              <CircleChips
                circles={circles}
                active={circleFilter}
                onPick={id => setCircleFilter(cur => (cur === id ? null : id))}
                onManage={() => setCircleManageOpen(true)}
              />
            )}
            {!!uid && (
              <Pressable onPress={() => setInviteOpen(true)} style={{ paddingVertical: 7, paddingHorizontal: 13, borderRadius: 999, marginLeft: 8, borderWidth: 1, borderColor: '#222226', backgroundColor: '#121214', flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="key-outline" size={14} color="#D4D4D8" />
                <Text style={{ color: '#D4D4D8', fontWeight: '800', fontSize: 13, marginLeft: 5 }}>Code</Text>
              </Pressable>
            )}
            <Pressable onPress={() => { setReelsOverride(null); setScreen('reels'); }} style={{ paddingVertical: 7, paddingHorizontal: 13, borderRadius: 999, marginLeft: uid ? 8 : 0, marginRight: 8, borderWidth: 1, borderColor: '#222226', backgroundColor: '#121214', flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons name="film-outline" size={14} color="#D4D4D8" />
              <Text style={{ color: '#D4D4D8', fontWeight: '800', fontSize: 13, marginLeft: 5 }}>Reels</Text>
            </Pressable>
            <Pressable onPress={() => openHub('')} style={{ paddingVertical: 7, paddingHorizontal: 13, borderRadius: 999, marginRight: 8, borderWidth: 1, borderColor: '#222226', backgroundColor: '#121214', flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons name="compass-outline" size={14} color="#D4D4D8" />
              <Text style={{ color: '#D4D4D8', fontWeight: '800', fontSize: 13, marginLeft: 5 }}>Hub</Text>
            </Pressable>
            <Pressable onPress={() => openMore('play')} style={{ paddingVertical: 7, paddingHorizontal: 13, borderRadius: 999, marginRight: 8, borderWidth: 1, borderColor: '#222226', backgroundColor: '#121214', flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons name="game-controller-outline" size={14} color="#D4D4D8" />
              <Text style={{ color: '#D4D4D8', fontWeight: '800', fontSize: 13, marginLeft: 5 }}>Play</Text>
            </Pressable>
            <Pressable onPress={() => openMore('ai')} style={{ paddingVertical: 7, paddingHorizontal: 13, borderRadius: 999, borderWidth: 1, borderColor: '#222226', backgroundColor: '#121214', flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons name="sparkles-outline" size={14} color="#D4D4D8" />
              <Text style={{ color: '#D4D4D8', fontWeight: '800', fontSize: 13, marginLeft: 5 }}>Ask AI</Text>
            </Pressable>
          </ScrollView>
          {postsLoading && !posts.length && <ActivityIndicator color={T.accent} style={{ margin: 20 }} />}
        </View>
      );

      const newsHead = (
        <View style={{ marginTop: 6 }}>
          {/* Reels reposted by people you follow */}
          {homeTopic === 'For you' && repostFeed.length > 0 && (
            <View style={{ marginBottom: 16 }}>
              <Text style={[styles.sectionTitle, { marginHorizontal: 16 }]}>🔁 Reposted by people you follow</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14 }}>
                {repostFeed.map((x, i) => (
                  <Pressable key={`${x.reel.id}-${i}`} onPress={() => openReelsList(repostFeed.map(y => y.reel as NewsArticle), i, 'Reposts')} style={{ marginRight: 10 }}>
                    <View pointerEvents="none"><ReelCard reel={x.reel} width={130} label={`@${x.user} reposted`} /></View>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Discover photos */}
          {homeTopic === 'For you' && discover.length > 0 && (
            <View style={{ marginBottom: 16 }}>
              <Text style={[styles.sectionTitle, { marginHorizontal: 16 }]}>✨ Discover</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14 }}>
                {discover.slice(0, 24).map((a, i) => <DiscoverCard key={`${a.id}-${i}`} item={a} onOpen={setPhotoOpen} />)}
              </ScrollView>
            </View>
          )}

          {/* Trending */}
          {homeTopic === 'For you' && trending.length > 0 && (
            <View style={{ marginBottom: 16 }}>
              <Text style={[styles.sectionTitle, { marginHorizontal: 16 }]}>🔥 Trending now</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14 }}>
                {trending.map(a => <TrendingCard key={a.id} article={a} onOpen={openArticle} />)}
              </ScrollView>
            </View>
          )}

          <Text style={[styles.sectionTitle, { marginHorizontal: 16, marginBottom: 8 }]}>📰 News for you</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 12 }}>
            {homeTopics.map(t => (
              <Pressable key={t} onPress={() => setHomeTopic(t)} style={[styles.chip, { marginHorizontal: 4 }, homeTopic === t && styles.chipSelected]}>
                <Text style={[styles.chipText, homeTopic === t && styles.chipTextOn]}>{t === 'For you' ? '✨ For you' : `${TOPIC_ICONS[t] || ''} ${t}`}</Text>
              </Pressable>
            ))}
          </ScrollView>

          {!!feed.error && (
            <View style={[styles.card, { marginHorizontal: 14 }]}>
              <Text style={styles.cardDescription}>{feed.error}</Text>
              <Pressable onPress={loadFeed}>
                <Text style={{ color: T.accentLight, fontWeight: '800', marginTop: 12 }}>TRY AGAIN</Text>
              </Pressable>
            </View>
          )}
          {feed.loading && !feed.items.length && (
            <View style={{ padding: 30, alignItems: 'center' }}>
              <ActivityIndicator color={T.accent} />
              <Text style={styles.status}>Loading news… the server may need a minute to wake up.</Text>
            </View>
          )}
        </View>
      );

      const renderRowItem = ({ item }: { item: Row }) => {
        if (item.k === 'disc') {
          return (
            <PhotoCard
              d={item.d}
              onLike={d => {
                // like a Discover photo = CIVIX shows more of that topic
                const A = affRef.current;
                if (d.topic) A.t[d.topic] = Math.min(20, (A.t[d.topic] || 0) + 3);
                AsyncStorage.setItem('civix_aff', JSON.stringify(A)).catch(() => { });
              }}
              onHide={d => setPhotosHidden(o => ({ ...o, [d.id]: true }))}
            />
          );
        }
        if (item.k === 'discNote') {
          return (
            <View style={{ marginHorizontal: 18, marginBottom: 12 }}>
              <Text style={{ color: T.text, fontWeight: '900', fontSize: 17 }}>✨ Discover</Text>
              <Text style={{ color: T.muted, fontSize: 12, marginTop: 2 }}>
                {item.n === 0 ? 'No posts from your people yet.' : `Only ${item.n} post${item.n === 1 ? '' : 's'} from your people so far.`} Here is something new for you. Pull down for more.
              </Text>
            </View>
          );
        }
        if (item.k === 'daily') {
          // ☀️ CIVIX Daily: something good to see even when friends have not posted
          const heads = homeStories.slice(0, 5);
          const now = new Date();
          const greet = now.getHours() < 12 ? 'Good morning' : now.getHours() < 17 ? 'Good afternoon' : 'Good evening';
          return (
            <View style={{ marginHorizontal: 12, marginBottom: 16 }}>
              <View style={{ borderRadius: 18, padding: 16, marginBottom: 12, backgroundColor: '#0E0E10', borderWidth: 1, borderColor: '#1F1F23' }}>
                <Text style={{ color: T.text, fontWeight: '900', fontSize: 19 }}>CIVIX Daily</Text>
                <Text style={{ color: T.muted, marginTop: 2 }}>{greet}{displayName ? `, ${displayName.split(' ')[0]}` : ''} · {now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 12 }}>
                  {([['🎵', 'Music', 'music'], ['🏏', 'Scores', 'sports'], ['🍿', 'Trailers', 'fun'], ['🍳', 'Recipe', 'food'], ['💼', 'Jobs', 'useful']] as const).map(([e, l, tab]) => (
                    <Pressable key={l} onPress={() => openHubTab(tab)} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#161618', borderWidth: 1, borderColor: '#222226', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, marginRight: 8 }}>
                      <Text style={{ fontSize: 14 }}>{e}</Text>
                      <Text style={{ color: '#FFF', fontWeight: '800', marginLeft: 6 }}>{l}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
              {/* Explore everything in CIVIX: Hub, Reels, Arcade, Ask AI & More */}
              <View style={{ flexDirection: 'row', marginBottom: 12 }}>
                <Pressable onPress={() => { setReelsOverride(null); setScreen('reels'); }} style={{ flex: 1, height: 112, borderRadius: 18, overflow: 'hidden', marginRight: 8, backgroundColor: '#0E0E10', borderWidth: 1, borderColor: '#1F1F23' }}>
                  {!!feedReels[0]?.imageUrl && <Image source={{ uri: feedReels[0].imageUrl! }} style={[StyleSheet.absoluteFill, { opacity: 0.45 }]} resizeMode="cover" />}
                  <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.45)' }]} />
                  <View style={{ flex: 1, padding: 12, justifyContent: 'space-between' }}>
                    <Ionicons name="play" size={20} color="#FFF" />
                    <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 16 }}>Reels</Text>
                  </View>
                </Pressable>
                <Pressable onPress={() => openHub('')} style={{ flex: 1, height: 112, borderRadius: 18, overflow: 'hidden', backgroundColor: '#0E0E10', borderWidth: 1, borderColor: '#1F1F23' }}>
                  <View style={{ flex: 1, padding: 12, justifyContent: 'space-between' }}>
                    <Ionicons name="compass" size={20} color="#FFF" />
                    <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 16 }}>CIVIX Hub</Text>
                  </View>
                </Pressable>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                {([
                  ['game-controller', 'Arcade', 'play'],
                  ['sparkles', 'Ask AI', 'ai'],
                  ['people', 'Communities', 'communities'],
                  ['storefront', 'Buy & Sell', 'market'],
                  ['bulb', 'Daily quiz', 'quiz'],
                  ['calendar', 'Events', 'events'],
                  ['diamond', 'Coins', 'coins'],
                  ['grid', 'All', 'menu'],
                ] as const).map(([icon, l, k]) => (
                  <Pressable key={k} onPress={() => openMore(k)} style={{ width: 76, marginRight: 8, alignItems: 'center' }}>
                    <View style={{ width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#121214', borderWidth: 1, borderColor: '#222226' }}>
                      <Ionicons name={icon as any} size={23} color="#FFF" />
                    </View>
                    <Text style={{ color: T.soft, fontSize: 11, marginTop: 5, fontWeight: '700' }} numberOfLines={1}>{l}</Text>
                  </Pressable>
                ))}
              </ScrollView>
              {heads.length > 0 && (
                <View style={{ backgroundColor: '#121214', borderRadius: 18, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#2A2A30' }}>
                  <Text style={{ color: T.text, fontWeight: '900', fontSize: 16, marginBottom: 6 }}>📰 Today in 5</Text>
                  {heads.map((a, i) => (
                    <Pressable key={a.id} onPress={() => openArticle(a)} style={{ flexDirection: 'row', paddingVertical: 8, borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderColor: '#2A2A30' }}>
                      <Text style={{ color: T.accentLight, fontWeight: '900', width: 22 }}>{i + 1}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: T.text, fontWeight: '700' }} numberOfLines={2}>{a.title}</Text>
                        <Text style={{ color: T.muted, fontSize: 11, marginTop: 2 }}>{a.source}{a.publishedAt ? ` · ${timeAgo(a.publishedAt)}` : ''}</Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              )}
              <ThisOrThatCard />
              <WordCard />
            </View>
          );
        }
        if (item.k === 'reelsRow') {
          return (
            <View style={{ paddingVertical: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, marginBottom: 10 }}>
                <Ionicons name="film" size={18} color={T.text} />
                <Text style={{ color: T.text, fontWeight: '900', fontSize: 16, marginLeft: 8, flex: 1 }}>Reels for you</Text>
                <Text onPress={() => setScreen('reels')} style={{ color: T.accentLight, fontWeight: '800' }}>See all</Text>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12 }}>
                {feedReels.map((r, i) => (
                  <Pressable key={r.id} onPress={() => openReelsList(feedReels, i, 'Reels for you')} style={{ width: 118, height: 206, borderRadius: 14, overflow: 'hidden', marginRight: 8, backgroundColor: '#161616' }}>
                    <Image source={{ uri: r.imageUrl! }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                    <View style={[StyleSheet.absoluteFill, { experimental_backgroundImage: 'linear-gradient(180deg, rgba(0,0,0,0) 55%, rgba(0,0,0,0.75))' } as any]} />
                    <Ionicons name="play" size={16} color="#FFF" style={{ position: 'absolute', top: 8, right: 8 }} />
                    <Text numberOfLines={2} style={{ position: 'absolute', left: 8, right: 8, bottom: 8, color: '#FFF', fontSize: 11, fontWeight: '700' }}>{r.title}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          );
        }
        if (item.k === 'caughtUp') {
          return (
            <View style={{ alignItems: 'center', paddingVertical: 22, marginHorizontal: 20, borderTopWidth: 1, borderBottomWidth: 1, borderColor: T.border, marginVertical: 10 }}>
              <View style={[{ width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' }, GR]}>
                <Ionicons name="checkmark" size={30} color="#FFF" />
              </View>
              <Text style={{ color: T.text, fontWeight: '900', fontSize: 17, marginTop: 10 }}>You're all caught up</Text>
              <Text style={[styles.muted, { marginTop: 4, textAlign: 'center' }]}>Posts you have seen are hidden here. Find them in Following or on profiles. Here's something new 👇</Text>
            </View>
          );
        }
        if (item.k === 'post') {
          const sr = storyMap.get(item.post.user_id);
          return (
            <PostCard
              post={item.post}
              liked={likedOnline.has(item.post.id)}
              mine={item.post.user_id === uid}
              onLike={toggleOnlineLike}
              onOpen={openPost}
              onOpenUser={openUser}
              onDelete={removePost}
              saved={savedOnline.has(item.post.id)}
              onSave={toggleOnlineSave}
              onEdit={editPost}
              onBlock={blockFromPost}
              onTag={openTag}
              onSend={sendPostToChat}
              active={screen === 'feed' && appActive && activeFeedPostId === item.post.id}
              muted={feedVideoMuted}
              onToggleMute={() => setFeedVideoMuted(m => !m)}
              storyRing={sr?.state || null}
              onOpenStory={sr ? () => setStoryOpen(sr.idx) : undefined}
            />
          );
        }
        if (item.k === 'noPosts') {
          return (
            <View style={[styles.card, { marginHorizontal: 14, alignItems: 'center', paddingVertical: 22 }]}>
              <Pressable onPress={dismissNoPosts} hitSlop={12} style={{ position: 'absolute', top: 10, right: 10, width: 28, height: 28, borderRadius: 14, backgroundColor: T.surface2, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="close" size={16} color={T.soft} />
              </Pressable>
              <Ionicons name="camera-outline" size={38} color={T.accentLight} />
              <Text style={[styles.cardTitle, { marginTop: 8 }]}>Be the first to post</Text>
              <Text style={[styles.muted, { textAlign: 'center', marginTop: 4 }]}>Share a photo or video. Everyone on CIVIX will see it here.</Text>
              <Pressable style={[styles.button, { paddingHorizontal: 26, marginTop: 12 }]} onPress={() => setScreen('create')}>
                <Text style={styles.buttonText}>Create a post</Text>
              </Pressable>
            </View>
          );
        }
        if (item.k === 'newsHead') return newsHead;
        return (
          <StoryCard
            article={item.a}
            liked={likedSet.has(item.a.id)}
            saved={savedIds.has(item.a.id)}
            onOpen={openArticle}
            onLike={toggleLike}
            onSave={toggleSave}
            onShare={shareArticle}
          />
        );
      };

      return (
        <SafeAreaView style={styles.page}>
          <View style={styles.header}>
            <LogoPulse play={logoPlay} style={styles.headerLogo} dotColor={T.accent} onPress={() => setLogoPlay(n => n + 1)} />
            <View style={{ flexDirection: 'row' }}>
              <Pressable style={styles.iconButton} onPress={() => setScreen('create')} hitSlop={6}>
                <GlowIcon name="add-circle-outline" size={23} color={T.text} phase={0} />
              </Pressable>
              <Pressable style={styles.iconButton} onPress={() => openHub('')} hitSlop={6}>
                <GlowIcon name="compass-outline" size={22} color={T.text} phase={220} />
              </Pressable>
              <Pressable
                style={styles.iconButton}
                onPress={() => {
                  if (!uid) return needAccount();
                  setActivityUnread(0);
                  setScreen('activity');
                }}
                hitSlop={6}
              >
                <GlowIcon name="heart-outline" size={22} color={T.text} phase={450} />
                {activityUnread > 0 && (
                  <View style={styles.badge}>
                    <Text style={{ color: '#FFF', fontSize: 10, fontWeight: '900' }}>{activityUnread > 9 ? '9+' : activityUnread}</Text>
                  </View>
                )}
              </Pressable>
              {inboxButton()}
            </View>
          </View>

          {newPosts && (
            <Pressable onPress={loadSocial} style={[{ position: 'absolute', top: TOP_PAD + 66, alignSelf: 'center', zIndex: 10, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 7, flexDirection: 'row', alignItems: 'center' }, GR]}>
              <Ionicons name="arrow-up" size={15} color="#FFF" />
              <Text style={{ color: '#FFF', fontWeight: '800', marginLeft: 4 }}>New posts</Text>
            </Pressable>
          )}

          <FlatList
            ref={feedListRef}
            data={rows}
            keyExtractor={(r, i) => (r.k === 'post' ? `p-${r.post.id}` : r.k === 'news' ? `n-${r.a.id}` : `${r.k}-${i}`)}
            renderItem={renderRowItem}
            onViewableItemsChanged={onFeedViewable}
            viewabilityConfig={feedViewConfig}
            extraData={`${likedPosts.length}-${savedArticles.length}-${likedOnline.size}-${savedOnline.size}-${homeTopic}-${uid}-${feedMode}-${circleFilter}-${circles.length}-${activeFeedPostId}-${feedVideoMuted}-${stories.length}`}
            initialNumToRender={4}
            maxToRenderPerBatch={4}
            windowSize={7}
            refreshControl={
              <RefreshControl
                refreshing={(feed.loading && feed.items.length > 0) || (postsLoading && posts.length > 0)}
                onRefresh={() => {
                  setLogoPlay(n => n + 1);
                  loadPhotosFeed();
                  loadFeed();
                  loadSocial();
                  loadDiscover();
                }}
                tintColor={T.accent}
              />
            }
            ListHeaderComponent={header}
            ListFooterComponent={
              // Never a dead end: more reels picked for you, then a button to keep watching
              moreReels.length >= 4 ? (
                <View style={{ paddingHorizontal: 12, paddingTop: 10, paddingBottom: 30 }}>
                  <Text style={{ color: T.text, fontWeight: '900', fontSize: 17, marginBottom: 10 }}>✨ More for you</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
                    {moreReels.map((r, i) => (
                      <Pressable key={r.id} onPress={() => openReelsList(moreReels, i, 'More for you')} style={{ width: '49%', aspectRatio: 0.62, borderRadius: 14, overflow: 'hidden', marginBottom: 8, backgroundColor: '#161616' }}>
                        <Image source={{ uri: r.imageUrl! }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                        <View style={[StyleSheet.absoluteFill, { experimental_backgroundImage: 'linear-gradient(180deg, rgba(0,0,0,0) 55%, rgba(0,0,0,0.8))' } as any]} />
                        <Text numberOfLines={2} style={{ position: 'absolute', left: 8, right: 8, bottom: 8, color: '#FFF', fontSize: 12, fontWeight: '700' }}>{r.title}</Text>
                      </Pressable>
                    ))}
                  </View>
                  <Pressable onPress={() => { setReelsOverride(null); setScreen('reels'); }} style={[styles.button, { marginTop: 8 }]}>
                    <Text style={styles.buttonText}>Keep watching in Reels ›</Text>
                  </Pressable>
                </View>
              ) : <View style={{ height: 20 }} />
            }
          />
          {renderNav()}
        </SafeAreaView>
      );
    }

    // 🔖 SAVED & FOLDERS
    if (screen === 'saved') {
      return (
        <SafeAreaView style={styles.page}>
          <SavedScreen onBack={() => setScreen('profile')} onOpen={openSavedItem} />
          <RecipeModal meal={savedRecipe} onClose={() => setSavedRecipe(null)} />
          {renderNav()}
        </SafeAreaView>
      );
    }

    // 🩺 CIVIX STATUS (real checks from the server)
    if (screen === 'status') {
      return (
        <SafeAreaView style={styles.page}>
          {renderHeader('CIVIX status', 'Is everything working right now?', () => setScreen('profile'))}
          <ScrollView contentContainerStyle={{ padding: 16 }} refreshControl={<RefreshControl refreshing={false} onRefresh={loadStatus} tintColor={T.accent} />}>
            {!appStatus ? <ActivityIndicator color={T.accent} style={{ marginTop: 30 }} /> : (
              <>
                {!!appStatus.notice && (
                  <View style={{ backgroundColor: 'rgba(251,191,36,0.15)', borderRadius: 14, padding: 14, marginBottom: 12 }}>
                    <Text style={{ color: '#FBBF24', fontWeight: '900' }}>📢 Notice from CIVIX</Text>
                    <Text style={{ color: T.text, marginTop: 4 }}>{appStatus.notice}</Text>
                  </View>
                )}
                {(appStatus.services || []).map((x: any) => (
                  <View key={x.key} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: T.surface, borderRadius: 14, padding: 14, marginBottom: 8 }}>
                    <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: x.ok ? '#22C55E' : '#EF4444', marginRight: 12 }} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: T.text, fontWeight: '800' }}>{x.name}</Text>
                      <Text style={{ color: T.muted, fontSize: 12 }}>{x.note}</Text>
                    </View>
                  </View>
                ))}
                <Text style={[styles.muted, { marginTop: 8, fontSize: 12 }]}>Checked {appStatus.checked ? timeAgo(appStatus.checked) : ''} ago by the CIVIX server. Pull down to check again.</Text>
              </>
            )}
          </ScrollView>
          {renderNav()}
        </SafeAreaView>
      );
    }

    // 🔐 MY DATA & PRIVACY (real settings of this account)
    if (screen === 'mydata') {
      const savedCount = (savedItemsNow || []).length;
      const ROWS: [string, string, string, (() => void) | null][] = [
        ['🔒', 'Account', myProfile?.is_private ? 'Private – only followers you accept see your posts' : 'Public – anyone on CIVIX can see your posts', () => setScreen('profile')],
        ['💬', 'Who can message / call you', 'Only people you follow back (accepted)', null],
        ['👀', 'Read receipts ("Seen")', chatPriv.read ? 'On' : 'Off', () => setScreen('profile')],
        ['🔔', 'Daily notifications', dailyPush ? 'On' : 'Off', () => setScreen('profile')],
        ['📸', 'Your posts', `${myCounts.posts} posts · ${myCounts.followers} followers · ${myCounts.following} following`, null],
        ['🔖', 'Saved things', `${savedCount} saved – only you can see them`, () => setScreen('saved')],
        ['🎯', 'What Reels learned', `${selectedInterests.length} topics you picked · Settings → Reset Reels to clear`, null],
        ['📱', 'Kept only on this phone', 'Your faith choice (Hub), chat wallpapers, pinned chats, app look, text size, reels taste', null],
        ['🔐', 'Encryption keys', 'Your chat keys stay on your phone. Backup and "log out everywhere" are in Security.', () => setSecurityOpen(true)],
        ['🗑️', 'Delete everything', 'Settings → Delete my account removes your profile, posts, comments, likes and chats', null],
      ];
      return (
        <SafeAreaView style={styles.page}>
          {renderHeader('My data & privacy', 'What CIVIX keeps about you – the real settings', () => setScreen('profile'))}
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
            {ROWS.map(([e, t, d, go]) => (
              <Pressable key={t} disabled={!go} onPress={go || undefined} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: T.surface, borderRadius: 14, padding: 14, marginBottom: 8 }}>
                <Text style={{ fontSize: 22, width: 36 }}>{e}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: T.text, fontWeight: '800' }}>{t}</Text>
                  <Text style={{ color: T.muted, fontSize: 12.5, marginTop: 2 }}>{d}</Text>
                </View>
                {!!go && <Ionicons name="chevron-forward" size={18} color={T.muted} />}
              </Pressable>
            ))}
            <Text style={[styles.muted, { fontSize: 12, marginTop: 6 }]}>CIVIX never sells your information, never stores your religion and never shows ads based on you.</Text>
          </ScrollView>
          {renderNav()}
        </SafeAreaView>
      );
    }

    // 🛡️ SAFETY CENTRE
    if (screen === 'safety') {
      const S_ROWS: [string, string, string][] = [
        ['🔒', 'Your account is private', 'New accounts are private: only followers you accept see your posts and stories. Change it on your profile.'],
        ['💬', 'Who can message or call you', 'Only people you follow back (accepted) can message or call you. Strangers cannot.'],
        ['🔐', 'Locked chats and calls', 'Messages and calls are end-to-end encrypted when the chat shows 🔒. If it shows 🔓, the chat explains why.'],
        ['🚫', 'Block someone', 'Open their profile → ⋯ → Block. They cannot see you, message you or call you. Unblock in Settings → Blocked accounts.'],
        ['🚩', 'Report a post, reel or person', 'Tap ⋯ on the post, reel or profile → Report. Reports are private; the person is not told who reported.'],
        ['🤫', 'Mute without unfollowing', 'Tap ⋯ on a reel → Not interested, or hide a creator. Reset Reels in Settings to start fresh.'],
        ['⚠️', 'Scams', 'CIVIX never asks for passwords, bank details or money. Never pay anyone for a job, prize or "verification". CIVIX coins are never money.'],
        ['🎭', 'Fake accounts', 'If someone pretends to be you or someone you know, report the profile as "Impersonation".'],
        ['🔑', 'Keep your account safe', 'Settings → Security: encryption backup, 2-step login and "log out everywhere".'],
        ['🗑️', 'Delete your account', 'Settings → Delete my account removes your profile, posts, comments, likes and chats.'],
        ['🧒', 'Age', 'CIVIX is for people 13 and older. Under 18 needs a parent\'s OK.'],
      ];
      return (
        <SafeAreaView style={styles.page}>
          {renderHeader('Safety centre', 'How CIVIX keeps you safe – in simple words', () => setScreen('profile'))}
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
            {S_ROWS.map(([e, t, d]) => (
              <View key={t} style={{ flexDirection: 'row', backgroundColor: T.surface, borderRadius: 16, padding: 14, marginBottom: 10 }}>
                <Text style={{ fontSize: 24, width: 38 }}>{e}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: T.text, fontWeight: '900', marginBottom: 3 }}>{t}</Text>
                  <Text style={{ color: T.muted, lineHeight: 20 }}>{d}</Text>
                </View>
              </View>
            ))}
            <Pressable onPress={() => setScreen('privacy')} style={[styles.button, { marginTop: 6 }]}>
              <Text style={styles.buttonText}>Read the Privacy Policy</Text>
            </Pressable>
            <Pressable onPress={() => Linking.openURL(`${SERVER}/privacy#contact`).catch(() => { })} style={{ alignItems: 'center', marginTop: 14 }}>
              <Text style={{ color: T.accentLight, fontWeight: '800' }}>Need help? Contact CIVIX</Text>
            </Pressable>
          </ScrollView>
          {renderNav()}
        </SafeAreaView>
      );
    }

    // EXPLORE
    if (screen === 'more') {
      return (
        <SafeAreaView style={styles.page}>
          <MoreScreen
            key={moreStart}
            uid={uid}
            username={myProfile?.username || username}
            myPosts={myPosts}
            followers={myCounts.followers}
            start={moreStart}
            onBack={() => setScreen(moreStart === 'menu' || moreStart === 'comfort' ? 'profile' : moreStart === 'podcasts' ? 'hub' : moreStart === 'channels' ? (cameFromHub.current ? 'hub' : 'inbox') : 'feed')}
            openGroupChat={(id, title) => {
              setInboxStartWith(`#conv:${id}:${title}`);
              setScreen('inbox');
            }}
            messageUser={name => {
              setInboxStartWith(name);
              setScreen('inbox');
            }}
            callUser={name => calls.callUsername(name)}
            openUserByName={async name => {
              const { data } = await supabase.from('profiles').select(PROFILE_FIELDS).eq('username', name.toLowerCase()).maybeSingle();
              if (data) openUser(data as Profile);
            }}
            openDraft={openDraft}
            needAccount={needAccount}
          />
          {renderNav()}
        </SafeAreaView>
      );
    }

    if (screen === 'hub') {
      return (
        <SafeAreaView style={styles.page}>
          <HubScreen
            key={hubQuery}
            startQuery={hubQuery}
            onBack={() => setScreen(hubFrom)}
            onOpenReels={(items, i, title) => openReelsList(items as NewsArticle[], i, title)}
            onOpenNews={a => openArticle(a as NewsArticle)}
            onOpenPhoto={a => setPhotoOpen(a as NewsArticle)}
            onOpenMore={k => openMore(k)}
          />
          {renderNav()}
        </SafeAreaView>
      );
    }

    if (screen === 'explore') {
      const savedHits = query.trim().length >= 2 ? searchSaved(query) : [];
      const header = (
        <View style={{ paddingHorizontal: 18, paddingTop: 10, paddingBottom: 6 }}>
          <Text style={styles.heading}>Explore</Text>

          <View style={[styles.input, { flexDirection: 'row', alignItems: 'center', paddingVertical: 0, borderRadius: 24 }]}>
            <Ionicons name="search" size={18} color={T.muted} />
            <TextInput
              ref={exploreInputRef}
              style={{ flex: 1, color: T.text, fontSize: 15, paddingVertical: 13, marginLeft: 8 }}
              placeholder="Search people, creators, news…"
              placeholderTextColor="#6E6E73"
              value={query}
              onChangeText={setQuery}
              returnKeyType="search"
              autoCorrect={false}
            />
            {!!query && (
              <Pressable onPress={() => setQuery('')} hitSlop={10}>
                <Text style={{ color: T.muted, fontSize: 16 }}>✕</Text>
              </Pressable>
            )}
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Pressable style={[styles.chip, showFilters && styles.chipSelected, { marginRight: 8 }]} onPress={() => setShowFilters(v => !v)}>
              <Text style={[styles.chipText, showFilters && styles.chipTextOn]}>⚙ Filters{countryFilter !== 'All' || languageFilter !== 'All' ? ' •' : ''}</Text>
            </Pressable>
            {exploreActive && (
              <Pressable
                style={styles.chip}
                onPress={() => {
                  setQuery('');
                  setNewsFilter('All');
                  setCountryFilter('All');
                  setLanguageFilter('All');
                }}
              >
                <Text style={styles.chipText}>✕ Clear</Text>
              </Pressable>
            )}
          </View>

          {showFilters && (
            <View style={[styles.card, { marginTop: 12 }]}>
              <Text style={[styles.label, { marginTop: 0 }]}>Topic</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {['All', ...interests].map(item => (
                  <Pressable key={item} style={[styles.chip, { marginRight: 7 }, newsFilter === item && styles.chipSelected]} onPress={() => setNewsFilter(item)}>
                    <Text style={[styles.chipText, newsFilter === item && styles.chipTextOn]}>{item}</Text>
                  </Pressable>
                ))}
              </ScrollView>
              <Text style={styles.label}>Country / region</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {COUNTRIES.map(item => (
                  <Pressable key={item} style={[styles.chip, { marginRight: 7 }, countryFilter === item && styles.chipSelected]} onPress={() => setCountryFilter(item)}>
                    <Text style={[styles.chipText, countryFilter === item && styles.chipTextOn]}>{item}</Text>
                  </Pressable>
                ))}
              </ScrollView>
              <Text style={styles.label}>Language</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {[['All', 'All'] as [string, string], ...LANGUAGES].map(([name, code]) => (
                  <Pressable key={code} style={[styles.chip, { marginRight: 7 }, languageFilter === code && styles.chipSelected]} onPress={() => setLanguageFilter(code)}>
                    <Text style={[styles.chipText, languageFilter === code && styles.chipTextOn]}>{name}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          )}

          {/* Search the whole internet + videos */}
          {query.trim().length >= 2 && (
            <View style={{ marginTop: 14 }}>
              <Pressable
                onPress={() => openHub(query.trim())}
                style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: T.surface2, borderRadius: 14, padding: 12 }}
              >
                <Ionicons name="sparkles" size={18} color={T.accentLight} />
                <Text style={{ color: T.text, fontWeight: '800', marginLeft: 8, flex: 1 }} numberOfLines={1}>Search the internet for "{query.trim()}"</Text>
                <Ionicons name="chevron-forward" size={18} color={T.muted} />
              </Pressable>
              <Text style={[styles.sectionTitle, { marginTop: 14 }]}>▶ Videos</Text>
              {videoLoading && !videoResults.length ? (
                <ActivityIndicator color={T.accent} style={{ alignSelf: 'flex-start', marginVertical: 8 }} />
              ) : videoResults.length ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {videoResults.map((v, i) => (
                    <Pressable key={`${v.id}-${i}`} onPress={() => openReelsList(videoResults, i, query.trim())} style={{ width: 112, marginRight: 8 }}>
                      <View style={{ width: 112, height: 160, borderRadius: 12, overflow: 'hidden', backgroundColor: T.surface2 }}>
                        {!!v.imageUrl && <Image source={{ uri: v.imageUrl }} style={StyleSheet.absoluteFill} resizeMode="cover" />}
                      </View>
                      <Text style={{ color: T.soft, fontSize: 11, marginTop: 4 }} numberOfLines={2}>{v.title}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              ) : (
                <Text style={styles.muted}>No videos found.</Text>
              )}
            </View>
          )}

          {/* People: CIVIX users, creators and news channels */}
          {query.trim().length >= 2 && (
            <View style={{ marginTop: 18 }}>
              <Text style={styles.sectionTitle}>People</Text>
              {peopleLoading && <ActivityIndicator color={T.accent} style={{ marginVertical: 8, alignSelf: 'flex-start' }} />}
              {civixUsers.map(u => (
                <PersonRow
                  key={`u-${u.id}`}
                  avatar={<UserAvatar profile={u} size={46} />}
                  title={u.username || 'civix.user'}
                  subtitle={u.display_name || 'On CIVIX'}
                  badge="CIVIX"
                  onPress={() => openUser(u)}
                />
              ))}
              {people.slice(0, 8).map(c => (
                <PersonRow
                  key={`c-${c.id}-${c.channelId || ''}`}
                  avatar={<CreatorAvatar creator={c} size={46} />}
                  title={c.name}
                  subtitle={creatorLine(c)}
                  onPress={() => openPerson({ type: 'creator', creator: c })}
                />
              ))}
              {!peopleLoading && !civixUsers.length && !people.length && (
                <Text style={styles.muted}>No people found for "{query.trim()}".</Text>
              )}
              {channelResults.length > 0 && (
                <View style={{ marginTop: 14 }}>
                  <Text style={styles.sectionTitle}>📢 Channels</Text>
                  {channelResults.map(c => (
                    <PersonRow
                      key={`ch-${c.id}`}
                      avatar={<View style={[{ width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, GR]}>{c.avatar_url ? <Image source={{ uri: c.avatar_url }} style={{ width: 46, height: 46 }} /> : <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 18 }}>{(c.name || '?')[0].toUpperCase()}</Text>}</View>}
                      title={c.name}
                      subtitle={`${c.handle ? '@' + c.handle + ' · ' : ''}${c.followers || 0} followers`}
                      onPress={() => openMore('channels')}
                    />
                  ))}
                </View>
              )}
              {savedHits.length > 0 && (
                <View style={{ marginTop: 14 }}>
                  <Text style={styles.sectionTitle}>🔖 In your saved</Text>
                  {savedHits.map(i => (
                    <Pressable key={`${i.kind}-${i.ref}`} onPress={() => openSavedItem(i)} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 7 }}>
                      {i.image ? <Image source={{ uri: i.image }} style={{ width: 44, height: 44, borderRadius: 10 }} /> : <View style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: T.surface2 }} />}
                      <Text style={{ color: T.text, marginLeft: 10, flex: 1 }} numberOfLines={2}>{i.title}</Text>
                    </Pressable>
                  ))}
                </View>
              )}
              {postResults.length > 0 && (
                <View style={{ marginTop: 16, marginHorizontal: -18 }}>
                  <Text style={[styles.sectionTitle, { marginHorizontal: 18 }]}>Posts</Text>
                  <PostGrid posts={postResults} onOpen={openPost} />
                </View>
              )}
              <Text style={[styles.sectionTitle, { marginTop: 16, marginBottom: 0 }]}>News</Text>
            </View>
          )}

          {!exploreActive && (() => {
            const gap = 2;
            const sq = Math.floor((SCREEN_W - gap * 2) / 3);
            const tallH = sq * 2 + gap;
            type Tile =
              | { id: string; kind: 'post'; uri: string; isVideo: boolean; post: PostRow }
              | { id: string; kind: 'reel'; uri: string; title: string; source: string; idx: number }
              | { id: string; kind: 'photo'; uri: string; photo: NewsArticle };
            const exReels = rankedReels.filter(r => r.imageUrl && r.videoUrl).slice(0, 18);
            const rTiles: Tile[] = exReels.map((r, idx) => ({ id: `r-${r.id}-${idx}`, kind: 'reel', uri: r.imageUrl!, title: r.title, source: r.source, idx }));
            const pTiles: Tile[] = posts.filter(p => p.media_url).slice(0, 18).map(p => ({ id: `p-${p.id}`, kind: 'post', uri: p.media_url, isVideo: p.media_type === 'video', post: p }));
            const dTiles: Tile[] = discover.filter(d => !photosHidden[d.id] && (d.thumbUrl || d.imageUrl)).slice(0, 30).map((d, i) => ({ id: `d-${d.id}-${i}`, kind: 'photo', uri: (d.thumbUrl || d.imageUrl)!, photo: d }));
            const smallPool: Tile[] = [];
            let pi = 0, di = 0, ri = 0;
            while (pi < pTiles.length || di < dTiles.length) {
              if (pi < pTiles.length) smallPool.push(pTiles[pi++]);
              if (di < dTiles.length) smallPool.push(dTiles[di++]);
              if (di < dTiles.length) smallPool.push(dTiles[di++]);
            }
            const blocks: { left: boolean; tall: Tile; smalls: Tile[] }[] = [];
            while (blocks.length < 6 && (ri < rTiles.length || smallPool.length >= 5)) {
              const tall = ri < rTiles.length ? rTiles[ri++] : smallPool.shift();
              if (!tall) break;
              const smalls: Tile[] = [];
              while (smalls.length < 4 && (smallPool.length || ri < rTiles.length)) {
                smalls.push(smallPool.shift() || rTiles[ri++]);
              }
              blocks.push({ left: blocks.length % 2 === 1, tall, smalls });
            }
            const openTile = (t: Tile) => {
              if (t.kind === 'post') return openPost(t.post);
              if (t.kind === 'reel') return openReelsList(exReels, t.idx, 'Explore');
              setPhotoOpen(t.photo);
            };
            const renderTile = (t: Tile, w: number, h: number, tall: boolean) => (
              <Pressable key={t.id} onPress={() => openTile(t)} style={{ width: w, height: h, backgroundColor: '#16161A', overflow: 'hidden' }}>
                <Image source={{ uri: t.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                {(t.kind === 'reel' || (t.kind === 'post' && t.isVideo)) && (
                  <View style={{ position: 'absolute', top: 6, right: 6, width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={t.kind === 'reel' ? 'film' : 'play'} size={13} color="#FFF" />
                  </View>
                )}
                {tall && t.kind === 'reel' && (
                  <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 7, paddingVertical: 8, backgroundColor: 'rgba(0,0,0,0.42)' }}>
                    <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '800' }} numberOfLines={2}>{t.title}</Text>
                  </View>
                )}
              </Pressable>
            );
            return (
              <View>
                {/* Topic quick-filter strip */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 14, marginHorizontal: -18 }} contentContainerStyle={{ paddingHorizontal: 18 }}>
                  {interests.map(item => (
                    <Pressable key={item} onPress={() => setNewsFilter(item)} style={{ paddingVertical: 7, paddingHorizontal: 13, borderRadius: 999, marginRight: 8, backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)', flexDirection: 'row', alignItems: 'center' }}>
                      <Text style={{ fontSize: 13, marginRight: 5 }}>{TOPIC_ICONS[item] || '✨'}</Text>
                      <Text style={{ color: T.text, fontWeight: '700', fontSize: 12.5 }}>{item}</Text>
                    </Pressable>
                  ))}
                </ScrollView>

                {popular.length > 0 && (
                  <View style={{ marginTop: 16 }}>
                    <Text style={styles.sectionTitle}>Popular creators</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                      {popular.map(c => (
                        <Pressable key={`pop-${c.id}`} onPress={() => openPerson({ type: 'creator', creator: c })} style={{ width: 78, alignItems: 'center', marginRight: 6 }}>
                          <View style={{ borderWidth: 2, borderColor: following.includes(c.id) ? T.accent : T.border, borderRadius: 36, padding: 2 }}>
                            <CreatorAvatar creator={c} size={58} />
                          </View>
                          <Text style={{ color: T.soft, fontSize: 11, marginTop: 5, textAlign: 'center' }} numberOfLines={1}>{c.name}</Text>
                        </Pressable>
                      ))}
                    </ScrollView>
                  </View>
                )}

                {/* Edge-to-edge Instagram Explore mosaic */}
                {blocks.length > 0 && (
                  <View style={{ marginHorizontal: -18, marginTop: 14 }}>
                    {blocks.map((blk, bi) => {
                      const pairGrid = (
                        <View style={{ width: sq * 2 + gap, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
                          {blk.smalls.map((st, si) => (
                            <View key={st.id} style={{ marginBottom: si < 2 ? gap : 0 }}>
                              {renderTile(st, sq, sq, false)}
                            </View>
                          ))}
                        </View>
                      );
                      const tallTile = renderTile(blk.tall, sq, tallH, true);
                      return (
                        <View key={`blk-${bi}`} style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: gap }}>
                          {blk.left ? tallTile : pairGrid}
                          {blk.left ? pairGrid : tallTile}
                        </View>
                      );
                    })}
                  </View>
                )}

                <Text style={[styles.sectionTitle, { marginTop: 22 }]}>Browse topics</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
                  {interests.map(name => (
                    <Pressable
                      key={name}
                      onPress={() => setNewsFilter(name)}
                      style={{ width: '48.5%', height: 74, borderRadius: 16, padding: 14, marginBottom: 10, backgroundColor: '#0E0E10', borderWidth: 1, borderColor: '#1F1F23', overflow: 'hidden', justifyContent: 'flex-end' }}
                    >
                      <Text style={{ position: 'absolute', right: 8, top: 8, fontSize: 28, opacity: 0.7 }}>{TOPIC_ICONS[name]}</Text>
                      <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 16 }}>{name}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            );
          })()}

          {exploreActive && newsFilter !== 'All' && (
            <Text style={[styles.sectionTitle, { marginTop: 18 }]}>{TOPIC_ICONS[newsFilter]} {newsFilter}</Text>
          )}
          {explore.loading && <ActivityIndicator color={T.accent} style={{ margin: 20 }} />}
          {!!explore.error && (
            <View style={[styles.card, { marginTop: 15 }]}>
              <Text style={styles.cardDescription}>{explore.error}</Text>
            </View>
          )}
        </View>
      );

      return (
        <SafeAreaView style={styles.page}>
          <FlatList
            data={exploreActive ? exploreResults : []}
            keyExtractor={keyOf}
            renderItem={renderRow}
            keyboardShouldPersistTaps="handled"
            initialNumToRender={8}
            maxToRenderPerBatch={8}
            windowSize={7}
            removeClippedSubviews
            ListHeaderComponent={header}
            ListEmptyComponent={
              exploreActive && !explore.loading && !explore.error ? (
                <View style={styles.empty}>
                  <Text style={{ fontSize: 40, marginBottom: 8 }}>🔎</Text>
                  <Text style={styles.emptyTitle}>Nothing found</Text>
                  <Text style={[styles.muted, { textAlign: 'center' }]}>Try another word, topic, country or language.</Text>
                </View>
              ) : (
                <View />
              )
            }
            ListFooterComponent={<View style={{ height: 20 }} />}
          />
          {renderNav()}
        </SafeAreaView>
      );
    }

    // ARTICLE READER
    if (screen === 'article' && selectedArticle) {
      const saved = savedIds.has(selectedArticle.id);
      return (
        <SafeAreaView style={styles.page}>
          <View style={{ flex: 1 }}>
            <View style={[styles.header, { borderBottomWidth: 1, borderColor: T.border }]}>
              <Pressable onPress={() => setScreen(articleFrom)} hitSlop={10}>
                <Text style={{ color: T.accentLight, fontWeight: '800', fontSize: 15 }}>←  Back</Text>
              </Pressable>
              <View style={{ flexDirection: 'row' }}>
                <Pressable style={styles.iconButton} onPress={() => toggleSave(selectedArticle)}>
                  <Text style={[styles.iconText, { color: saved ? T.gold : T.text }]}>{saved ? '★' : '☆'}</Text>
                </Pressable>
                <Pressable style={styles.iconButton} onPress={() => shareArticle(selectedArticle)}>
                  <Text style={styles.iconText}>↗</Text>
                </Pressable>
                <Pressable style={[styles.iconButton, { width: undefined, paddingHorizontal: 10 }]} onPress={() => openHub(selectedArticle.title.slice(0, 100))}>
                  <Text style={{ color: T.text, fontWeight: '800', fontSize: 12 }}>🔎 Other sources</Text>
                </Pressable>
              </View>
            </View>
            <View style={{ paddingHorizontal: 18, paddingVertical: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
                <SourceAvatar name={selectedArticle.source} category={selectedArticle.category} />
                <View style={{ marginLeft: 10, flex: 1 }}>
                  <Text style={{ color: T.text, fontWeight: '800' }}>{selectedArticle.source}</Text>
                  <Text style={styles.muted}>
                    {selectedArticle.publishedAt ? new Date(selectedArticle.publishedAt).toLocaleString() : ''}
                    {selectedArticle.author ? `  ·  ${selectedArticle.author}` : ''}
                  </Text>
                </View>
              </View>
              <Text style={{ color: T.text, fontSize: 20, fontWeight: '900', lineHeight: 27 }} numberOfLines={3}>
                {selectedArticle.title}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10 }}>
                <Pressable onPress={() => explainArticle(selectedArticle)} style={[{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16 }, GR]}>
                  <Text style={{ color: '#FFF', fontWeight: '900' }}>✨ Explain this simply</Text>
                </Pressable>
                <View style={{ flex: 1 }} />
                {/* Text size */}
                <Pressable onPress={() => setReadZoom(readZoom - 15)} hitSlop={6} style={{ width: 38, height: 34, borderRadius: 10, backgroundColor: T.surface2, alignItems: 'center', justifyContent: 'center', marginRight: 6 }}>
                  <Text style={{ color: T.text, fontWeight: '900', fontSize: 12 }}>A−</Text>
                </Pressable>
                <Pressable onPress={() => setReadZoom(readZoom + 15)} hitSlop={6} style={{ width: 38, height: 34, borderRadius: 10, backgroundColor: T.surface2, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: T.text, fontWeight: '900', fontSize: 16 }}>A+</Text>
                </Pressable>
              </View>
              {explain?.id === selectedArticle.id && (
                <View style={{ marginTop: 10, backgroundColor: T.surface, borderRadius: 14, padding: 12, maxHeight: 260 }}>
                  {explain.busy ? (
                    <ActivityIndicator color={T.accent} />
                  ) : (
                    <ScrollView>
                      <Text style={{ color: explain.text ? T.text : T.muted, lineHeight: 21 }}>{explain.text || explain.error}</Text>
                      {!!explain.text && <Text style={{ color: T.muted, fontSize: 11, marginTop: 8 }}>🤖 AI explanation from the headline – it can be wrong. Read the original below.</Text>}
                    </ScrollView>
                  )}
                </View>
              )}
            </View>

            <View style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
              {renderWeb(selectedArticle)}
            </View>

            <View style={{ padding: 12, backgroundColor: T.bg, borderTopWidth: 1, borderColor: T.border }}>
              {articleWebError && (
                <Text style={[styles.muted, { marginBottom: 4 }]}>This publisher did not load inside CIVIX. Open it in your browser instead.</Text>
              )}
              <Pressable style={[styles.button, { marginTop: 4 }]} onPress={() => openExternal(selectedArticle.link)}>
                <Text style={styles.buttonText}>Open original article ↗</Text>
              </Pressable>
            </View>
          </View>
          {renderNav()}
        </SafeAreaView>
      );
    }

    // CREATE: post or story (online, everyone can see it)
    if (screen === 'create') {
      return (
        <SafeAreaView style={styles.page}>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={styles.heading}>New post</Text>
              {(!!caption.trim() || !!picked) && (
                <Pressable onPress={() => { setCaption(''); setPicked(null); }} hitSlop={10} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.08)' }}>
                  <Text style={{ color: T.accentLight, fontWeight: '800', fontSize: 12 }}>Clear</Text>
                </Pressable>
              )}
            </View>
            <Text style={[styles.subtitle, { marginBottom: 16 }]}>
              Share a moment with everyone on CIVIX.{(!!caption.trim() || !!picked) ? '  📝 Draft saved on this phone.' : ''}
            </Text>

            {!uid && (
              <Pressable style={[styles.card, { flexDirection: 'row', alignItems: 'center' }]} onPress={needAccount}>
                <Ionicons name="person-add-outline" size={22} color={T.accentLight} />
                <Text style={[styles.body, { marginLeft: 10, flex: 1 }]}>Create your account to post. Tap here.</Text>
              </Pressable>
            )}

            {/* 1. Photo or video */}
            <GlowFrame radius={26} style={{ marginBottom: 16 }}>
              <Pressable
                onPress={chooseMedia}
                style={{ height: 380, borderRadius: 26, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.045)', alignItems: 'center', justifyContent: 'center' }}
              >
                {picked && picked.type === 'image' ? (
                  <Image source={{ uri: picked.uri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                ) : picked && picked.type === 'video' ? (
                  <VideoPlayer uri={picked.uri} height={380} />
                ) : (
                  <>
                    <View style={[{ width: 76, height: 76, borderRadius: 26, alignItems: 'center', justifyContent: 'center' }, GR]}>
                      <Ionicons name="add" size={40} color="#FFF" />
                    </View>
                    <Text style={{ color: T.text, fontWeight: '900', fontSize: 18, marginTop: 16 }}>Add a photo or video</Text>
                    <Text style={[styles.muted, { marginTop: 4 }]}>Videos up to 90 seconds</Text>
                    <View style={{ flexDirection: 'row', marginTop: 22 }}>
                      <Pressable onPress={chooseMedia} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 11, paddingHorizontal: 20, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.10)', marginRight: 10 }}>
                        <Ionicons name="images-outline" size={18} color="#FFF" />
                        <Text style={{ color: '#FFF', fontWeight: '800', marginLeft: 8 }}>Gallery</Text>
                      </Pressable>
                      <Pressable onPress={takePhoto} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 11, paddingHorizontal: 20, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.10)' }}>
                        <Ionicons name="camera-outline" size={18} color="#FFF" />
                        <Text style={{ color: '#FFF', fontWeight: '800', marginLeft: 8 }}>Camera</Text>
                      </Pressable>
                    </View>
                  </>
                )}
                {!!picked && (
                  <View style={{ position: 'absolute', top: 12, right: 12, flexDirection: 'row' }}>
                    <Pressable onPress={takePhoto} hitSlop={6} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', marginRight: 8 }}>
                      <Ionicons name="camera-outline" size={19} color="#FFF" />
                    </Pressable>
                    <Pressable onPress={chooseMedia} hitSlop={6} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', marginRight: 8 }}>
                      <Ionicons name="swap-horizontal" size={19} color="#FFF" />
                    </Pressable>
                    <Pressable onPress={() => setPicked(null)} hitSlop={6} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name="close" size={20} color="#FFF" />
                    </Pressable>
                  </View>
                )}
              </Pressable>
            </GlowFrame>

            {/* 2. Caption */}
            <View style={{ backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)', padding: 14, marginBottom: 12 }}>
              <TextInput
                style={{ color: T.text, fontSize: 16, minHeight: 84, textAlignVertical: 'top', padding: 0 }}
                placeholder="Write a caption…  use #tags and @names"
                placeholderTextColor="#7A7590"
                value={caption}
                onChangeText={setCaption}
                multiline
                maxLength={2200}
              />
              <Text style={{ color: caption.length > 2000 ? '#FF6B6B' : '#7A7590', fontSize: 11, fontWeight: '700', textAlign: 'right', marginTop: 6 }}>{caption.length}/2200</Text>
            </View>

            {!!postRemix && (
              <View style={[styles.card, { flexDirection: 'row', alignItems: 'center', padding: 12, marginBottom: 12 }]}>
                <Text style={{ fontSize: 22, marginRight: 10 }}>🔁</Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: T.text, fontWeight: '800' }} numberOfLines={1}>Remix of {postRemix.source}</Text>
                  <Text style={styles.muted} numberOfLines={1}>{postRemix.title || 'The original reel shows next to your video'}</Text>
                </View>
                <Pressable onPress={() => setPostRemix(null)} hitSlop={10}>
                  <Ionicons name="close" size={20} color={T.muted} />
                </Pressable>
              </View>
            )}

            {/* 3. Music */}
            {postMusic ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)', padding: 12, marginBottom: 12 }}>
                <View style={{ flex: 1 }}><MusicChip music={postMusic} playKey="create" /></View>
                <Pressable onPress={() => { stopMusic(); setPostMusic(null); }} hitSlop={10} style={{ marginLeft: 10 }}>
                  <Text style={{ color: T.accentLight, fontWeight: '800' }}>Remove</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable onPress={() => setPostMusicOpen(true)} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)', padding: 12, marginBottom: 12 }}>
                <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: 'rgba(255,110,180,0.16)', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="musical-notes" size={20} color="#FF6EB4" />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={{ color: T.text, fontWeight: '800' }}>Add music</Text>
                  <Text style={styles.muted}>Pick a song for your post</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={T.muted} />
              </Pressable>
            )}
            <MusicPicker
              visible={postMusicOpen}
              onClose={() => setPostMusicOpen(false)}
              onPick={t => {
                setPostMusic(t);
                setPostMusicOpen(false);
              }}
            />

            {/* 4. Audience (Everyone or a private Circle) */}
            {!!uid && (
              <AudiencePicker
                circles={circles}
                value={postCircleId}
                onChange={setPostCircleId}
                onManage={() => setCircleManageOpen(true)}
              />
            )}

            {/* 5. Topic (icon and name are separate texts, so every topic shows its name) */}
            <Text style={{ color: T.text, fontWeight: '900', fontSize: 15, marginTop: 6, marginBottom: 10 }}>
              Topic <Text style={{ color: T.muted, fontWeight: '600', fontSize: 12 }}>(optional)</Text>
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {interests.map(item => {
                const on = postTopic === item;
                const col = TOPIC_COLORS[item] || '#7C3AED';
                return (
                  <Pressable
                    key={item}
                    onPress={() => setPostTopic(on ? '' : item)}
                    style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 9, paddingHorizontal: 14, borderRadius: 999, marginRight: 8, marginBottom: 8, borderWidth: 1, borderColor: on ? col : 'rgba(255,255,255,0.12)', backgroundColor: on ? `${col}44` : 'rgba(255,255,255,0.05)' }}
                  >
                    <Text style={{ fontSize: 15, marginRight: 7 }}>{TOPIC_ICONS[item] || '✨'}</Text>
                    <Text style={{ color: on ? '#FFFFFF' : '#D7D2E3', fontWeight: '800', fontSize: 13 }}>{String(item)}</Text>
                  </Pressable>
                );
              })}
            </View>

            {/* 5. Share */}
            <GlowFrame radius={22} style={{ marginTop: 14 }}>
              <Pressable
                style={[{ paddingVertical: 17, borderRadius: 22, alignItems: 'center', flexDirection: 'row', justifyContent: 'center' }, GR, publishing && { opacity: 0.6 }]}
                onPress={publishing ? undefined : () => publishPost(false)}
              >
                {publishing ? <ActivityIndicator color="#FFF" /> : (
                  <>
                    <Ionicons name="paper-plane" size={18} color="#FFF" />
                    <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 16, marginLeft: 8 }}>Share post</Text>
                  </>
                )}
              </Pressable>
            </GlowFrame>
            <View style={{ flexDirection: 'row', marginTop: 10 }}>
              <Pressable
                style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)', marginRight: picked ? 8 : 0, opacity: publishing ? 0.6 : 1 }}
                onPress={publishing ? undefined : () => publishPost(true)}
              >
                <Ionicons name="time-outline" size={17} color={T.accentLight} />
                <Text style={{ color: T.text, fontWeight: '800', marginLeft: 7, fontSize: 13 }}>Story · 24 hours</Text>
              </Pressable>
              {!!picked && (
                <Pressable
                  style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)', marginLeft: 8 }}
                  onPress={async () => {
                    await saveDraft(picked.uri, picked.type, caption);
                    setPicked(null);
                    setCaption('');
                    showToast('Saved to drafts 📝 (Profile → More → Drafts)');
                  }}
                >
                  <Ionicons name="bookmark-outline" size={17} color={T.accentLight} />
                  <Text style={{ color: T.text, fontWeight: '800', marginLeft: 7, fontSize: 13 }}>Save draft</Text>
                </Pressable>
              )}
            </View>
          </ScrollView>
          {renderNav()}
        </SafeAreaView>
      );
    }

    // REELS
    if (screen === 'reels') {
      return (
        <SafeAreaView style={[styles.page, { backgroundColor: '#000', experimental_backgroundImage: 'none' } as any]}>
          {reelsOverride ? (
            <View pointerEvents="box-none" style={{ paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', position: 'absolute', top: TOP_PAD, left: 0, right: 0, zIndex: 20, elevation: 20, experimental_backgroundImage: 'linear-gradient(to bottom, rgba(0,0,0,0.45), rgba(0,0,0,0))' } as any}>
              <Pressable
                onPress={() => {
                  setReelsOverride(null);
                  const back = reelsBackRef.current;
                  reelsBackRef.current = null;
                  setScreen(back || (selectedPerson ? 'person' : 'feed'));
                }}
                hitSlop={10}
              >
                <Ionicons name="chevron-back" size={26} color="#FFF" />
              </Pressable>
              <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 18, marginLeft: 8, flex: 1 }} numberOfLines={1}>{reelsOverride.title}</Text>
            </View>
          ) : (
          <View pointerEvents="box-none" style={[{ position: 'absolute', top: TOP_PAD, left: 0, right: 0, zIndex: 20, elevation: 20, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center' }, { experimental_backgroundImage: 'linear-gradient(to bottom, rgba(0,0,0,0.5), rgba(0,0,0,0))' } as any]}>
            <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 19, textShadowColor: 'rgba(0,0,0,0.7)', textShadowRadius: 6, flex: 1 }}>Reels</Text>
            <Pressable
              onPress={() => setReelsWorld(w => !w)}
              style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.45)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 11, paddingVertical: 5, borderRadius: 999, marginRight: 8 }}
            >
              <Ionicons name={reelsWorld ? 'globe-outline' : 'sparkles'} size={13} color="#FFF" />
              <Text style={{ color: '#FFF', fontWeight: '800', fontSize: 12, marginLeft: 5 }}>{reelsWorld ? 'World' : 'For you'}</Text>
            </Pressable>
            <Pressable
              onPress={() => setTasteOpen(true)}
              style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.45)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 11, paddingVertical: 5, borderRadius: 999 }}
            >
              <Ionicons name="options-outline" size={14} color="#FFF" />
              <Text style={{ color: '#FFF', fontWeight: '800', fontSize: 12, marginLeft: 4 }}>Taste</Text>
            </Pressable>
          </View>
          )}

          <View style={{ flex: 1 }} onLayout={e => setReelH(Math.floor(e.nativeEvent.layout.height))}>
            {reelH > 0 && reelItems.length > 0 ? (
              <FlatList
                ref={reelsListRef}
                key={reelsOverride ? `o-${reelsOverride.title}` : `${reelsWorld ? 'world' : langKey}`}
                data={reelItems}
                initialScrollIndex={reelsOverride ? Math.min(reelsOverride.start, Math.max(reelItems.length - 1, 0)) : undefined}
                keyExtractor={keyOf}
                renderItem={renderReel}
                extraData={`${reelIndex}-${likedPosts.length}-${reelH}-${muted}-${appActive}-${myReposts.size}-${savedIds.size}-${reelBump}`}
                getItemLayout={(_, index) => ({ length: reelH, offset: reelH * index, index })}
                // Smooth page-by-page swipe (the phone's own paging – softer than the old hard snap)
                pagingEnabled
                decelerationRate={0.985}
                disableIntervalMomentum
                showsVerticalScrollIndicator={false}
                onViewableItemsChanged={onViewable}
                viewabilityConfig={viewabilityConfig}
                initialNumToRender={3}
                maxToRenderPerBatch={3}
                windowSize={5}
                removeClippedSubviews
                onEndReached={loadMoreReels}
                onEndReachedThreshold={3}
                refreshControl={
                  reelsOverride ? undefined : <RefreshControl refreshing={reels.loading} onRefresh={loadReels} tintColor={T.accent} />
                }
                ListFooterComponent={
                  loadingMore ? (
                    <View style={{ height: reelH, alignItems: 'center', justifyContent: 'center' }}>
                      <ActivityIndicator color={T.accent} size="large" />
                    </View>
                  ) : undefined
                }
              />
            ) : reels.loading ? (
              <View style={styles.center}>
                <ActivityIndicator color={T.accent} size="large" />
                <Text style={styles.status}>Finding reels for you… (the server may take a minute to wake up)</Text>
              </View>
            ) : (
              <View style={styles.empty}>
                <Text style={{ fontSize: 40, marginBottom: 8 }}>🎬</Text>
                <Text style={styles.emptyTitle}>
                  {reels.error ? 'Could not load reels' : 'No reels right now'}
                </Text>
                <Text style={[styles.muted, { textAlign: 'center' }]}>
                  {reels.error || 'Try "World" to see reels in every language.'}
                </Text>
                <Pressable style={[styles.button, { paddingHorizontal: 30 }]} onPress={loadReels}>
                  <Text style={styles.buttonText}>Try again</Text>
                </Pressable>
              </View>
            )}
          </View>
          {renderNav()}
        </SafeAreaView>
      );
    }

    // INBOX: real messaging (Supabase)
    if (screen === 'inbox') {
      return (
        <SafeAreaView style={styles.page}>
          <MessagesScreen
            onChatOpen={setChatFull}
            onBack={goHome}
            suggestedUsername={username}
            startWith={inboxStartWith}
            onStarted={clearInboxStart}
            onOpenChannels={() => openMore('channels')}
            onOpenProfile={async (name: string) => {
              const { data } = await supabase.from('profiles').select('id, username, display_name, avatar_url, bio, is_private').eq('username', name.replace(/^@/, '').toLowerCase()).maybeSingle();
              if (data) openUser(data as Profile);
              else Alert.alert('Profile not found', `@${name.replace(/^@/, '')} is not on CIVIX.`);
            }}
          />
          {!chatFull && renderNav()}
        </SafeAreaView>
      );
    }

    // EDIT PROFILE
    if (screen === 'editProfile') {
      return (
        <SafeAreaView style={styles.page}>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            {renderHeader('Edit profile', undefined, () => setScreen('profile'))}
            <View style={{ alignItems: 'center', marginBottom: 20 }}>
              <Pressable onPress={changeAvatar} style={{ alignItems: 'center' }}>
                <UserAvatar profile={myProfile || { id: 'me', username, display_name: displayName || null }} size={96} />
                {avatarBusy ? (
                  <ActivityIndicator color={T.accent} style={{ marginTop: 10 }} />
                ) : (
                  <Text style={{ color: T.accentLight, fontWeight: '800', marginTop: 10 }}>Change profile photo</Text>
                )}
              </Pressable>
            </View>
            <Text style={styles.label}>Name</Text>
            <TextInput style={styles.input} value={displayName} onChangeText={setDisplayName} placeholder="Your name" placeholderTextColor="#6E6E73" maxLength={40} />
            <Text style={styles.label}>Username</Text>
            <View style={[styles.input, { flexDirection: 'row', alignItems: 'center', paddingVertical: 0 }]}>
              <Text style={{ color: T.muted, fontSize: 15 }}>@</Text>
              <TextInput
                style={{ flex: 1, color: T.text, fontSize: 15, paddingVertical: 15, marginLeft: 2 }}
                value={username}
                onChangeText={v => setUsername(v.toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 20))}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>
            <Text style={styles.label}>Bio</Text>
            <TextInput
              style={[styles.input, { minHeight: 90, textAlignVertical: 'top' }]}
              value={bio}
              onChangeText={setBio}
              placeholder="Tell people about yourself"
              placeholderTextColor="#6E6E73"
              multiline
              maxLength={150}
            />
            <Text style={[styles.muted, { textAlign: 'right', marginTop: -6 }]}>{bio.length}/150</Text>
            <Pressable
              style={styles.button}
              onPress={async () => {
                if (uid) {
                  const clean = username.trim().toLowerCase();
                  if (!/^[a-z0-9._]{3,20}$/.test(clean)) {
                    Alert.alert('Pick a username', 'Use 3–20 small letters, numbers, dots or underscores.');
                    return;
                  }
                  const { error } = await supabase
                    .from('profiles')
                    .update({ username: clean, display_name: displayName.trim().slice(0, 50) || null, bio: bio.trim().slice(0, 150) || null })
                    .eq('id', uid);
                  if (error) {
                    Alert.alert('Could not save', (error as any).code === '23505' ? `@${clean} is already used.` : error.message);
                    return;
                  }
                  loadMyProfile();
                }
                setScreen('profile');
                showToast('Profile updated ✓');
              }}
            >
              <Text style={styles.buttonText}>Done</Text>
            </Pressable>
          </ScrollView>
          {renderNav()}
        </SafeAreaView>
      );
    }

    // PERSON: creator, news channel or CIVIX user
    if (screen === 'person' && selectedPerson) {
      return (
        <SafeAreaView style={styles.page}>
          <PersonScreen
            person={selectedPerson}
            uid={uid}
            followingCreator={selectedPerson.type === 'creator' && following.includes(sourceKey(selectedPerson.creator.name))}
            onToggleFollowCreator={toggleFollow}
            onBack={() => setScreen(personFrom === 'person' ? 'explore' : personFrom)}
            onOpenArticle={openArticle}
            onOpenReels={openReelsList}
            onOpenPost={openPost}
            onMessage={name => {
              setInboxStartWith(name);
              setScreen('inbox');
            }}
            onCall={name => calls.callUsername(name)}
            needAccount={needAccount}
            onBlocked={afterBlock}
            onOpenFollows={openFollows}
            onOpenHighlight={g => setHighlightView(g)}
          />
          {renderNav()}
        </SafeAreaView>
      );
    }

    // POST: one post with its comments
    if (screen === 'post' && selectedPost) {
      return (
        <SafeAreaView style={styles.page}>
          <PostScreen
            key={selectedPost.id}
            post={selectedPost}
            uid={uid}
            liked={likedOnline.has(selectedPost.id)}
            saved={savedOnline.has(selectedPost.id)}
            startEditing={editPostOnOpen}
            onSavedChange={(id, on) => {
              setSavedOnline(old => {
                const n = new Set(old);
                if (on) n.add(id);
                else n.delete(id);
                return n;
              });
            }}
            onEdited={(id, caption) => {
              setPosts(old => old.map(p => (p.id === id ? { ...p, caption } : p)));
              setMyPosts(old => old.map(p => (p.id === id ? { ...p, caption } : p)));
              setEditPostOnOpen(false);
            }}
            onBlocked={afterBlock}
            onTag={openTag}
            onBack={() => {
              setEditPostOnOpen(false);
              setScreen(postFrom);
            }}
            onOpenUser={openUser}
            onDeleted={id => {
              setPosts(old => old.filter(x => x.id !== id));
              setMyPosts(old => old.filter(x => x.id !== id));
              showToast('Post deleted');
              setScreen(postFrom);
            }}
            onLikeChange={(id, on) => {
              setLikedOnline(old => {
                const n = new Set(old);
                if (on) n.add(id);
                else n.delete(id);
                return n;
              });
              setPosts(old => old.map(p => (p.id === id ? { ...p, like_count: Math.max(0, p.like_count + (on ? 1 : -1)) } : p)));
            }}
            needAccount={needAccount}
          />
        </SafeAreaView>
      );
    }

    // FOLLOWERS / FOLLOWING
    if (screen === 'follows' && followsView) {
      return (
        <SafeAreaView style={styles.page}>
          <FollowListScreen
            key={`${followsView.user.id}-${followsView.mode}`}
            userId={followsView.user.id}
            mode={followsView.mode}
            title={`@${followsView.user.username || 'civix.user'}`}
            uid={uid}
            locked={followsView.locked}
            creators={followsView.user.id === uid ? following : undefined}
            onBack={() => setScreen(followsView.from === 'follows' ? 'profile' : followsView.from)}
            onOpenUser={openUser}
            onOpenCreator={name =>
              openPerson({ type: 'creator', creator: { id: name, name: name.replace(/\b\w/g, c => c.toUpperCase()), kind: 'creator', reels: 0, stories: 0 } })
            }
            needAccount={needAccount}
          />
          {renderNav()}
        </SafeAreaView>
      );
    }

    // ACTIVITY
    if (screen === 'activity' && uid) {
      return (
        <SafeAreaView style={styles.page}>
          <ActivityScreen
            uid={uid}
            onBack={goHome}
            onOpenUser={openUser}
            onOpenPost={async id => {
              const { data } = await supabase.from('posts').select(POST_FIELDS).eq('id', id).maybeSingle();
              if (data) openPost(data as any);
            }}
          />
          {renderNav()}
        </SafeAreaView>
      );
    }

    // BLOCKED ACCOUNTS
    if (screen === 'blocked') {
      return (
        <SafeAreaView style={styles.page}>
          <ScrollView contentContainerStyle={styles.scroll}>
            {renderHeader('Blocked accounts', 'They cannot see your posts, follow, message or call you.', () => setScreen('profile'))}
            {!blockedList.length && <Text style={styles.muted}>You have not blocked anyone.</Text>}
            {blockedList.map(b => (
              <View key={b.id} style={[styles.settingsRow, { borderBottomWidth: 0 }]}>
                <UserAvatar profile={b} size={44} />
                <Text style={[styles.settingsText, { marginLeft: 12 }]}>@{b.username || 'civix.user'}</Text>
                <Pressable
                  style={[styles.smallBtn, { paddingHorizontal: 16 }]}
                  onPress={async () => {
                    if (!uid) return;
                    await unblock(uid, b.id);
                    setBlockedList(old => old.filter(x => x.id !== b.id));
                    showToast(`Unblocked @${b.username || 'user'}`);
                  }}
                >
                  <Text style={{ color: T.text, fontWeight: '800' }}>Unblock</Text>
                </Pressable>
              </View>
            ))}
          </ScrollView>
          {renderNav()}
        </SafeAreaView>
      );
    }

    // PRIVACY POLICY
    if (screen === 'privacy') {
      const section = (title: string, text: string) => (
        <View key={title} style={{ marginBottom: 18 }}>
          <Text style={[styles.cardTitle, { marginBottom: 6 }]}>{title}</Text>
          <Text style={styles.body}>{text}</Text>
        </View>
      );
      return (
        <SafeAreaView style={styles.page}>
          <ScrollView contentContainerStyle={styles.scroll}>
            {renderHeader('Privacy policy', 'Last updated: 12 November 2026', () => setScreen('profile'))}
            {section('Who we are', 'CIVIX is a social app made by Hameed in Dubai. This page is a short summary. The full Privacy Policy and Terms of Use are linked at the bottom.')}
            {section('What we keep', 'Your email, @username, name, bio and profile photo; the photos, videos, stories, captions and comments you post; your likes, shares, saves and follows; your messages and call history; and the topics and languages you choose. On your phone we also remember your settings and what you watch in Reels, so Reels can learn what you like. We never ask for your religion, and we do not sell your information.')}
            {section('Locked messages and calls', 'Messages and calls are end-to-end encrypted 🔒. Only the people in the chat can read or hear them – not CIVIX, not our servers.')}
            {section('Who can see it', 'New accounts are private: only followers you approve see your posts and stories. If you make your account public, anyone on CIVIX can see them. Likes and comments are seen by people who can see the post.')}
            {section('Services we use', 'Supabase stores accounts and posts. LiveKit carries calls. Expo and Google Firebase deliver notifications. Render runs the CIVIX server. News, videos, music (Audius), podcasts and recipes (TheMealDB) come from public sources. AI answers are marked as AI.')}
            {section('Your choices', 'Edit your profile, delete posts, comments and stories, switch private / public, block and report people, turn daily notifications off in Settings, or delete your account in Settings → Delete my account (this deletes your profile, posts, comments, likes and chats).')}
            {section('Safety', 'No illegal, sexual, hateful or violent content. Reported content is reviewed and may be removed. CIVIX is for people 13 and older; under 18 needs a parent’s OK. CIVIX coins are just for fun – they are not money.')}
            {[['Read the full Privacy Policy', 'privacy'], ['Read the Terms of Use', 'terms']].map(([t, path]) => (
              <Pressable key={path} onPress={() => Linking.openURL(`${SERVER}/${path}`).catch(() => showToast('Could not open the page'))} style={[styles.settingsRow, { marginBottom: 8 }]}>
                <Ionicons name="open-outline" size={20} color={T.accentLight} />
                <Text style={[styles.settingsText, { flex: 1, marginLeft: 10 }]}>{t}</Text>
              </Pressable>
            ))}
          </ScrollView>
          {renderNav()}
        </SafeAreaView>
      );
    }

    // PROFILE
    if (screen === 'profile') {
      const me = myProfile || (username ? { id: uid || 'me', username, display_name: displayName || null } : null);
      return (
        <SafeAreaView style={styles.page}>
          <ScrollView
            ref={profileScrollRef}
            contentContainerStyle={{ paddingBottom: 30 }}
            refreshControl={<RefreshControl refreshing={false} onRefresh={loadMine} tintColor={T.accent} />}
          >
            <View style={[styles.header, { paddingHorizontal: 18 }]}>
              <Text style={{ color: T.text, fontSize: 20, fontWeight: '900' }}>@{username || 'civix.user'}</Text>
              <View style={{ flexDirection: 'row' }}>
                <Pressable style={styles.iconButton} onPress={() => setScreen('create')}>
                  <Ionicons name="add-circle-outline" size={23} color={T.text} />
                </Pressable>
                {inboxButton()}
              </View>
            </View>

            <View style={{ paddingHorizontal: 18 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
                <Pressable onPress={avatarMenu}>
                  <UserAvatar profile={me} size={86} ring={stories.some(g => g.user.id === uid) ? 'new' : null} />
                  {!myProfile?.avatar_url && (
                    <View style={[{ position: 'absolute', right: 0, bottom: 0, width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: T.bg }, GR]}>
                      <Ionicons name="camera" size={13} color="#FFF" />
                    </View>
                  )}
                </Pressable>
                <View style={{ flex: 1, flexDirection: 'row', marginLeft: 10 }}>
                  <View style={styles.stat}>
                    <Text style={styles.statNumber}>{uid ? myCounts.posts : 0}</Text>
                    <Text style={styles.statLabel}>Posts</Text>
                  </View>
                  <Pressable style={styles.stat} onPress={() => (uid && myProfile ? openFollows(myProfile, 'followers', false) : needAccount())}>
                    <Text style={styles.statNumber}>{uid ? myCounts.followers : 0}</Text>
                    <Text style={styles.statLabel}>Followers</Text>
                  </Pressable>
                  <Pressable style={styles.stat} onPress={() => (uid && myProfile ? openFollows(myProfile, 'following', false) : needAccount())}>
                    <Text style={styles.statNumber}>{(uid ? myCounts.following : 0) + following.length}</Text>
                    <Text style={styles.statLabel}>Following</Text>
                  </Pressable>
                </View>
              </View>

              <Text style={{ color: T.text, fontWeight: '900', fontSize: 16, marginTop: 14 }}>{displayName || username || 'CIVIX user'}</Text>
              {!!bio && <Text style={[styles.body, { marginTop: 4 }]}>{bio}</Text>}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 }}>
                {selectedInterests.slice(0, 6).map(t => (
                  <Text key={t} style={{ color: T.accentLight, fontSize: 12, fontWeight: '700', marginRight: 10, marginBottom: 4 }}>#{t.toLowerCase()}</Text>
                ))}
              </View>

              {!uid && (
                <Pressable
                  style={[styles.card, { flexDirection: 'row', alignItems: 'center', marginTop: 8 }]}
                  onPress={() => {
                    setAccountReturn('profile');
                    setAuthMode('signup');
                    setScreen('account');
                  }}
                >
                  <Ionicons name="person-add-outline" size={22} color={T.accentLight} />
                  <Text style={[styles.body, { marginLeft: 10, flex: 1 }]}>Create your account or sign in to post, follow and message.</Text>
                  <Ionicons name="chevron-forward" size={18} color={T.muted} />
                </Pressable>
              )}

              <View style={{ flexDirection: 'row', marginTop: 4 }}>
                <Pressable style={[styles.secondaryButton, { flex: 1, marginRight: 6, paddingVertical: 11 }]} onPress={() => setScreen('editProfile')}>
                  <Text style={styles.secondaryText}>Edit profile</Text>
                </Pressable>
                <Pressable
                  style={[styles.secondaryButton, { flex: 1, marginLeft: 6, paddingVertical: 11 }]}
                  onPress={() => openMore('share')}
                >
                  <Text style={styles.secondaryText}>Share profile</Text>
                </Pressable>
              </View>
              {/* Private / public – right on your profile (new accounts start private) */}
              {!!uid && !!myProfile && (
                <View style={[styles.settingsRow, { marginTop: 10, borderRadius: 14, backgroundColor: T.surface, paddingHorizontal: 12, borderBottomWidth: 0 }]}>
                  <Ionicons name={myProfile.is_private ? 'lock-closed' : 'earth'} size={20} color={myProfile.is_private ? T.accentLight : T.soft} style={{ width: 30 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.settingsText}>{myProfile.is_private ? 'Private account' : 'Public account'}</Text>
                    <Text style={styles.muted} numberOfLines={2}>
                      {myProfile.is_private ? 'Only followers you approve see your posts and stories' : 'Anyone on CIVIX can see your posts and stories'}
                    </Text>
                  </View>
                  <Switch
                    value={!!myProfile.is_private}
                    onValueChange={on =>
                      on
                        ? setPrivate(true)
                        : Alert.alert('Make your account public?', 'Anyone on CIVIX will be able to see your posts and stories, and follow you without asking. People waiting for approval will be accepted.', [
                          { text: 'Cancel', style: 'cancel' },
                          { text: 'Make public', onPress: () => setPrivate(false) },
                        ])
                    }
                    trackColor={{ true: T.accent, false: T.border }}
                    thumbColor="#FFF"
                  />
                </View>
              )}
            </View>
            {!!myProfile && <HighlightsRow items={myHighlights} user={myProfile} onOpen={g => setHighlightView(g)} />}

            <View style={styles.tabs}>
              {(['posts', 'reposts', 'saved'] as const).map(t => (
                <Pressable key={t} style={[styles.tab, profileTab === t && styles.tabActive]} onPress={() => setProfileTab(t)}>
                  <Ionicons name={t === 'posts' ? 'grid-outline' : t === 'reposts' ? 'repeat-outline' : 'bookmark-outline'} size={21} color={profileTab === t ? T.text : T.muted} />
                </Pressable>
              ))}
            </View>

            {profileTab === 'posts' ? (
              <PostGrid
                posts={myPosts}
                onOpen={openPost}
                empty={
                  <View style={styles.empty}>
                    <Ionicons name="camera-outline" size={46} color={T.muted} />
                    <Text style={[styles.emptyTitle, { marginTop: 8 }]}>Share your first post</Text>
                    <Pressable style={[styles.button, { paddingHorizontal: 30 }]} onPress={() => setScreen('create')}>
                      <Text style={styles.buttonText}>Create a post</Text>
                    </Pressable>
                  </View>
                }
              />
            ) : profileTab === 'reposts' ? (
              myRepostList.length ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 10, paddingTop: 8 }}>
                  {myRepostList.map((r, i) => (
                    <View key={`${r.id}-${i}`} style={{ margin: 4 }}>
                      <ReelCard reel={r} width={(SCREEN_W - 44) / 3} label="🔁" />
                    </View>
                  ))}
                </View>
              ) : (
                <View style={styles.empty}>
                  <Ionicons name="repeat-outline" size={44} color={T.muted} />
                  <Text style={[styles.emptyTitle, { marginTop: 8 }]}>No reposts yet</Text>
                  <Text style={[styles.muted, { textAlign: 'center' }]}>Tap 🔁 on any reel to share it with your followers.</Text>
                </View>
              )
            ) : savedArticles.length || savedPostsList.length ? (
              <View style={{ paddingTop: 2 }}>
                <PostGrid posts={savedPostsList} onOpen={openPost} />
                {savedArticles.some(a => a.videoUrl) && (
                  <>
                    <Text style={[styles.sectionTitle, { marginHorizontal: 18, marginTop: 14 }]}>⭐ Saved reels · Watch later</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14 }}>
                      {savedArticles.filter(a => a.videoUrl).map((a, i, arr) => (
                        <Pressable key={a.id} onPress={() => openReelsList(arr, i, 'Saved reels')} style={{ marginRight: 8 }}>
                          <View pointerEvents="none"><ReelCard reel={liteReel(a)} width={120} label="⭐" /></View>
                        </Pressable>
                      ))}
                    </ScrollView>
                  </>
                )}
                {savedArticles.some(a => !a.videoUrl) && (
                  <Text style={[styles.sectionTitle, { marginHorizontal: 18, marginTop: 14 }]}>Saved news</Text>
                )}
                {savedArticles.filter(a => !a.videoUrl).map(a => <CompactRow key={a.id} article={a} onOpen={openArticle} />)}
              </View>
            ) : (
              <View style={styles.empty}>
                <Ionicons name="bookmark-outline" size={44} color={T.muted} />
                <Text style={[styles.emptyTitle, { marginTop: 8 }]}>Nothing saved yet</Text>
                <Text style={[styles.muted, { textAlign: 'center' }]}>Tap 🔖 on any post, or ☆ Save on any story, to keep it here.</Text>
              </View>
            )}

            {/* Settings */}
            <View style={{ paddingHorizontal: 18, marginTop: 20 }}>
              <Text style={styles.sectionTitle}>Settings</Text>
              {!!uid && (
                <View style={styles.settingsRow}>
                  <Ionicons name="notifications-outline" size={21} color={T.soft} style={{ width: 34 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.settingsText}>Daily notifications</Text>
                    <Text style={styles.muted} numberOfLines={2}>Morning goals, today's news, daily quiz and "your day" (3–4 a day)</Text>
                  </View>
                  <Switch
                    value={dailyPush}
                    onValueChange={async on => {
                      setDailyPush(on);
                      const { error } = await supabase.from('profiles').update({ daily_push: on }).eq('id', uid);
                      if (error) setDailyPush(!on);
                      else showToast(on ? '🔔 Daily notifications on' : 'Daily notifications off');
                    }}
                    trackColor={{ true: T.accent, false: T.border }}
                    thumbColor="#FFF"
                  />
                </View>
              )}
              {!!uid && (
                <View style={styles.settingsRow}>
                  <Ionicons name="lock-closed-outline" size={21} color={T.soft} style={{ width: 34 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.settingsText}>Private account</Text>
                    <Text style={styles.muted} numberOfLines={2}>Only followers you approve see your posts and stories</Text>
                  </View>
                  <Switch
                    value={!!myProfile?.is_private}
                    onValueChange={setPrivate}
                    trackColor={{ true: T.accent, false: T.border }}
                    thumbColor="#FFF"
                  />
                </View>
              )}
              {!!uid && (
                <View style={styles.settingsRow}>
                  <Ionicons name="radio-button-on-outline" size={21} color={T.soft} style={{ width: 34 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.settingsText}>Show when I'm active</Text>
                    <Text style={styles.muted} numberOfLines={2}>If off, you also can't see when others were active</Text>
                  </View>
                  <Switch value={chatPriv.last} onValueChange={v => setChatPrivacy('last', v)} trackColor={{ true: T.accent, false: T.border }} thumbColor="#FFF" />
                </View>
              )}
              {!!uid && (
                <View style={styles.settingsRow}>
                  <Ionicons name="checkmark-done-outline" size={21} color={T.soft} style={{ width: 34 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.settingsText}>Read receipts ("Seen")</Text>
                    <Text style={styles.muted} numberOfLines={2}>If off, people don't see "Seen" on their messages to you</Text>
                  </View>
                  <Switch value={chatPriv.read} onValueChange={v => setChatPrivacy('read', v)} trackColor={{ true: T.accent, false: T.border }} thumbColor="#FFF" />
                </View>
              )}
              {([
                ...(uid ? [['bookmark-outline', 'Saved & folders', 'Posts, reels, news, songs and recipes you saved', () => setScreen('saved')]] : []),
                ['shield-outline', 'Safety centre', 'Privacy, blocking, reporting, scams and help', () => setScreen('safety')],
                ...(uid ? [['finger-print-outline', 'My data & privacy', 'See exactly what CIVIX keeps and your settings', () => setScreen('mydata')]] : []),
                ['call-outline', 'Fix calls on this phone', 'Ringing, pop-up and lock-screen checklist + test call', showCallHelp],
                ['stats-chart-outline', 'Weekly recap', 'Your posts, likes, followers and favourite topics this week', showWeeklyRecap],
                ...(uid ? [['download-outline', 'Download my data', 'Get a copy of your profile, posts, followers and saved items', exportMyData]] : []),
                ['flash-off-outline', 'Reduce motion', isReduceMotion() ? 'On: glow is still and the logo does not move' : 'Off: glowing buttons and logo animation', () => { setReduceMotion(!isReduceMotion()); showToast(isReduceMotion() ? 'Motion reduced ✓ (fully applies next time you open CIVIX)' : 'Animations are back ✓'); }],
                ...(uid && username ? [['qr-code-outline', 'My CIVIX card', 'A QR code people scan to open your profile', () => setCardOpen(true)]] : []),
                ['pulse-outline', 'CIVIX status', 'Is everything working right now?', () => setScreen('status')],
                ['cloud-download-outline', 'Check for updates', 'Get the newest CIVIX now', async () => {
                  showToast('Checking for updates…');
                  const r = await checkForUpdatesNow();
                  if (r === 'latest') Alert.alert('CIVIX is up to date ✓', 'You have the newest version.');
                  else if (r === 'error') Alert.alert('Could not check', 'Check your internet and try again.');
                }],
                ['color-palette-outline', 'App look', LOOK === 'midnight' ? 'Midnight (deep navy)' : 'Aurora (CIVIX dark)', () =>
                  Alert.alert('App look', 'Pick how CIVIX looks. CIVIX restarts once to change it.', [
                    { text: '🌌 Aurora (CIVIX dark)', onPress: () => LOOK !== 'black' && setLook('black') },
                    { text: '🌃 Midnight (deep navy)', onPress: () => LOOK !== 'midnight' && setLook('midnight') },
                    { text: 'Cancel', style: 'cancel' },
                  ])],
                ['options-outline', 'Your topics', `${selectedInterests.length} chosen`, () => setScreen('interests')],
                ['language-outline', 'Your languages', selectedLanguages.map(languageName).join(', '), () => setScreen('languages')],
                ['people-outline', 'Creators you follow', following.length ? `${following.length} creators` : 'Tap Follow on any creator', () => setScreen('explore')],
                ['chatbubble-ellipses-outline', 'Messages', 'Chats, calls and invites', () => setScreen('inbox')],
                ...(uid ? [['shield-checkmark-outline', 'Security', 'Encryption backup · 2-step login · log out everywhere', () => setSecurityOpen(true)]] : []),
                ['sparkles-outline', "What's new", 'See everything in the latest update', () => whatsNew.open()],
                ['apps-outline', 'More in CIVIX', 'Communities · market · quiz · events · diary · insights…', () => openMore('menu')],
                ['options-outline', 'Comfort settings', 'Data saver · screen-time reminder · hide likes', () => openMore('comfort')],
                ['film-outline', 'Reset Reels', 'Start learning your taste again', resetReelsTaste],
                ['cloud-download-outline', 'Offline reels', offlineBusy || 'Save reels to watch without internet', offlineMenu],
                ...(uid
                  ? [['ban-outline', 'Blocked accounts', 'People you blocked', () => {
                    loadMyBlocks(uid).then(setBlockedList).catch(() => { });
                    setScreen('blocked');
                  }]]
                  : []),
                ...(uid
                  ? [['notifications-outline', 'Test notifications', 'Check that calls and messages reach you when CIVIX is closed', () => {
                    setSheet({
                      title: 'Test notifications',
                      sub: 'Tap one, then close CIVIX fully (swipe it away). In 10 seconds you should get a notification.',
                      options: [
                        { label: 'Test a message', icon: 'chatbubble' as const, onPress: async () => { const err = await testNotifications('message'); if (err) Alert.alert('Not ready', err); else showToast('Now close CIVIX — wait 10 seconds'); } },
                        { label: 'Test a call', icon: 'call' as const, onPress: async () => { const err = await testNotifications('call'); if (err) Alert.alert('Not ready', err); else showToast('Now close CIVIX — wait 10 seconds'); } },
                        { label: 'Phone settings for CIVIX', icon: 'settings' as const, onPress: () => Linking.openSettings().catch(() => { }) },
                      ],
                    });
                  }]]
                  : []),
                ...(uid
                  ? [['person-add-outline', 'Follow requests', 'Accept or delete people who want to follow you', () => setScreen('activity')],
                    ['finger-print-outline', chatLock ? 'Messages lock: ON' : 'Messages lock: OFF', 'Use your fingerprint / face to open Messages', toggleChatLock]]
                  : []),
                ['book-outline', 'How to use CIVIX', 'A quick guide to every button and feature', tour.open],
                ['document-text-outline', 'Privacy policy', 'How CIVIX uses your information', () => setScreen('privacy')],
                ['reader-outline', 'Terms of Use', 'The rules for using CIVIX', () => Linking.openURL(`${SERVER}/terms`).catch(() => showToast('Could not open the page'))],
                ...(uid
                  ? [['log-out-outline', 'Sign out', 'Sign out of your CIVIX account', () => {
                    Alert.alert('Sign out?', undefined, [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Sign out',
                        style: 'destructive',
                        onPress: async () => {
                          await forgetThisPhone();
                          await supabase.auth.signOut();
                          showToast('Signed out');
                        },
                      },
                    ]);
                  }]]
                  : []),
                ['refresh-outline', 'Reset this device', 'Clear everything on this phone', resetLocalSession],
                ...(uid ? [['trash-outline', 'Delete my account', 'Delete your account and everything in it', deleteAccount]] : []),
              ] as [string, string, string, () => void][]).map(([icon, title, sub, onPress]) => (
                <Pressable key={title} style={styles.settingsRow} onPress={onPress}>
                  <Ionicons name={icon as any} size={21} color={T.soft} style={{ width: 34 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.settingsText}>{title}</Text>
                    <Text style={styles.muted} numberOfLines={1}>{sub}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={T.muted} />
                </Pressable>
              ))}
              <Text style={[styles.muted, { textAlign: 'center', marginTop: 20 }]}>CIVIX · powered by <Text style={{ color: T.accent, fontWeight: '900', fontStyle: 'italic' }}>HM</Text></Text>
            </View>
          </ScrollView>
          {renderNav()}
        </SafeAreaView>
      );
    }

    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.center}>
          <Logo />
          <Text style={[styles.body, { marginTop: 16 }]}>Something went wrong.</Text>
          <Pressable style={[styles.button, { paddingHorizontal: 30 }]} onPress={goHome}>
            <Text style={styles.buttonText}>Go to Home</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <ScreenFade k={screen}>{renderScreen()}</ScreenFade>
      {/* 🎵 the music player (full or small floating) – stays while you use the rest of CIVIX */}
      <MusicLayer />
      {storyOpen !== null && stories[storyOpen] && (
        <StoryViewer
          groups={stories}
          start={storyOpen}
          me={uid}
          onClose={() => setStoryOpen(null)}
          onSeen={markStorySeen}
          onDeleted={() => loadStories().then(setStories).catch(() => { })}
          onOpenUser={openUser}
          seen={seenStories}
        />
      )}
      {!!storyDraft && (
        <StoryEditor picked={storyDraft} busy={storyUploading} onCancel={() => !storyUploading && setStoryDraft(null)} onShare={shareStory} />
      )}
      {!!sheet && <ActionSheet data={sheet} onClose={() => setSheet(null)} />}
      <WhatsNew visible={whatsNew.show} onClose={whatsNew.close} />
      {/* 🪪 My CIVIX card */}
      <Modal visible={cardOpen} transparent animationType="fade" onRequestClose={() => setCardOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', padding: 26 }} onPress={() => setCardOpen(false)}>
          <Pressable style={{ borderRadius: 24, padding: 22, alignItems: 'center', backgroundColor: '#0E0E10', borderWidth: 1, borderColor: '#222226' }}>
            <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 26, letterSpacing: 6 }}>CIVIX</Text>
            <View style={{ backgroundColor: '#FFF', borderRadius: 20, padding: 14, marginTop: 16 }}>
              <Image source={{ uri: `https://api.qrserver.com/v1/create-qr-code/?size=480x480&margin=0&data=${encodeURIComponent(`${SERVER}/u/${username}`)}` }} style={{ width: 210, height: 210 }} />
            </View>
            <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 20, marginTop: 14 }}>@{username}</Text>
            {!!displayName && <Text style={{ color: 'rgba(255,255,255,0.85)', marginTop: 2 }}>{displayName}</Text>}
            <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 12, marginTop: 10, textAlign: 'center' }}>Scan to open my CIVIX profile. Only your username and name are on this card.</Text>
            <Pressable onPress={() => Share.share({ message: `Find me on CIVIX: @${username}\n${SERVER}/u/${username}` }).catch(() => { })} style={{ marginTop: 14, backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: 16, paddingHorizontal: 20, paddingVertical: 10 }}>
              <Text style={{ color: '#FFF', fontWeight: '900' }}>Share my card link</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
      <Tour
        visible={tour.show}
        onClose={tour.close}
        onGo={g => {
          if (g === 'hub') openHub('');
          else if (g === 'more') openMore('menu');
          else if (g === 'settings') setScreen('profile');
          else {
            if (g === 'reels') setReelsOverride(null);
            setScreen(g);
          }
        }}
      />
      <KeyGate uid={uid} />
      <MfaGate uid={uid} />
      {securityOpen && !!uid && <SecurityCenter uid={uid} onClose={() => setSecurityOpen(false)} />}
      {!!highlightView && (
        <StoryViewer
          groups={[highlightView]}
          start={0}
          me={null}
          onClose={() => setHighlightView(null)}
          onSeen={() => { }}
          onDeleted={() => setHighlightView(null)}
          onOpenUser={openUser}
        />
      )}
      {!!commentReel && (
        <ReelComments
          reel={liteReel(commentReel)}
          uid={uid}
          ownerId={commentReel.civixUser?.id || null}
          onClose={() => setCommentReel(null)}
          onChanged={() => setReelBump(b => b + 1)}
          needAccount={needAccount}
          onOpenUser={name => {
            setCommentReel(null);
            supabase.from('profiles').select(PROFILE_FIELDS).eq('username', name.toLowerCase()).maybeSingle().then(({ data }) => data && openUser(data as Profile));
          }}
        />
      )}
      {!!sendReel && !!uid && (
        <SendReelSheet reel={liteReel(sendReel)} uid={uid} onClose={() => setSendReel(null)} />
      )}
      <TasteSheet
        visible={tasteOpen}
        taste={tasteRef.current}
        onClose={() => setTasteOpen(false)}
        onChange={t => {
          tasteRef.current = t;
          saveTaste();
          setRankedReels(rankReels(rankedRef.current));
        }}
        onReset={() => {
          setTasteOpen(false);
          resetReelsTaste();
        }}
      />
      <CircleManager
        visible={circleManageOpen}
        uid={uid}
        onClose={() => setCircleManageOpen(false)}
        startId={circleFilter}
      />
      <InviteCodeSheet
        visible={inviteOpen}
        onClose={() => setInviteOpen(false)}
        onJoined={() => loadSocial()}
      />
      {!!photoOpen && <PhotoViewer item={photoOpen} onClose={() => setPhotoOpen(null)} onHide={hidePhoto} />}
      {!!toast && (
        <Animated.View pointerEvents="none" style={[styles.toast, { opacity: toastOpacity }]}>
          <Text style={{ color: T.text, fontWeight: '800' }}>{toast}</Text>
        </Animated.View>
      )}
    </View>
  );
}

// A simple menu that slides up from the bottom (instead of Android's boxy pop-up)
type SheetData = {
  title: string;
  sub?: string;
  options: { label: string; icon: keyof typeof Ionicons.glyphMap; onPress: () => void; danger?: boolean }[];
};
function ActionSheet({ data, onClose }: { data: SheetData; onClose: () => void }) {
  const run = (fn: () => void) => {
    onClose();
    setTimeout(fn, 280); // let the menu close first
  };
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' }} onPress={onClose} />
      <View style={{ backgroundColor: T.surface, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingTop: 10, paddingBottom: 28, paddingHorizontal: 16 }}>
        <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: '#3A3A3C', marginBottom: 14 }} />
        <Text style={{ color: T.text, fontSize: 17, fontWeight: '900', textAlign: 'center' }}>{data.title}</Text>
        {!!data.sub && <Text style={{ color: T.muted, fontSize: 13, textAlign: 'center', marginTop: 4 }}>{data.sub}</Text>}
        <View style={{ marginTop: 14 }}>
          {data.options.map(o => (
            <Pressable
              key={o.label}
              onPress={() => run(o.onPress)}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', paddingVertical: 13, paddingHorizontal: 10, borderRadius: 14, backgroundColor: pressed ? T.surface2 : 'transparent' })}
            >
              <View style={[{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginRight: 14 }, o.danger ? { backgroundColor: 'rgba(255,48,64,0.15)' } : GR]}>
                <Ionicons name={o.icon} size={21} color={o.danger ? T.like : '#FFF'} />
              </View>
              <Text style={{ color: o.danger ? T.like : T.text, fontSize: 16, fontWeight: '700' }}>{o.label}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable onPress={onClose} style={{ marginTop: 8, paddingVertical: 14, borderRadius: 14, backgroundColor: T.surface2, alignItems: 'center' }}>
          <Text style={{ color: T.text, fontWeight: '800' }}>Cancel</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

// If something breaks, show the error on screen instead of closing the app
class CrashGuard extends React.Component<{ children: React.ReactNode }, { error: Error | null; key: number }> {
  state = { error: null as Error | null, key: 0 };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error, info: any) {
    console.log('CIVIX crash:', error?.message, info?.componentStack);
    reportError(error, String(info?.componentStack || '').split('\n').filter(Boolean)[0]?.trim() || 'screen');
  }
  render() {
    const e = this.state.error;
    if (!e) return <React.Fragment key={this.state.key}>{this.props.children}</React.Fragment>;
    const text = `${e.name}: ${e.message}\n${String(e.stack || '').split('\n').slice(0, 6).join('\n')}`;
    return (
      <View style={{ flex: 1, backgroundColor: '#000', padding: 24, paddingTop: 70 }}>
        <Text style={{ color: '#FFF', fontSize: 22, fontWeight: '900' }}>Oops, something broke 😅</Text>
        <Text style={{ color: '#AAA', marginTop: 8, lineHeight: 20 }}>Take a photo of this screen and send it to Claude.</Text>
        <ScrollView style={{ marginTop: 16, maxHeight: 320, backgroundColor: '#121212', borderRadius: 12, padding: 12 }}>
          <Text selectable style={{ color: '#FF8FB4', fontSize: 12 }}>{text}</Text>
        </ScrollView>
        <Pressable
          onPress={() => this.setState(s => ({ error: null, key: s.key + 1 }))}
          style={{ marginTop: 18, backgroundColor: '#FF2D78', borderRadius: 14, padding: 15, alignItems: 'center' }}
        >
          <Text style={{ color: '#FFF', fontWeight: '900' }}>Try again</Text>
        </Pressable>
      </View>
    );
  }
}

// Smooth screen changes: each new screen fades in softly (no hard "jump")
function ScreenFade({ k, children }: { k: string; children: React.ReactNode }) {
  const v = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    v.setValue(0.25);
    Animated.timing(v, { toValue: 1, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [k, v]);
  return <Animated.View style={{ flex: 1, opacity: v }}>{children}</Animated.View>;
}

export default function App() {
  const [intro, setIntro] = useState(true);
  return (
    <CallProvider>
      <PodcastProvider>
      <StatusBar style="light" />
      <View style={{ flex: 1 }}>
        <CrashGuard>
          <CivixApp />
        </CrashGuard>
      </View>
      {intro && <SplashIntro onDone={() => setIntro(false)} />}
      <UpdateGate />
      </PodcastProvider>
      <DialogHost />
    </CallProvider>
  );
}
