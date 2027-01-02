'use client';

import { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { FacePicker, ColorStudio, STAMP_OPTIONS, VIEW_ICONS, singleAvatar } from '@/components/RosterDesign';
import { supabase } from '@/lib/supabase';
import { getChineseTraditionalFestivals, getQueenslandPublicHolidays, type CalendarHoliday } from '@/lib/publicHolidays';
import { getGregorianDatesForLunarBirthday } from '@/lib/chineseLunar';

const APP_VERSION = '0.12.0';

type Profile = {
  id: string;
  username: string;
  display_name: string;
  display_name_zh?: string | null;
  avatar_icon?: string | null;
  can_manage_own_shifts: boolean;
  can_manage_all_shifts: boolean;
  can_manage_users: boolean;
  is_roster_public: boolean;
  color: string;
};

type ShiftType = {
  id: string;
  user_id: string;
  name: string;
  short_code: string;
  start_time: string | null;
  end_time: string | null;
  color: string;
};

type RosterEntry = {
  id: string;
  user_id: string;
  shift_type_id: string;
  shift_date: string;
  notes: string | null;
  stamp?: 'TL' | 'Extra' | 'Casual' | null;
  shift_types?: ShiftType;
  profiles?: Profile;
};

type StickyNote = { id: string; user_id: string; note_date: string; content: string; is_public: boolean; show_on_calendar?: boolean; profiles?: Profile };
type FamilyBirthday = {
  id: string;
  name: string;
  birth_month: number;
  birth_day: number;
  is_lunar: boolean;
  is_leap_month: boolean;
};
type ViewMode = 'month' | 'fortnight' | 'week' | 'day' | 'year';
type Lang = 'en' | 'zh' | 'ja';

const TRANSLATIONS: Record<
  Lang,
  {
    appTitle: string;
    shiftTypesBtn: string;
    closeBtn: string;
    usersBtn: string;
    logoutBtn: string;
    privacyVisibleLabel: string;
    privacyHiddenLabel: string;
    createShiftTypeTitle: string;
    editShiftTypeTitle: string;
    cancelEditBtn: string;
    personLabel: string;
    shiftNameLabel: string;
    shiftNamePlaceholder: string;
    shortCodeLabel: string;
    shortCodePlaceholder: string;
    colorLabel: string;
    saveTypeBtn: string;
    updateTypeBtn: string;
    editBtn: string;
    deleteBtn: string;
    deleteModeBtn: string;
    deleteModeActiveBtn: string;
    deleteModeHint: string;
    allDayLabel: string;
    startLabel: string;
    endLabel: string;
    allDayText: string;
    todayBtn: string;
    showAllBtn: string;
    views: Record<ViewMode, string>;
    weekdaysShort: string[];
    scheduleFor: string;
    noShiftsDay: string;
    removeBtn: string;
    selectedDateLabel: string;
    noShiftsDate: string;
    placeHintActive: string;
    notePlaceholder: string;
    hintCreateTypes: string;
    confirmDeleteType: string;
    loading: string;
    locale: string;
  }
> = {
  en: {
    appTitle: 'Roster',
    shiftTypesBtn: 'Shifts',
    closeBtn: 'Close',
    usersBtn: 'Users',
    logoutBtn: 'Exit',
    privacyVisibleLabel: 'Visible',
    privacyHiddenLabel: 'Hidden',
    createShiftTypeTitle: 'Create Shift Type',
    editShiftTypeTitle: 'Edit Shift Type',
    cancelEditBtn: 'Cancel',
    personLabel: 'Person',
    shiftNameLabel: 'Shift Name',
    shiftNamePlaceholder: 'e.g. Morning, Night',
    shortCodeLabel: 'Shift Code',
    shortCodePlaceholder: 'e.g. MORN-12, N12',
    colorLabel: 'Color',
    saveTypeBtn: 'Add',
    updateTypeBtn: 'Update',
    editBtn: 'Edit',
    deleteBtn: 'Delete',
    deleteModeBtn: 'Delete',
    deleteModeActiveBtn: 'Done',
    deleteModeHint: 'Tap a shift on any day to delete it.',
    allDayLabel: 'All-Day / No Fixed Hours',
    startLabel: 'Start:',
    endLabel: 'End:',
    allDayText: 'All Day',
    todayBtn: 'Today',
    showAllBtn: 'All',
    views: { month: 'Monthly', fortnight: 'Fortnightly', week: 'Weekly', day: 'Daily', year: 'Yearly' },
    weekdaysShort: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'],
    scheduleFor: 'Schedule for',
    noShiftsDay: 'No shifts rostered on this day.',
    removeBtn: 'Remove',
    selectedDateLabel: 'Day Details',
    noShiftsDate: 'No shifts on this date.',
    placeHintActive: 'Tap any day block to place shift.',
    notePlaceholder: 'Note (optional)...',
    hintCreateTypes: 'Tap "+ Shifts" to create shift types.',
    confirmDeleteType: 'Delete this shift type? Calendar shifts using it will also be removed.',
    loading: 'Loading...',
    locale: 'en-AU',
  },
  zh: {
    appTitle: '排班',
    shiftTypesBtn: '班次',
    closeBtn: '关闭',
    usersBtn: '用户',
    logoutBtn: '退出',
    privacyVisibleLabel: '已公开',
    privacyHiddenLabel: '已隐藏',
    createShiftTypeTitle: '创建班次类型',
    editShiftTypeTitle: '编辑班次类型',
    cancelEditBtn: '取消',
    personLabel: '人员',
    shiftNameLabel: '班次名称',
    shiftNamePlaceholder: '例如：早班、夜班',
    shortCodeLabel: '班次代码',
    shortCodePlaceholder: '例如：早班12H、N12',
    colorLabel: '颜色',
    saveTypeBtn: '添加',
    updateTypeBtn: '更新',
    editBtn: '编辑',
    deleteBtn: '删除',
    deleteModeBtn: '删除',
    deleteModeActiveBtn: '完成',
    deleteModeHint: '点击日历中的某个班次即可删除。',
    allDayLabel: '全天 / 无固定时间',
    startLabel: '开始：',
    endLabel: '结束：',
    allDayText: '全天',
    todayBtn: '今',
    showAllBtn: '全部',
    views: { month: '月视图', fortnight: '双周视图', week: '周视图', day: '日视图', year: '年视图' },
    weekdaysShort: ['周一', '周二', '周三', '周四', '周五', '周六', '周日'],
    scheduleFor: '排班详情：',
    noShiftsDay: '当天暂无排班。',
    removeBtn: '移除',
    selectedDateLabel: '日期详情',
    noShiftsDate: '此日期暂无班次。',
    placeHintActive: '点击日历日期即可放置班次。',
    notePlaceholder: '备注（可选）...',
    hintCreateTypes: '请先点击“+ 班次”创建彩色班次类型。',
    confirmDeleteType: '确定删除此班次类型？日历中使用该班次的记录也会删除。',
    loading: '加载中...',
    locale: 'zh-CN',
  },
  ja: {
    appTitle: 'シフト',
    shiftTypesBtn: '種別',
    closeBtn: '閉じる',
    usersBtn: 'ユーザー',
    logoutBtn: '終了',
    privacyVisibleLabel: '公開中',
    privacyHiddenLabel: '非公開',
    createShiftTypeTitle: 'シフト種別の作成',
    editShiftTypeTitle: 'シフト種別の編集',
    cancelEditBtn: 'キャンセル',
    personLabel: '担当者',
    shiftNameLabel: 'シフト名',
    shiftNamePlaceholder: '例：日勤、夜勤',
    shortCodeLabel: 'シフトコード',
    shortCodePlaceholder: '例：DAY-12、N12',
    colorLabel: 'カラー',
    saveTypeBtn: '追加',
    updateTypeBtn: '更新',
    editBtn: '編集',
    deleteBtn: '削除',
    deleteModeBtn: '削除',
    deleteModeActiveBtn: '完了',
    deleteModeHint: 'カレンダー上のシフトをタップすると削除されます。',
    allDayLabel: '終日 / 時間指定なし',
    startLabel: '開始：',
    endLabel: '終了：',
    allDayText: '終日',
    todayBtn: '今日',
    showAllBtn: '全員',
    views: { month: '月間', fortnight: '2週間', week: '週間', day: '日間', year: '年間' },
    weekdaysShort: ['月', '火', '水', '木', '金', '土', '日'],
    scheduleFor: 'スケジュール：',
    noShiftsDay: 'この日のシフトはありません。',
    removeBtn: '削除',
    selectedDateLabel: '日付詳細',
    noShiftsDate: 'この日にシフトはありません。',
    placeHintActive: '日付をタップしてシフトを配置します。',
    notePlaceholder: 'メモ（任意）...',
    hintCreateTypes: '先に「+ 種別」からシフトを作成してください。',
    confirmDeleteType: 'このシフト種別を削除しますか？関連する予定も削除されます。',
    loading: '読み込み中...',
    locale: 'ja-JP',
  },
};


const UI_LABELS: Record<string, { zh: string; ja: string }> = {
  'Profile': { zh: '个人资料', ja: 'プロフィール' },
  'My profile': { zh: '我的资料', ja: 'マイプロフィール' },
  'Display name': { zh: '显示名称', ja: '表示名' },
  'My colour': { zh: '我的颜色', ja: '自分の色' },
  'My icon': { zh: '我的图标', ja: '自分のアイコン' },
  'Change password (optional)': { zh: '修改密码（可选）', ja: 'パスワード変更（任意）' },
  'Leave both blank to keep your existing password.': { zh: '留空则保留当前密码。', ja: '空欄なら現在のパスワードを維持します。' },
  'Save changes': { zh: '保存更改', ja: '変更を保存' },
  'Saving...': { zh: '保存中…', ja: '保存中…' },
  'Notes / stamp': { zh: '备注／标记', ja: 'メモ／スタンプ' },
  'Shift notes and stamp': { zh: '班次备注与标记', ja: 'シフトメモとスタンプ' },
  'Stamp': { zh: '标记', ja: 'スタンプ' },
  'Shift note': { zh: '班次备注', ja: 'シフトメモ' },
  'None': { zh: '无', ja: 'なし' },
  'Cancel': { zh: '取消', ja: 'キャンセル' },
  'Save': { zh: '保存', ja: '保存' },
  'Connected': { zh: '在线', ja: '接続中' },
  'Offline': { zh: '离线', ja: 'オフライン' },
  'Date sticky notes': { zh: '日期便签', ja: '日付の付箋' },
  'Show others': { zh: '显示其他人的便签', ja: '他の人の付箋を表示' },
  'Shared': { zh: '共享', ja: '共有' },
  'Private': { zh: '私密', ja: '非公開' },
  'Edit': { zh: '编辑', ja: '編集' },
  'Delete': { zh: '删除', ja: '削除' },
  'Visible to others': { zh: '对其他人可见', ja: '他の人に公開' },
  'Show on calendar': { zh: '在日历上显示', ja: 'カレンダーに表示' },
  'Update note': { zh: '更新便签', ja: '付箋を更新' },
  '+ Add note': { zh: '＋添加便签', ja: '＋付箋を追加' },
  'Cancel edit': { zh: '取消编辑', ja: '編集をキャンセル' },
  'User': { zh: '用户', ja: 'ユーザー' },
  'Close': { zh: '关闭', ja: '閉じる' },
  'Online': { zh: '在线', ja: 'オンライン' },
  'Clear selected shift': { zh: '清除选中班次', ja: '選択したシフトを解除' },
  'Optional note...': { zh: '可选备注…', ja: '任意のメモ…' },
  'Write a sticky note for this date...': { zh: '为此日期写便签…', ja: 'この日付の付箋を入力…' },
  'New password (8+ characters)': { zh: '新密码（至少8个字符）', ja: '新しいパスワード（8文字以上）' },
  'Confirm new password': { zh: '确认新密码', ja: '新しいパスワードを確認' },
  'Choose whose roster is visible': { zh: '选择显示谁的排班', ja: '表示する人のシフトを選択' },
  'Open roster settings': { zh: '打开排班设置', ja: 'シフト設定を開く' },
  'Calendar view': { zh: '日历视图', ja: 'カレンダー表示' },
  'Previous period': { zh: '上一时段', ja: '前の期間' },
  'Next period': { zh: '下一时段', ja: '次の期間' },
  'Edit shift details': { zh: '编辑班次详情', ja: 'シフト詳細を編集' },
  'Visible rosters': { zh: '可见排班', ja: '表示するシフト' },
  'Close profile': { zh: '关闭个人资料', ja: 'プロフィールを閉じる' },
  'Choose a shift to place': { zh: '选择要添加的班次', ja: '追加するシフトを選択' },
  'Swipe to choose a shift': { zh: '滑动选择班次', ja: 'スワイプしてシフトを選択' },
  'Date has sticky notes': { zh: '此日期有便签', ja: 'この日に付箋があります' },
  'Sticky notes': { zh: '便签', ja: '付箋' },
  'All Day': { zh: '全天', ja: '終日' },
  'Live': { zh: '实时', ja: 'ライブ' },
  'Syncing': { zh: '同步中', ja: '同期中' },
  'Choose calendar month': { zh: '选择月份', ja: '月を選択' },
};
const toYMD = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const formatTime = (t: string | null, allDayText: string) => (t ? t.slice(0, 5) : allDayText);

export default function RosterCalendarPage() {
  const [me, setMe] = useState<Profile | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [shiftTypes, setShiftTypes] = useState<ShiftType[]>([]);
  const [entries, setEntries] = useState<RosterEntry[]>([]);
  const [familyBirthdays, setFamilyBirthdays] = useState<FamilyBirthday[]>([]);
  const [birthdayLoadError, setBirthdayLoadError] = useState('');
  const [stickyNotes, setStickyNotes] = useState<StickyNote[]>([]);
  const [showOthersNotes, setShowOthersNotes] = useState(true);
  const [uiThemeMode, setUiThemeMode] = useState<'default'|'user'|'custom'>('user');
  const [uiThemeCustom, setUiThemeCustom] = useState('#3b82f6');
  const [themeLoadedFor, setThemeLoadedFor] = useState<string | null>(null);
  const [stickyDraft, setStickyDraft] = useState('');
  const [stickyPublic, setStickyPublic] = useState(true);
  const [stickyOnCalendar, setStickyOnCalendar] = useState(false);
  const [editingStickyId, setEditingStickyId] = useState<string | null>(null);
  const [editingShift, setEditingShift] = useState<RosterEntry | null>(null);
  const [shiftNoteDraft, setShiftNoteDraft] = useState('');
  const [shiftStampDraft, setShiftStampDraft] = useState('');
  const [noteError, setNoteError] = useState('');
  const [stickyLoadError, setStickyLoadError] = useState('');

  const [lang, setLang] = useState<Lang>('en');
  const t = TRANSLATIONS[lang];
  const ui = (label: string) => lang === 'zh' ? (UI_LABELS[label]?.zh || label) : lang === 'ja' ? (UI_LABELS[label]?.ja || label) : label;

  const [dynamicDict, setDynamicDict] = useState<Record<string, Record<string, string>>>({});

  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [cursorDate, setCursorDate] = useState<Date>(new Date());
  const [selectedDate, setSelectedDate] = useState<string>(toYMD(new Date()));
  const calendarYear = cursorDate.getFullYear();
  const publicHolidays = useMemo(() => {
    const all: Record<string, CalendarHoliday[]> = {};
    for (const year of [calendarYear - 1, calendarYear, calendarYear + 1]) {
      for (const holidayMap of [getQueenslandPublicHolidays(year), getChineseTraditionalFestivals(year)]) {
        for (const [date, holidays] of Object.entries(holidayMap)) {
          all[date] = [...(all[date] || []), ...holidays];
        }
      }
    }
    for (const birthday of familyBirthdays) {
      for (const year of [calendarYear - 1, calendarYear, calendarYear + 1]) {
        if (birthday.is_lunar) {
          const dateKeys = getGregorianDatesForLunarBirthday(
            year,
            birthday.birth_month,
            birthday.birth_day,
            birthday.is_leap_month,
          );
          for (const dateKey of dateKeys) {
            all[dateKey] = [...(all[dateKey] || []), { name: `${birthday.name}'s Birthday (Lunar)`, icon: '🎂' }];
          }
          continue;
        }
        const date = new Date(year, birthday.birth_month - 1, birthday.birth_day, 12);
        if (date.getMonth() !== birthday.birth_month - 1 || date.getDate() !== birthday.birth_day) continue;
        const dateKey = toYMD(date);
        all[dateKey] = [...(all[dateKey] || []), { name: `${birthday.name}'s Birthday`, icon: '🎂' }];
      }
    }
    return all;
  }, [calendarYear, familyBirthdays]);
  const [showDayModal, setShowDayModal] = useState(false);
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [showMobileViewPicker, setShowMobileViewPicker] = useState(false);
  const [pickYear, setPickYear] = useState(new Date().getFullYear());
  const [pickMonth, setPickMonth] = useState(new Date().getMonth());
  const [notePreview, setNotePreview] = useState<{notes: StickyNote[]; x:number; y:number}|null>(null);

  const [visibleUserIds, setVisibleUserIds] = useState<string[]>([]);
  const [showPeopleFilter, setShowPeopleFilter] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isIPadSafari, setIsIPadSafari] = useState(false);
  const [isIPadApp, setIsIPadApp] = useState(false);
  useEffect(() => {
    const ua = navigator.userAgent;
    const ipad = /iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    setIsIOS(/iPhone|iPad|iPod/.test(ua) || ipad);
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & {standalone?: boolean}).standalone === true;
    setIsIPadSafari(ipad && !standalone);
    setIsIPadApp(ipad && standalone);
  }, []);
  const [showProfileEditor, setShowProfileEditor] = useState(false);
  const [profileName, setProfileName] = useState('');
  const [profileChineseName, setProfileChineseName] = useState('');
  const [profileColor, setProfileColor] = useState('#3b82f6');
  const [profileIcon, setProfileIcon] = useState('👤');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMessage, setProfileMessage] = useState('');


  const [activeShiftTypeId, setActiveShiftTypeId] = useState<string | null>(null);
  const [isDeleteMode, setIsDeleteMode] = useState(false);

  // Desktop hover tooltip state (follows mouse pointer cleanly)
  const [hoveredInfo, setHoveredInfo] = useState<{
    entry: RosterEntry;
    x: number;
    y: number;
  } | null>(null);

  // Shift Type Create/Edit Drawer
  const [showTypeManager, setShowTypeManager] = useState(false);
  const [editingTypeId, setEditingTypeId] = useState<string | null>(null);
  const [targetOwnerId, setTargetOwnerId] = useState('');
  const [typeName, setTypeName] = useState('');
  const [shortCode, setShortCode] = useState('');
  const [startTime, setStartTime] = useState('07:00');
  const [endTime, setEndTime] = useState('15:00');
  const [isAllDay, setIsAllDay] = useState(false);
  const [typeColor, setTypeColor] = useState('#10b981');
  const [typeError, setTypeError] = useState('');

  const [entryNotes, setEntryNotes] = useState('');
  const calendarElementRef = useRef<HTMLDivElement | null>(null);
  const touchOriginRef = useRef<{ x: number; y: number } | null>(null);
  const suppressCalendarClickUntilRef = useRef(0);
  const router = useRouter();
  const currentUserIdRef = useRef<string | null>(null);
  const reloadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [realtimeStatus, setRealtimeStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);

  useEffect(() => {
    const savedLang = localStorage.getItem('roster_lang') as Lang | null;
    if (savedLang && TRANSLATIONS[savedLang]) {
      setLang(savedLang);
    }
    try {
      const cached = localStorage.getItem('roster_dynamic_translations');
      if (cached) setDynamicDict(JSON.parse(cached));
    } catch {}
  }, []);

  const handleLanguageChange = (newLang: Lang) => {
    setLang(newLang);
    localStorage.setItem('roster_lang', newLang);
    if (me?.id) localStorage.setItem(`roster_lang_${me.id}`, newLang);
  };

  const tr = useCallback(
    (text: string | null | undefined) => {
      if (!text) return '';
      return dynamicDict[lang]?.[text] || text;
    },
    [dynamicDict, lang]
  );

  const personName = (profile?: Profile | null) => profile ? (lang === 'zh' && profile.display_name_zh ? profile.display_name_zh : profile.display_name) : '';
  useEffect(() => {
    const allTexts = new Set<string>();
    shiftTypes.forEach((st) => {
      if (st.name) allTexts.add(st.name);
    });
    entries.forEach((e) => {
      if (e.notes) allTexts.add(e.notes);
      if (e.shift_types?.name) allTexts.add(e.shift_types.name);
    });

    const currentLangCache = dynamicDict[lang] || {};
    const missing = Array.from(allTexts).filter((txt) => !(txt in currentLangCache));
    if (missing.length === 0) return;

    let cancelled = false;
    fetch('/api/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ texts: missing, targetLang: lang }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (cancelled || !data?.translations) return;
        setDynamicDict((prev) => {
          const updated = {
            ...prev,
            [lang]: { ...(prev[lang] || {}), ...data.translations },
          };
          try {
            localStorage.setItem('roster_dynamic_translations', JSON.stringify(updated));
          } catch {}
          return updated;
        });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [lang, profiles, shiftTypes, entries, dynamicDict]);

  const loadAll = async (initializeUsers = false) => {
    const [{ data: pData }, { data: stData }, { data: reData }, { data: stickyData, error: stickyFetchError }, { data: birthdayData, error: birthdayFetchError }] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at'),
      supabase.from('shift_types').select('*').order('created_at'),
      supabase.from('roster_entries').select('*, shift_types(*), profiles(*)').order('created_at'),
      supabase.from('date_sticky_notes').select('*').order('created_at'),
      supabase.from('family_birthdays').select('id, name, birth_month, birth_day, is_lunar, is_leap_month').order('birth_month').order('birth_day'),
    ]);
    if (pData) {
      setProfiles(pData);
      const mine = pData.find((p: Profile) => p.id === currentUserIdRef.current);
      if (mine) setMe({ ...mine, is_roster_public: mine.is_roster_public ?? true });
      if (initializeUsers) {
        let saved: string[] | null = null;
        try { const raw = localStorage.getItem(`roster_visible_${currentUserIdRef.current}`); if (raw !== null) { const parsed = JSON.parse(raw); if (Array.isArray(parsed)) saved = parsed.filter((id): id is string => typeof id === 'string'); } } catch {}
        setVisibleUserIds(saved === null ? pData.map((p: Profile) => p.id) : saved);
      }
    }
    if (stData) setShiftTypes(stData);
    if (reData) setEntries(reData);
    setBirthdayLoadError(birthdayFetchError ? 'Family birthdays could not be loaded: ' + birthdayFetchError.message : '');
    if (birthdayData) setFamilyBirthdays(birthdayData);
    setStickyLoadError(stickyFetchError ? 'Sticky notes could not be loaded: ' + stickyFetchError.message : '');
    if (stickyData) setStickyNotes(stickyData.map((n: StickyNote) => ({...n, profiles: pData?.find((p: Profile) => p.id === n.user_id)})));
  };

  useEffect(() => {
    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return router.push('/login');
      currentUserIdRef.current = session.user.id;

      const { data: myProfile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single();

      if (!myProfile) return router.push('/login');
      const personalLang = localStorage.getItem(`roster_lang_${session.user.id}`) as Lang | null;
      if (personalLang && TRANSLATIONS[personalLang]) setLang(personalLang);
      setMe({
        ...myProfile,
        is_roster_public: myProfile.is_roster_public ?? true,
      });
      setTargetOwnerId(myProfile.id);
      await loadAll(true);
    };

    init();

    // Database changes push events over a WebSocket. Batch bursts into one refresh.
    const scheduleRefresh = () => {
      if (reloadTimerRef.current) clearTimeout(reloadTimerRef.current);
      reloadTimerRef.current = setTimeout(() => {
        reloadTimerRef.current = null;
        void loadAll(false);
      }, 180);
    };
    const channel = supabase
      .channel('roster-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shift_types' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'roster_entries' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'date_sticky_notes' }, scheduleRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'family_birthdays' }, scheduleRefresh)
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setRealtimeStatus('connected');
          scheduleRefresh(); // Catch changes made during connection.
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          setRealtimeStatus('disconnected');
        } else {
          setRealtimeStatus('connecting');
        }
      });

    // Reconcile after the browser or installed PWA returns from background.
    const refreshOnReturn = () => {
      if (document.visibilityState === 'visible') scheduleRefresh();
    };
    document.addEventListener('visibilitychange', refreshOnReturn);
    window.addEventListener('focus', scheduleRefresh);
    window.addEventListener('online', scheduleRefresh);
    return () => {
      if (reloadTimerRef.current) clearTimeout(reloadTimerRef.current);
      document.removeEventListener('visibilitychange', refreshOnReturn);
      window.removeEventListener('focus', scheduleRefresh);
      window.removeEventListener('online', scheduleRefresh);
      void supabase.removeChannel(channel);
    };
  }, []);

  // Supabase Presence tracks connected users across devices without polling.
  useEffect(() => {
    let cancelled = false;
    let presenceChannel: ReturnType<typeof supabase.channel> | null = null;
    const onVisibility = () => {
      if (!presenceChannel) return;
      if (document.visibilityState === 'visible') {
        void presenceChannel.track({ online_at: new Date().toISOString() });
      } else {
        void presenceChannel.untrack();
      }
    };
    const connectPresence = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (cancelled || !session) return;
      const userId = session.user.id;
      const channel = supabase.channel('family-roster-presence', {
        config: { presence: { key: userId } },
      });
      presenceChannel = channel;
      const updatePresence = () => {
        const state = channel.presenceState();
        setOnlineUserIds(Object.keys(state).filter(id => (state[id]?.length ?? 0) > 0));
      };
      channel
        .on('presence', { event: 'sync' }, updatePresence)
        .on('presence', { event: 'join' }, updatePresence)
        .on('presence', { event: 'leave' }, updatePresence)
        .subscribe(status => {
          if (status === 'SUBSCRIBED' && document.visibilityState === 'visible') {
            void channel.track({ online_at: new Date().toISOString() });
          }
          if (status === 'CLOSED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            setOnlineUserIds([]);
          }
        });
      document.addEventListener('visibilitychange', onVisibility);
    };
    void connectPresence();
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      if (presenceChannel) void supabase.removeChannel(presenceChannel);
    };
  }, []);

  const canCreateShiftTypes = me ? me.can_manage_own_shifts || me.can_manage_all_shifts : false;

  const canEditUserRoster = (ownerId: string) => {
    if (!me) return false;
    if (me.can_manage_all_shifts) return true;
    return me.can_manage_own_shifts && me.id === ownerId;
  };

  const handleToggleMyRosterPrivacy = async () => {
    if (!me) return;
    const nextValue = !(me.is_roster_public ?? true);
    setMe({ ...me, is_roster_public: nextValue });
    const { error } = await supabase.rpc('set_my_roster_visibility', { p_visible: nextValue });
    if (error) {
      setMe(me); // Restore the previous state if the update failed.
      alert(`Could not update roster visibility: ${error.message}`);
      return;
    }
    await loadAll(false);
  };

  const assignableShiftTypes = useMemo(() => {
    if (!me) return [];
    if (me.can_manage_all_shifts) return shiftTypes;
    if (me.can_manage_own_shifts) return shiftTypes.filter((st) => st.user_id === me.id);
    return [];
  }, [me, shiftTypes]);

  const activeShiftType = useMemo(
    () => assignableShiftTypes.find((st) => st.id === activeShiftTypeId) || null,
    [assignableShiftTypes, activeShiftTypeId]
  );

  const visibleEntries = useMemo(() => {
    if (!me) return [];
    const publicMap = new Map(profiles.map((p) => [p.id, p.is_roster_public ?? true]));
    return entries.filter((e) => {
      const canSeeOwner =
        e.user_id === me.id ||
        me.can_manage_all_shifts ||
        (publicMap.get(e.user_id) ?? true);
      if (!canSeeOwner) return false;
      return visibleUserIds.includes(e.user_id);
    });
  }, [entries, visibleUserIds, profiles, me]);

  const visibleProfiles = useMemo(() => {
    if (!me) return [];
    return profiles.filter(
      (p) => p.id === me.id || me.can_manage_all_shifts || (p.is_roster_public ?? true)
    );
  }, [profiles, me]);

  const visibleStickyNotes = useMemo(() => stickyNotes.filter(n =>
    n.user_id === me?.id || (me?.can_manage_users === true || (showOthersNotes && n.is_public))
  ), [stickyNotes, me, showOthersNotes]);
  useEffect(() => { if (!me?.id) return; const saved = localStorage.getItem('roster_show_others_notes_' + me.id); setShowOthersNotes(saved === null ? true : saved === 'true'); }, [me?.id]);
  const uiAccent = uiThemeMode === 'default' ? '#2563eb' : uiThemeMode === 'custom' ? uiThemeCustom : (me?.color || '#2563eb');
  const safeAccent = /^#[0-9a-fA-F]{6}$/.test(uiAccent) ? uiAccent : '#2563eb';
  const themeTint = `color-mix(in srgb, ${safeAccent} 12%, white)`;
  const visibilityStyle = me?.is_roster_public ? {backgroundColor:`color-mix(in srgb, ${safeAccent} 27%, white)`,color:'#172033',borderColor:safeAccent} : {backgroundColor:`color-mix(in srgb, ${safeAccent} 7%, white)`,color:`color-mix(in srgb, ${safeAccent} 65%, #444444)`,borderColor:`color-mix(in srgb, ${safeAccent} 30%, white)`};
  const stampIcon = (stamp?: string|null) => STAMP_OPTIONS.find(x => x.value === stamp)?.icon || '';
  const userIcon = (icon?: string|null) => singleAvatar(icon);
  useEffect(() => { if (!me?.id) return; try { const raw = localStorage.getItem('roster_ui_theme_' + me.id); if(raw){ const v=JSON.parse(raw); if(['default','user','custom'].includes(v.mode)) setUiThemeMode(v.mode); if(/^#[0-9a-fA-F]{6}$/.test(v.color)) setUiThemeCustom(v.color); } } catch {} finally { setThemeLoadedFor(me.id); } }, [me?.id]);
  useEffect(() => { if(me?.id && themeLoadedFor === me.id) localStorage.setItem('roster_ui_theme_' + me.id, JSON.stringify({mode:uiThemeMode,color:uiThemeCustom})); }, [me?.id,themeLoadedFor,uiThemeMode,uiThemeCustom]);
  const stickyDates = useMemo(() => new Set(visibleStickyNotes.map(n => n.note_date)), [visibleStickyNotes]);
  const entriesByDate = useMemo(() => {
    const map: Record<string, RosterEntry[]> = {};
    for (const entry of visibleEntries) {
      if (!map[entry.shift_date]) map[entry.shift_date] = [];
      map[entry.shift_date].push(entry);
    }
    return map;
  }, [visibleEntries]);

  // Persist only the explicit roster filter, not the currently selected date or editing modes.
  const updateVisibleUsers = (next: string[]) => {
    setVisibleUserIds(next);
    if (currentUserIdRef.current) localStorage.setItem(`roster_visible_${currentUserIdRef.current}`, JSON.stringify(next));
  };
  const toggleUserVisibility = (userId: string) => {
    updateVisibleUsers(visibleUserIds.includes(userId) ? visibleUserIds.filter(id => id !== userId) : [...visibleUserIds, userId]);
  };

  const resetTypeForm = () => {
    setEditingTypeId(null);
    setTypeName('');
    setShortCode('');
    setStartTime('07:00');
    setEndTime('15:00');
    setIsAllDay(false);
    setTypeColor('#10b981');
    setTypeError('');
    if (me) setTargetOwnerId(me.id);
  };

  const startEditingShiftType = (st: ShiftType) => {
    setEditingTypeId(st.id);
    setTargetOwnerId(st.user_id);
    setTypeName(st.name);
    setShortCode(st.short_code);
    if (st.start_time && st.end_time) {
      setIsAllDay(false);
      setStartTime(st.start_time.slice(0, 5));
      setEndTime(st.end_time.slice(0, 5));
    } else {
      setIsAllDay(true);
    }
    setTypeColor(st.color);
    setTypeError('');
    setShowTypeManager(true);
  };

  const handleSaveShiftType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!me || !canCreateShiftTypes) return;
    setTypeError('');

    const ownerId = me.can_manage_all_shifts ? targetOwnerId : me.id;
    const payload = {
      user_id: ownerId,
      name: typeName.trim(),
      short_code: shortCode.trim().toUpperCase() || typeName.trim().slice(0, 8).toUpperCase(),
      start_time: isAllDay ? null : startTime,
      end_time: isAllDay ? null : endTime,
      color: typeColor,
    };

    const { error } = editingTypeId
      ? await supabase.from('shift_types').update(payload).eq('id', editingTypeId)
      : await supabase.from('shift_types').insert(payload);

    if (error) {
      setTypeError(error.message);
      return;
    }

    resetTypeForm();
    await loadAll(false);
  };

  const handleDeleteShiftType = async (id: string) => {
    if (!confirm(t.confirmDeleteType)) return;
    setTypeError('');
    const { error } = await supabase.from('shift_types').delete().eq('id', id);
    if (error) {
      setTypeError(error.message);
      return;
    }
    if (editingTypeId === id) resetTypeForm();
    if (activeShiftTypeId === id) setActiveShiftTypeId(null);
    await loadAll(false);
  };

  const placeShiftOnDate = async (st: ShiftType, dateYMD: string) => {
    if (!canEditUserRoster(st.user_id)) return;
    if (!visibleUserIds.includes(st.user_id)) {
      updateVisibleUsers([...visibleUserIds, st.user_id]);
    }
    await supabase.from('roster_entries').insert({
      user_id: st.user_id,
      shift_type_id: st.id,
      shift_date: dateYMD,
      notes: entryNotes.trim() || null,
    });
    await loadAll(false);
  };

  const openShiftEditor = (entry: RosterEntry) => {
    setEditingShift(entry); setShiftNoteDraft(entry.notes || ''); setShiftStampDraft(entry.stamp || ''); setNoteError('');
  };
  const saveShiftDetails = async () => {
    if (!editingShift || !canEditUserRoster(editingShift.user_id)) return;
    const { error } = await supabase.from('roster_entries').update({ notes: shiftNoteDraft.trim() || null, stamp: shiftStampDraft || null }).eq('id', editingShift.id);
    if (error) { setNoteError(error.message); return; }
    setEditingShift(null); await loadAll(false);
  };
  const startStickyEdit = (note?: StickyNote) => {
    setEditingStickyId(note?.id || null); setStickyDraft(note?.content || ''); setStickyPublic(note?.is_public ?? true); setStickyOnCalendar(note?.show_on_calendar ?? false); setNoteError('');
  };
  const saveSticky = async () => {
    if (!me || !stickyDraft.trim()) { setNoteError('Enter a note first.'); return; }
    const payload = { content: stickyDraft.trim(), is_public: stickyPublic, show_on_calendar: stickyOnCalendar };
    const result = editingStickyId
      ? await supabase.from('date_sticky_notes').update(payload).eq('id', editingStickyId).eq('user_id', me.can_manage_users ? (stickyNotes.find(n => n.id === editingStickyId)?.user_id || me.id) : me.id)
      : await supabase.from('date_sticky_notes').insert({ ...payload, note_date: selectedDate, user_id: me.id });
    if (result.error) { setNoteError(result.error.message); return; }
    startStickyEdit(); await loadAll(false);
  };
  const deleteSticky = async (id: string) => {
    if (!me) return;
    const { error } = await supabase.from('date_sticky_notes').delete().eq('id', id).eq('user_id', me.can_manage_users ? (stickyNotes.find(n => n.id === id)?.user_id || me.id) : me.id);
    if (error) { setNoteError(error.message); return; }
    startStickyEdit(); await loadAll(false);
  };
  const handleDayBlockClick = async (ymd: string, adjustMonth = false) => {
    if (Date.now() < suppressCalendarClickUntilRef.current) return;
    setHoveredInfo(null);
    setSelectedDate(ymd);
    if (ymd !== selectedDate) startStickyEdit();
    // Selecting an adjacent-month day opens details without changing the displayed month.
    // The calendar month changes only through navigation or the month picker.
    if (!isDeleteMode && activeShiftType) {
      await placeShiftOnDate(activeShiftType, ymd);
    } else if (!isDeleteMode && !activeShiftType) {
      setShowDayModal(true);
    }
  };

  const handleShiftBadgeClick = async (e: React.MouseEvent, entry: RosterEntry) => {
    if (Date.now() < suppressCalendarClickUntilRef.current) { e.stopPropagation(); return; }
    if (!isDeleteMode) return;
    e.stopPropagation();
    if (!canEditUserRoster(entry.user_id)) return;
    setHoveredInfo(null);
    await supabase.from('roster_entries').delete().eq('id', entry.id);
    await loadAll(false);
  };

  const handleRemoveEntry = async (entryId: string) => {
    await supabase.from('roster_entries').delete().eq('id', entryId);
    await loadAll(false);
  };

  const handleHoverShift = (e: React.MouseEvent, entry: RosterEntry) => {
    // Touch devices emulate mouse events after tapping. Never open a hover tooltip there.
    if (typeof window !== 'undefined' && window.matchMedia('(hover: none)').matches) return;
    if (showDayModal) return;
    setHoveredInfo({ entry, x: e.clientX, y: e.clientY });
  };

  const stepDate = (dir: -1 | 1) => {
    const d = viewMode === 'day' ? new Date(selectedDate + 'T00:00:00') : new Date(cursorDate);
    if (viewMode === 'month') {
      // Avoid skipping short months when navigating from the 29th, 30th or 31st.
      d.setDate(1);
      d.setMonth(d.getMonth() + dir);
    } else if (viewMode === 'fortnight') {
      d.setDate(d.getDate() + dir * 14);
    } else if (viewMode === 'week') {
      d.setDate(d.getDate() + dir * 7);
    } else if (viewMode === 'day') {
      d.setDate(d.getDate() + dir);
      setSelectedDate(toYMD(d));
    } else if (viewMode === 'year') {
      d.setFullYear(d.getFullYear() + dir);
    }
    setCursorDate(d);
    // Subtle directional slide and fade after the new period renders.
    if (typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      window.requestAnimationFrame(() => {
        const element = calendarElementRef.current;
        if (!element) return;
        element.getAnimations().forEach(animation => animation.cancel());
        element.animate(
          [
            { transform: `perspective(1000px) rotateY(${dir > 0 ? -42 : 42}deg) scale(0.94)`, opacity: 0.35, filter: 'brightness(0.88)', transformOrigin: dir > 0 ? 'right center' : 'left center' },
            { transform: 'perspective(1000px) rotateY(0deg) scale(1)', opacity: 1, filter: 'brightness(1)', transformOrigin: dir > 0 ? 'right center' : 'left center' },
          ],
          { duration: 480, easing: 'cubic-bezier(0.18, 0.8, 0.2, 1)' },
        );
      });
    }
  };

  const handleCalendarTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) { touchOriginRef.current = null; return; }
    touchOriginRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const handleCalendarTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchOriginRef.current;
    touchOriginRef.current = null;
    if (!start || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    // Only an intentional, predominantly horizontal swipe changes the period.
    if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    suppressCalendarClickUntilRef.current = Date.now() + 500;
    stepDate(dx < 0 ? 1 : -1);
  };

  const openProfileEditor = () => {
    if (!me) return;
    setProfileName(me.display_name);
    setProfileChineseName(me.display_name_zh || '');
    setProfileColor(me.color || '#3b82f6');
    setProfileIcon(me.avatar_icon || '👤');
    setNewPassword('');
    setConfirmPassword('');
    setProfileMessage('');
    setShowMobileMenu(false);
    setShowProfileEditor(true);
  };
  const saveMyProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!me || profileBusy) return;
    const name = profileName.trim();
    if (!name || name.length > 60) { setProfileMessage('Name must be 1–60 characters.'); return; }
    if (newPassword && (newPassword.length < 8 || newPassword !== confirmPassword)) {
      setProfileMessage('Password must be at least 8 characters and match confirmation.'); return;
    }
    if (name === me.display_name && profileChineseName.trim() === (me.display_name_zh || '') && profileColor === me.color && profileIcon === (me.avatar_icon || '👤') && !newPassword) { setShowProfileEditor(false); return; }
    setProfileBusy(true);
    setProfileMessage('');
    try {
      // Dedicated, unambiguous RPC avoids overloaded update_my_profile functions.
      const { error } = await supabase.rpc('roster_save_my_profile_v1', {
        p_display_name: name,
        p_display_name_zh: profileChineseName.trim() || null,
        p_color: profileColor,
        p_avatar_icon: profileIcon,
      });
      if (error) throw new Error('Profile update failed: ' + error.message);
      await loadAll(false);
      if (newPassword) {
        const { error: passwordError } = await supabase.auth.updateUser({ password: newPassword });
        if (passwordError) {
          setProfileMessage(`Profile saved, but password was not changed: ${passwordError.message}`);
          return;
        }
      }
      setNewPassword(''); setConfirmPassword('');
      setShowProfileEditor(false);
    } catch (error) {
      setProfileMessage(error instanceof Error ? error.message : 'Could not save profile.');
    } finally { setProfileBusy(false); }
  };
  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/login');
  };

  if (!me) return <div className="p-8 text-center text-slate-500">{t.loading}</div>;

  const selectedDayEntries = entriesByDate[selectedDate] || [];

  return (
    <div className="roster-theme h-[100dvh] min-h-0 flex flex-col bg-white overflow-hidden select-none" style={{'--roster-accent':safeAccent} as React.CSSProperties}>
      <header className="relative z-20 bg-white border-b border-slate-200 shrink-0 px-3 sm:px-6 py-2 sm:py-3 shadow-sm" style={{borderBottomColor:safeAccent, ...(isIOS ? {paddingTop: isIPadApp ? 'calc(env(safe-area-inset-top, 0px) + 32px)' : isIPadSafari ? 'calc(env(safe-area-inset-top, 0px) + 56px)' : 'calc(env(safe-area-inset-top, 0px) + 8px)'} : {})}}>
        <div className="w-full mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <span aria-hidden="true" className="shrink-0 h-9 w-9 rounded-xl bg-gradient-to-br text-white shadow-sm flex items-center justify-center text-xl">🗓️</span>
              <div className="min-w-0">
              <div className="flex items-center gap-2"><h1 className="text-base sm:text-xl font-bold text-slate-900 leading-tight">{t.appTitle}</h1><span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">v{APP_VERSION}</span></div>
              <p className="text-[11px] sm:text-xs text-slate-500 truncate">{userIcon(me.avatar_icon)} {personName(me)} · <span title={realtimeStatus === 'connected' ? 'Live updates connected' : 'Realtime connection unavailable'} className={realtimeStatus === 'connected' ? 'text-emerald-600' : 'text-amber-600'}>{realtimeStatus === 'connected' ? '● ' + ui('Live') : '○ ' + ui('Syncing')}</span></p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 min-w-0">
            <button type="button" onClick={() => setShowPeopleFilter(true)}
              aria-label={ui('Choose whose roster is visible')}
              className="sm:hidden h-10 min-w-0 flex-1 rounded-xl border px-1 text-[11px] font-bold whitespace-nowrap overflow-visible" style={{backgroundColor:themeTint,borderColor:safeAccent,color:safeAccent}}>
              <svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="inline-block align-middle"><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5"/></svg> {visibleProfiles.filter(p => visibleUserIds.includes(p.id)).length}/{visibleProfiles.length} 🟢 {onlineUserIds.filter(id => id !== me?.id).length} ▾
            </button>
            <div className="hidden sm:flex items-center gap-1 max-w-[38vw] overflow-x-auto">
              <button type="button" onClick={() => updateVisibleUsers(visibleProfiles.map(p => p.id))}
                className="min-h-9 px-3 rounded-lg text-white text-xs font-bold" style={{backgroundColor:safeAccent}}>👥 {t.showAllBtn}</button>
              {visibleProfiles.map(p => <button type="button" key={p.id} onClick={() => toggleUserVisibility(p.id)}
                className={`min-h-9 px-3 rounded-lg text-xs font-semibold border ${visibleUserIds.includes(p.id) ? 'bg-blue-50 text-blue-800 border-blue-200' : 'bg-slate-50 text-slate-400 border-slate-200'}`}>
                <span className="inline-block w-2 h-2 rounded-full mr-1" style={{backgroundColor:p.color}} />{userIcon(p.avatar_icon)} {personName(p)}
                <span className={`inline-block ml-1 h-2 w-2 rounded-full ${onlineUserIds.includes(p.id) ? 'bg-emerald-500' : 'bg-slate-300'}`}
                  title={ui(onlineUserIds.includes(p.id) ? 'Online' : 'Offline')} aria-label={ui(onlineUserIds.includes(p.id) ? 'Online' : 'Offline')} />
              </button>)}
            </div>
            {canCreateShiftTypes && <>
              <button type="button" onClick={() => { setShowTypeManager(true); setHoveredInfo(null); }}
                className="h-10 px-2 sm:px-3 rounded-xl bg-blue-600 text-white text-xs font-bold">{t.shiftTypesBtn}</button>

            </>}
          </div>
          <div className="hidden sm:flex items-center justify-end gap-1.5 sm:gap-3">
            <button type="button" onClick={handleToggleMyRosterPrivacy}
              className="min-h-9 px-2 sm:px-3 rounded-lg text-xs font-semibold border" style={visibilityStyle}>
              {me.is_roster_public ? '👁 ' : '🙈 '}{me.is_roster_public ? t.privacyVisibleLabel : t.privacyHiddenLabel}
            </button>
            <select aria-label="Language" value={lang} onChange={(e) => handleLanguageChange(e.target.value as Lang)}
              className="min-h-9 rounded-lg border border-slate-200 bg-white px-1.5 text-xs font-semibold">
              <option value="en">EN</option><option value="zh">中文</option><option value="ja">日本語</option>
            </select>
            {me.can_manage_users && <>
              <Link href="/admin" className="min-h-9 flex items-center rounded-lg bg-slate-100 px-2.5 text-xs font-semibold">⚙ {t.usersBtn}</Link>
              <Link href="/birthdays" className="min-h-9 flex items-center rounded-lg bg-slate-100 px-2.5 text-xs font-semibold">🎂 Birthdays</Link>
            </>}
            <button type="button" onClick={openProfileEditor} className="min-h-9 rounded-lg bg-indigo-50 text-indigo-800 px-2.5 text-xs font-semibold">👤 {ui('Profile')}</button>
            <button type="button" onClick={handleLogout} className="min-h-9 rounded-lg px-2 text-xs font-semibold text-slate-600">↪ {t.logoutBtn}</button>
          </div>
          <button type="button" onClick={() => setShowMobileMenu(v => !v)}
            aria-label={ui('Open roster settings')} aria-expanded={showMobileMenu}
            className="sm:hidden h-10 w-10 shrink-0 rounded-xl border text-xl font-bold" style={{backgroundColor:themeTint,borderColor:safeAccent,color:safeAccent}}>☰</button>
        </div>
        {showMobileMenu && <div className="sm:hidden mt-2 rounded-xl border p-2 flex flex-wrap items-center gap-2" style={{borderColor:safeAccent,backgroundColor:themeTint}}>
          <button type="button" onClick={handleToggleMyRosterPrivacy}
            className="h-10 px-3 rounded-lg border text-xs font-semibold" style={visibilityStyle}>{me.is_roster_public ? '👁 ' : '🙈 '}{me.is_roster_public ? t.privacyVisibleLabel : t.privacyHiddenLabel}</button>
          <select aria-label="Language" value={lang} onChange={e => handleLanguageChange(e.target.value as Lang)}
            className="h-10 rounded-lg border px-2 text-xs font-semibold" style={{borderColor:safeAccent,color:safeAccent,backgroundColor:"white"}}><option value="en">EN</option><option value="zh">中文</option><option value="ja">日本語</option></select>
          {me.can_manage_users && <>
            <Link href="/admin" onClick={() => setShowMobileMenu(false)} className="h-10 flex items-center rounded-lg px-3 text-xs font-semibold" style={{backgroundColor:"white",color:safeAccent}}>⚙ {t.usersBtn}</Link>
            <Link href="/birthdays" onClick={() => setShowMobileMenu(false)} className="h-10 flex items-center rounded-lg px-3 text-xs font-semibold" style={{backgroundColor:"white",color:safeAccent}}>🎂 Birthdays</Link>
          </>}
          <button type="button" onClick={openProfileEditor} className="h-10 rounded-lg px-3 text-xs font-semibold" style={{backgroundColor:"white",color:safeAccent}}>👤 {ui('Profile')}</button>
          <button type="button" onClick={handleLogout} className="h-10 rounded-lg px-3 text-xs font-semibold" style={{backgroundColor:"white",color:safeAccent}}>↪ {t.logoutBtn}</button>
        </div>}
      </header>
      <main className="flex-1 flex flex-col min-h-0 max-w-none w-full mx-auto px-0 sm:px-1 py-0.5 gap-0.5">
        {birthdayLoadError && <p role="alert" className="shrink-0 rounded-lg bg-red-50 px-3 py-1 text-xs text-red-700">{birthdayLoadError}</p>}
        <section className="bg-white border-b border-slate-200 px-1 sm:px-2 py-1 shrink-0">
          <div className="flex items-center gap-1 sm:gap-2 min-w-0 w-full">
            <div className="flex items-center gap-1 min-w-0 flex-1">
              <button type="button" onClick={() => stepDate(-1)} aria-label={ui('Previous period')} className="h-10 w-9 sm:w-10 shrink-0 rounded-lg text-xl font-bold" style={{backgroundColor:themeTint,color:safeAccent}}>‹</button>
              <button type="button" onClick={() => { const now = new Date(); setCursorDate(now); setSelectedDate(toYMD(now)); }}
                className="h-9 px-1.5 sm:px-3 shrink-0 rounded-lg border border-blue-200 bg-blue-50 text-blue-800 text-xs font-bold">⌖ {t.todayBtn}</button>
              <button type="button" title={ui('Choose calendar month')} aria-label={ui('Choose calendar month')}
                onClick={() => {setPickYear(cursorDate.getFullYear());setPickMonth(cursorDate.getMonth());setShowMonthPicker(true);}}
                className="min-w-0 flex-1 text-center text-[clamp(13px,4.1vw,24px)] sm:text-2xl leading-tight font-extrabold rounded-lg" style={{color:safeAccent}}>
                {viewMode === 'year' ? cursorDate.getFullYear() : viewMode === 'day'
                  ? new Date(selectedDate + 'T00:00:00').toLocaleDateString(t.locale, { day: 'numeric', month: 'short' })
                  : cursorDate.toLocaleDateString(t.locale, { month: 'long', year: 'numeric' })}
              </button>
            </div>
            <div className="hidden sm:flex ml-auto rounded-xl p-1 gap-1" style={{backgroundColor:themeTint}}>
              {(['month', 'fortnight', 'week', 'day', 'year'] as ViewMode[]).map(mode => (
                <button type="button" key={mode} onClick={() => setViewMode(mode)}
                  className={`min-h-9 px-4 rounded-lg text-xs font-bold ${viewMode === mode ? 'bg-white shadow' : 'text-slate-600'}`} style={viewMode === mode ? {color:safeAccent} : undefined}>
                  {VIEW_ICONS[mode]} {t.views[mode]}
                </button>
              ))}
            </div>
            {/* Mobile: abbreviated closed selector, full option names when opened */}
              <div className="sm:hidden relative shrink-0 h-10 w-10 rounded-xl border flex items-center justify-center" style={{borderColor:safeAccent,backgroundColor:themeTint,color:safeAccent}}>
              <span aria-hidden="true" className="flex flex-col items-center justify-center text-[10px] leading-[13px] font-bold pointer-events-none"><span className="text-sm leading-4">{VIEW_ICONS[viewMode]}</span><span>{viewMode === 'fortnight' ? 'F' : viewMode.charAt(0).toUpperCase()}⌄</span></span>
              <button type="button" aria-label={ui('Calendar view')} aria-expanded={showMobileViewPicker}
                onClick={()=>setShowMobileViewPicker(v=>!v)} className="absolute inset-0 w-full h-full cursor-pointer" />
              {showMobileViewPicker && <div className="absolute top-full right-0 mt-1 z-[70] w-40 rounded-xl border p-1 shadow-xl" style={{backgroundColor:'white',borderColor:safeAccent}}>
                {(['month','fortnight','week','day','year'] as ViewMode[]).map(mode=><button type="button" key={mode} onClick={()=>{setViewMode(mode);setShowMobileViewPicker(false);}}
                  className="block w-full text-left rounded-lg px-3 py-2 text-sm font-semibold" style={viewMode===mode?{backgroundColor:safeAccent,color:'white'}:{backgroundColor:themeTint,color:safeAccent}}>{VIEW_ICONS[mode]} {t.views[mode]}</button>)}
              </div>}
            </div>
            <button type="button" onClick={() => stepDate(1)} aria-label={ui('Next period')} className="h-10 w-9 sm:w-10 shrink-0 rounded-lg text-xl font-bold" style={{backgroundColor:themeTint,color:safeAccent}}>›</button>
          </div>
        </section>
        {/* Full-Height Calendar Container Filling All Remaining Screen Space */}
        <div
          ref={calendarElementRef}
          onTouchStart={handleCalendarTouchStart}
          onTouchEnd={handleCalendarTouchEnd}
          onTouchCancel={() => { touchOriginRef.current = null; }}
          className={`min-h-0 bg-white p-0.5 sm:p-1 rounded-lg border border-slate-200 shadow-sm flex flex-col ${
            viewMode === 'month'
              ? 'flex-1 min-h-0'
              : 'flex-1'
          }`}
        >
          {viewMode === 'month' && (
            <MonthGrid
              cursorDate={cursorDate}
              publicHolidays={publicHolidays}
              selectedDate={selectedDate}
              entriesByDate={entriesByDate}
              stickyDates={stickyDates}
              calendarNotes={visibleStickyNotes.filter(n => n.show_on_calendar)}
              hiddenNotes={visibleStickyNotes.filter(n => !n.show_on_calendar)}
              onNoteHover={(notes,x,y)=>{if(typeof window!=='undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches)setNotePreview({notes,x,y});}}
              onNoteLeave={()=>setNotePreview(null)}
              onNoteTap={ymd=>{setNotePreview(null);setSelectedDate(ymd);setShowDayModal(true);}}
              ui={ui}
              weekdaysShort={t.weekdaysShort}
              isPaintMode={!!activeShiftType}
              isDeleteMode={isDeleteMode}
              canEditUserRoster={canEditUserRoster}
              tr={tr}
              onSelectDate={(ymd) => handleDayBlockClick(ymd, true)}
              onDeleteEntry={handleShiftBadgeClick}
              onHoverShift={handleHoverShift}
              onLeaveShift={() => setHoveredInfo(null)}
            />
          )}

          {(viewMode === 'week' || viewMode === 'fortnight') && (
            <WeekGrid
              cursorDate={cursorDate}
              daysCount={viewMode === 'fortnight' ? 14 : 7}
              publicHolidays={publicHolidays}
              selectedDate={selectedDate}
              entriesByDate={entriesByDate}
              locale={t.locale}
              stickyDates={stickyDates}
              isPaintMode={!!activeShiftType}
              isDeleteMode={isDeleteMode}
              canEditUserRoster={canEditUserRoster}
              tr={tr}
              onSelectDate={(ymd) => handleDayBlockClick(ymd, false)}
              onDeleteEntry={handleShiftBadgeClick}
              onHoverShift={handleHoverShift}
              onLeaveShift={() => setHoveredInfo(null)}
            />
          )}

          {viewMode === 'day' && (
            <div className="flex-1 overflow-y-auto space-y-2 p-2">
              <h3 className="font-semibold text-xs sm:text-sm text-slate-600">
                {stickyDates.has(selectedDate) ? '📝 ' : ''}{t.scheduleFor}{' '}
                {new Date(selectedDate + 'T00:00:00').toLocaleDateString(t.locale, {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                })}
              </h3>
              {publicHolidays[selectedDate]?.map(holiday => (
                <p key={holiday.name} className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">
                  {holiday.icon} {holiday.name}
                </p>
              ))}
              {selectedDayEntries.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">{t.noShiftsDay}</p>
              ) : (
                selectedDayEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="p-3 rounded-xl text-white flex justify-between items-center"
                    style={{ backgroundColor: entry.shift_types?.color || '#3b82f6' }}
                  >
                    <div>
                      <p className="text-xs uppercase font-bold opacity-90">{userIcon(entry.profiles?.avatar_icon)} {personName(entry.profiles)}</p>
                      <p className="font-bold text-sm">
                        {entry.shift_types?.short_code} — {tr(entry.shift_types?.name)} {entry.stamp && <span className="inline-flex items-center gap-1 ml-1 rounded-md bg-white/25 px-1.5 py-0.5 text-xs"><span>{stampIcon(entry.stamp)}</span><span>{entry.stamp}</span></span>}
                      </p>
                      <p className="text-xs opacity-90">
                        {entry.shift_types?.start_time
                          ? `${formatTime(entry.shift_types.start_time, t.allDayText)} – ${formatTime(entry.shift_types.end_time, t.allDayText)}`
                          : t.allDayText}
                      </p>
                      {entry.notes && (
                        <p className="text-xs mt-1 bg-black/20 px-2 py-0.5 rounded">{tr(entry.notes)}</p>
                      )}
                    </div>
                    {canEditUserRoster(entry.user_id) && <button type="button" onClick={() => openShiftEditor(entry)} className="ml-2 rounded-lg bg-white/25 px-2 py-1 text-xs">✎ {ui('Notes / stamp')}</button>}
                    {canEditUserRoster(entry.user_id) && (
                      <button
                        onClick={() => handleRemoveEntry(entry.id)} title={t.removeBtn} aria-label={t.removeBtn}
                        className="text-xs bg-black/25 hover:bg-black/40 px-2.5 py-1 rounded-lg"
                      >
                        🗑️
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {viewMode === 'year' && (
            <div className="flex-1 overflow-y-auto p-1">
              <YearGrid
                year={cursorDate.getFullYear()}
                publicHolidays={publicHolidays}
                entriesByDate={entriesByDate}
                locale={t.locale}
                onPickDay={(ymd) => {
                  if (Date.now() < suppressCalendarClickUntilRef.current) return;
                  setSelectedDate(ymd);
                  setCursorDate(new Date(ymd + 'T00:00:00'));
                  setViewMode('day');
                }}
              />
            </div>
          )}
        </div>
      </main>
        {canCreateShiftTypes && (
          <section aria-label={ui('Choose a shift to place')} className="w-full border-t border-slate-200 bg-white shadow-[0_-2px_12px_rgba(15,23,42,0.06)] px-2 sm:px-4 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]" style={isIOS ? {paddingBottom:'calc(env(safe-area-inset-bottom, 0px) + 24px)',paddingTop:'12px'} : undefined}>
            <div className="flex items-center gap-2 min-w-0 max-w-none mx-auto">
              <span className="shrink-0 text-[11px] font-bold text-slate-500">▦</span>
              <div role="group" aria-label={ui('Swipe to choose a shift')} className="min-w-0 flex-1 flex items-center gap-2 overflow-x-auto overflow-y-hidden whitespace-nowrap touch-pan-x overscroll-x-contain [&::-webkit-scrollbar]:hidden"
                style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
                {assignableShiftTypes.map(st => {
                  const chosen = !isDeleteMode && activeShiftTypeId === st.id;
                  const owner = profiles.find(p => p.id === st.user_id);
                  return (
                    <button type="button" key={st.id} aria-pressed={chosen}
                      title={`${owner?.display_name || ''}: ${st.name}`}
                      onClick={() => { setIsDeleteMode(false); setActiveShiftTypeId(chosen ? null : st.id); }}
                      style={{ backgroundColor: st.color }}
                      className={`shrink-0 min-h-9 ${isIOS ? 'min-h-11 py-2' : 'py-1'} rounded-lg px-3 text-white text-xs font-extrabold shadow-sm border-2 transition active:scale-95 ${chosen ? 'border-slate-900 ring-2 ring-blue-400 ring-offset-1' : 'border-transparent opacity-90'}`}>
                      {me?.can_manage_all_shifts ? `${owner?.display_name || ''} · ` : ''}{st.short_code} {chosen ? '✓' : ''}
                    </button>
                  );
                })}
              </div>
              {activeShiftTypeId && !isDeleteMode && <button type="button" onClick={() => setActiveShiftTypeId(null)}
                aria-label={ui('Clear selected shift')} className="shrink-0 h-9 w-9 rounded-lg bg-slate-100 text-slate-600 font-bold">✕</button>}
              <div className="shrink-0 border-l border-slate-200 pl-2 ml-auto">
              <button type="button" onClick={() => { const next = !isDeleteMode; setIsDeleteMode(next); if(next) setActiveShiftTypeId(null); }}
                aria-label={isDeleteMode ? t.deleteModeActiveBtn : t.deleteModeBtn}
                title={isDeleteMode ? t.deleteModeActiveBtn : t.deleteModeBtn}
                aria-pressed={isDeleteMode}
                className={`shrink-0 h-10 w-10 flex items-center justify-center rounded-xl text-xl font-bold ${isDeleteMode ? 'bg-red-600 text-white ring-2 ring-red-300' : 'bg-red-50 text-red-700 border border-red-200'}`}>
                🗑
              </button>
              </div>
            </div>
          </section>
        )}
      {editingShift && (
        <div className="fixed inset-0 z-[80] bg-black/50 flex items-center justify-center p-3" onClick={() => setEditingShift(null)}>
          <div role="dialog" aria-modal="true" aria-label={ui('Edit shift details')} className="w-full max-w-sm bg-white rounded-2xl p-4 space-y-3" onClick={e => e.stopPropagation()}>
            <h2 className="font-bold">✎ {ui('Shift notes and stamp')}</h2>
            <p className="text-sm">{editingShift.profiles?.avatar_icon || '👤'} {editingShift.profiles?.display_name} · {editingShift.shift_date} · {editingShift.shift_types?.short_code}</p>
            <fieldset className="space-y-2"><legend className="text-sm font-semibold">🏷️ {ui('Stamp')}</legend>
              <div role="group" aria-label="Shift stamp" className="grid grid-cols-4 gap-2">
                {STAMP_OPTIONS.map(option => <button type="button" key={option.value} aria-pressed={shiftStampDraft === option.value} onClick={() => setShiftStampDraft(option.value)} className={`rounded-xl border p-2 flex flex-col items-center gap-1 text-xs ${shiftStampDraft === option.value ? 'border-blue-600 bg-blue-50 ring-2 ring-blue-100 text-blue-900' : 'border-slate-200 bg-white text-slate-700'}`}><span className="text-2xl">{option.icon}</span><span className="font-semibold">{option.value || ui('None')}</span></button>)}
              </div>
            </fieldset>
            <label className="block text-sm">{ui('Shift note')}
              <textarea value={shiftNoteDraft} maxLength={2000} onChange={e => setShiftNoteDraft(e.target.value)} className="block w-full border rounded-lg p-2 mt-1" rows={4} placeholder={ui('Optional note...')} />
            </label>
            {noteError && <p role="alert" className="text-xs text-red-700">{noteError}</p>}
            <div className="flex gap-2"><button type="button" className="flex-1 rounded-lg border p-2" onClick={() => setEditingShift(null)}>{ui('Cancel')}</button><button type="button" className="flex-1 rounded-lg bg-blue-600 text-white p-2" onClick={saveShiftDetails}>{ui('Save')}</button></div>
          </div>
        </div>
      )}
      {showProfileEditor && (
        <div className="fixed inset-0 z-[70] bg-slate-900/50 flex items-center justify-center p-3" onClick={() => setShowProfileEditor(false)}>
          <form onSubmit={saveMyProfile} onClick={e => e.stopPropagation()} className="w-full min-w-0 max-w-md max-h-[90dvh] overflow-y-auto overflow-x-clip bg-white rounded-2xl p-3 sm:p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between"><h2 className="text-lg font-bold">👤 {ui('My profile')}</h2><button type="button" aria-label={ui('Close profile')} onClick={() => setShowProfileEditor(false)}>✕</button></div>
            <label className="block text-sm font-medium">{ui('Display name')}
              <input required maxLength={60} value={profileName} onChange={e => setProfileName(e.target.value)} className="block mt-1 w-full border rounded-lg p-2" />
            </label>
            <label className="block text-sm font-medium">Chinese display name (中文名称)
              <input maxLength={60} value={profileChineseName} onChange={e => setProfileChineseName(e.target.value)} className="block mt-1 w-full border rounded-lg p-2" />
            </label>
            <div className="space-y-1"><div className="text-sm font-medium">{ui('My colour')}</div><ColorStudio value={profileColor} onChange={setProfileColor} lang={lang} /></div>
            <div className="rounded-lg border p-2 space-y-2"><label className="block text-sm font-semibold">{lang==='zh'?'界面主题颜色':lang==='ja'?'画面テーマ色':'Interface theme colour'}</label><div className="flex flex-wrap gap-2">{(['default','user','custom'] as const).map(mode=><label key={mode} className="flex gap-1 items-center text-xs"><input type="radio" checked={uiThemeMode===mode} onChange={()=>setUiThemeMode(mode)} />{mode==='default'?(lang==='zh'?'默认':lang==='ja'?'標準':'Default'):mode==='user'?(lang==='zh'?'用户颜色':lang==='ja'?'ユーザー色':'My colour'):(lang==='zh'?'自定义':lang==='ja'?'カスタム':'Custom')}</label>)}</div>{uiThemeMode==='custom'&&<input type="color" aria-label="Theme colour" value={uiThemeCustom} onChange={e=>setUiThemeCustom(e.target.value)} />}<button type="button" onClick={()=>setShowProfileEditor(false)} className="rounded-lg px-3 py-2 text-xs font-semibold text-white" style={{backgroundColor:safeAccent}}>{lang==='zh'?'应用主题并关闭':lang==='ja'?'テーマを適用して閉じる':'Apply theme and close'}</button><p className="text-[11px] text-slate-500">{lang==='zh'?'主题设置自动保存，无需保存个人资料。':lang==='ja'?'テーマ設定は自動保存されます。':'Theme changes save automatically, independently of profile changes.'}</p></div>
            <fieldset className="min-w-0 w-full max-w-full overflow-hidden"><legend className="text-sm font-medium mb-2">{ui('My icon')}</legend>
              <FacePicker value={profileIcon} onChange={setProfileIcon} />
            </fieldset>
            <div className="border-t pt-3 space-y-2"><p className="font-semibold text-sm">{ui('Change password (optional)')}</p>
              <input type="password" autoComplete="new-password" minLength={8} value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder={ui('New password (8+ characters)')} className="w-full border rounded-lg p-2 text-sm" />
              <input type="password" autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder={ui('Confirm new password')} className="w-full border rounded-lg p-2 text-sm" />
              <p className="text-xs text-slate-500">{ui('Leave both blank to keep your existing password.')}</p>
            </div>
            {profileMessage && <p role="alert" className="text-sm text-red-700">{profileMessage}</p>}
            <div className="flex gap-2"><button type="button" onClick={() => setShowProfileEditor(false)} className="flex-1 rounded-lg border p-2">{ui('Cancel')}</button><button type="submit" disabled={profileBusy} className="flex-1 rounded-lg bg-blue-600 text-white p-2 disabled:opacity-50">{profileBusy ? ui('Saving...') : ui('Save changes')}</button></div>
          </form>
        </div>
      )}
      {showMonthPicker && <div className="fixed inset-0 z-[80] bg-black/40 flex items-center justify-center p-4" onClick={()=>setShowMonthPicker(false)}>
        <div role="dialog" aria-modal="true" aria-label={ui('Choose calendar month')} className="bg-white rounded-2xl p-4 w-full max-w-sm space-y-4 shadow-xl" onClick={e=>e.stopPropagation()}>
          <h3 className="font-bold" style={{color:safeAccent}}>{ui('Choose calendar month')}</h3>
          <div className="flex items-center gap-2"><button type="button" onClick={()=>setPickYear(y=>y-1)} className="p-2 rounded-lg" style={{backgroundColor:themeTint}}>‹</button>
          <input type="number" min="1900" max="2100" value={pickYear} onChange={e=>setPickYear(Number(e.target.value))} className="w-full border rounded-lg p-2 text-center" aria-label="Year" />
          <button type="button" onClick={()=>setPickYear(y=>y+1)} className="p-2 rounded-lg" style={{backgroundColor:themeTint}}>›</button></div>
          <div className="grid grid-cols-3 gap-2">{Array.from({length:12},(_,i)=><button type="button" key={i} onClick={()=>setPickMonth(i)} className="rounded-lg p-2 text-sm border" style={pickMonth===i?{backgroundColor:safeAccent,color:'white'}:{backgroundColor:themeTint}}>{new Date(2024,i,1).toLocaleDateString(t.locale,{month:'short'})}</button>)}</div>
          <div className="flex justify-end gap-2"><button type="button" onClick={()=>setShowMonthPicker(false)} className="border rounded-lg px-4 py-2">{ui('Cancel')}</button><button type="button" className="rounded-lg px-4 py-2 text-white" style={{backgroundColor:safeAccent}} onClick={()=>{if(pickYear<1900||pickYear>2100)return;const d=new Date(pickYear,pickMonth,1);setCursorDate(d);if(viewMode==='day')setSelectedDate(toYMD(d));setShowMonthPicker(false);}}>{ui('Save')}</button></div>
        </div></div>}
      {notePreview && <div className="fixed z-[90] pointer-events-none w-64 max-h-64 overflow-auto rounded-xl border border-amber-300 bg-amber-100 text-amber-950 shadow-2xl p-3 text-xs" style={{left:Math.max(8,Math.min(notePreview.x+12,(typeof window!=='undefined'?window.innerWidth:400)-272)),top:Math.max(8,Math.min(notePreview.y+12,(typeof window!=='undefined'?window.innerHeight:600)-275))}}>
        {notePreview.notes.map(n=><div key={n.id} className="border-b border-amber-300/60 last:border-0 py-1"><b>{userIcon(n.profiles?.avatar_icon)} {personName(n.profiles)}</b><p className="whitespace-pre-wrap break-words">{n.content}</p></div>)}
      </div>}
      {showPeopleFilter && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4" onClick={() => setShowPeopleFilter(false)}>
          <div role="dialog" aria-modal="true" aria-label={ui('Visible rosters')} onClick={e => e.stopPropagation()}
            className="w-full max-w-sm bg-white rounded-2xl shadow-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div><h2 className="font-bold text-slate-900">👥 {t.showAllBtn} / {t.privacyVisibleLabel}</h2>
              <p className="text-[11px] text-slate-500">🟢 {ui('Connected')} / ⚪ {ui('Offline')}</p></div>
              <button type="button" onClick={() => setShowPeopleFilter(false)} className="h-9 w-9 rounded-lg bg-slate-100 font-bold" aria-label={ui('Close')}>✕</button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {visibleProfiles.map(p => {
                const active = visibleUserIds.includes(p.id);
                return <button type="button" key={p.id} aria-pressed={active} onClick={() => toggleUserVisibility(p.id)}
                  className={`min-h-12 px-2 rounded-xl border text-left text-xs font-semibold flex items-center gap-2 ${active ? 'bg-blue-50 border-blue-300 text-blue-900' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
                  <span className="h-3 w-3 rounded-full shrink-0" style={{backgroundColor:p.color}} />
                  <span className="truncate flex-1">{userIcon(p.avatar_icon)} {personName(p)}</span>
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${onlineUserIds.includes(p.id) ? 'bg-emerald-500' : 'bg-slate-300'}`}
                    title={ui(onlineUserIds.includes(p.id) ? 'Online' : 'Offline')} aria-label={ui(onlineUserIds.includes(p.id) ? 'Online' : 'Offline')} />
                  <span>{active ? '✓' : '○'}</span>
                </button>;
              })}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => updateVisibleUsers(visibleProfiles.map(p => p.id))} className="flex-1 min-h-10 bg-slate-100 rounded-xl font-bold text-xs">👁 {t.showAllBtn}</button>
              <button type="button" onClick={() => updateVisibleUsers([])} className="flex-1 min-h-10 bg-slate-100 rounded-xl font-bold text-xs">🙈 {t.privacyHiddenLabel}</button>
              <button type="button" onClick={() => setShowPeopleFilter(false)} className="flex-1 min-h-10 bg-blue-600 text-white rounded-xl font-bold text-xs">✓ {t.closeBtn}</button>
            </div>
          </div>
        </div>
      )}
      {/* Floating Mouse Hover Tooltip (Shows Full Shift Details on Hover) */}
      {hoveredInfo && !showDayModal && (
        <div
          className="hidden sm:block fixed z-50 pointer-events-none bg-slate-900/95 text-white text-xs rounded-xl px-3 py-2 shadow-xl border border-white/15 max-w-[230px]"
          style={{
            left: `${Math.min(hoveredInfo.x + 12, typeof window !== 'undefined' ? window.innerWidth - 240 : 600)}px`,
            top: `${Math.min(hoveredInfo.y + 12, typeof window !== 'undefined' ? window.innerHeight - 130 : 400)}px`,
          }}
        >
          <div className="flex items-center gap-1.5 font-bold text-sm">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: hoveredInfo.entry.shift_types?.color || '#3b82f6' }}
            />
            <span>{personName(hoveredInfo.entry.profiles)}</span>
          </div>
          <div className="font-semibold mt-0.5">
            {hoveredInfo.entry.shift_types?.short_code} — {tr(hoveredInfo.entry.shift_types?.name)}
          </div>
          <div className="text-slate-300 text-[11px] mt-0.5">
            {hoveredInfo.entry.shift_types?.start_time
              ? `${formatTime(hoveredInfo.entry.shift_types.start_time, t.allDayText)} – ${formatTime(
                  hoveredInfo.entry.shift_types.end_time,
                  t.allDayText
                )}`
              : t.allDayText}
          </div>
          {hoveredInfo.entry.notes && (
            <div className="text-amber-200 text-[11px] mt-1 border-t border-white/15 pt-1">
              {tr(hoveredInfo.entry.notes)}
            </div>
          )}
        </div>
      )}

      {/* Selected Day Details Modal */}
      {showDayModal && (
        <div
          onClick={() => setShowDayModal(false)}
          className="fixed inset-0 z-40 bg-black/40 flex items-end sm:items-center justify-center p-2"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-md rounded-2xl p-4 shadow-xl space-y-3 max-h-[80dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b pb-2">
              <div>
                <p className="text-[10px] text-slate-500 uppercase font-semibold">{t.selectedDateLabel}</p>
                <h2 className="font-bold text-sm">
                  {new Date(selectedDate + 'T00:00:00').toLocaleDateString(t.locale, {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </h2>
                {publicHolidays[selectedDate]?.map(holiday => (
                  <p key={holiday.name} className="mt-1 text-xs font-semibold text-amber-800">{holiday.icon} {holiday.name}</p>
                ))}
              </div>
              <button
                onClick={() => setShowDayModal(false)}
                className="text-xs bg-slate-100 px-2.5 py-1 rounded-lg font-medium"
              >
                {t.closeBtn}
              </button>
            </div>

            <div className="space-y-2">
              {selectedDayEntries.length === 0 && (
                <p className="text-xs text-slate-400 text-center py-4">{t.noShiftsDate}</p>
              )}
              {selectedDayEntries.map((entry) => (
                <div
                  key={entry.id}
                  role={canEditUserRoster(entry.user_id) ? 'button' : undefined}
                  tabIndex={canEditUserRoster(entry.user_id) ? 0 : undefined}
                  aria-label={canEditUserRoster(entry.user_id) ? ui('Notes / stamp') : undefined}
                  onClick={() => { if (canEditUserRoster(entry.user_id)) openShiftEditor(entry); }}
                  onKeyDown={e => { if (canEditUserRoster(entry.user_id) && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openShiftEditor(entry); } }}
                  className={`p-2.5 rounded-xl text-white flex justify-between items-center text-xs ${canEditUserRoster(entry.user_id) ? "cursor-pointer active:brightness-90" : ""}`}
                  style={{ backgroundColor: entry.shift_types?.color || '#3b82f6' }}
                >
                  <div>
                    <div className="font-bold">
                      {userIcon(entry.profiles?.avatar_icon)} {personName(entry.profiles)}: {entry.shift_types?.short_code}
                      {entry.stamp && <span className="inline-flex items-center gap-1 ml-2 rounded-md bg-white/25 px-1.5 py-0.5 text-[11px]" title={entry.stamp}><span>{stampIcon(entry.stamp)}</span><span>{entry.stamp}</span></span>}
                    </div>
                    <div className="opacity-95">{tr(entry.shift_types?.name)}</div>
                    <div className="opacity-90 text-[11px]">
                      {entry.shift_types?.start_time
                        ? `${formatTime(entry.shift_types.start_time, t.allDayText)} – ${formatTime(entry.shift_types.end_time, t.allDayText)}`
                        : t.allDayText}
                      {entry.notes ? ` • ${tr(entry.notes)}` : ''}
                    </div>
                  </div>
                  {canEditUserRoster(entry.user_id) && (
                    <button
                      onClick={e => { e.stopPropagation(); void handleRemoveEntry(entry.id); }} title={t.removeBtn} aria-label={t.removeBtn}
                      className="bg-black/25 hover:bg-black/40 px-2.5 py-1 rounded-lg text-xs"
                    >
                      🗑️
                    </button>
                  )}
                </div>
              ))}
            </div>

            <section className="border-t pt-3 space-y-2">
              <div className="flex justify-between items-center gap-2"><h3 className="text-sm font-bold">📝 {ui('Date sticky notes')}</h3>
                <label className="text-xs flex items-center gap-1"><input type="checkbox" checked={showOthersNotes} onChange={e => { setShowOthersNotes(e.target.checked); if (me?.id) localStorage.setItem('roster_show_others_notes_' + me.id, String(e.target.checked)); }} /> {ui('Show others')}</label></div>
              {stickyLoadError && <p role="alert" className="text-xs text-red-700">{stickyLoadError}</p>}
              {visibleStickyNotes.filter(n => n.note_date === selectedDate).map(n => (
                <div key={n.id} className="rounded-xl border p-3 text-xs shadow-sm" style={{backgroundColor:themeTint,borderColor:safeAccent}}>
                  <div className="flex justify-between gap-2"><span className="font-semibold">{userIcon(n.profiles?.avatar_icon)} {tr(n.profiles?.display_name) || ui('User')} · {n.is_public ? '👁 ' + ui('Shared') : '🔒 ' + ui('Private')}</span>
                  {(n.user_id === me.id || me.can_manage_users) && <span className="flex gap-2"><button type="button" onClick={() => startStickyEdit(n)}>✎ {ui('Edit')}</button><button type="button" onClick={() => deleteSticky(n.id)}>🗑 {ui('Delete')}</button></span>}</div>
                  <p className="whitespace-pre-wrap break-words mt-1">{n.content}</p>
                </div>
              ))}
              <textarea maxLength={2000} value={stickyDraft} onChange={e => setStickyDraft(e.target.value)} placeholder={ui('Write a sticky note for this date...')} className="w-full rounded-lg border p-2 text-sm" rows={2} />
              <div className="flex flex-wrap gap-2 items-center"><label className="text-xs"><input type="checkbox" checked={stickyPublic} onChange={e => setStickyPublic(e.target.checked)} /> {ui('Visible to others')}</label>
                 <label className="text-xs flex items-center gap-1"><input type="checkbox" checked={stickyOnCalendar} onChange={e => setStickyOnCalendar(e.target.checked)} /> {ui('Show on calendar')}</label>
                <button type="button" onClick={saveSticky} className="bg-amber-400 rounded-lg px-3 py-1.5 text-xs font-bold">{editingStickyId ? ui('Update note') : ui('+ Add note')}</button>
                {editingStickyId && <button type="button" onClick={() => startStickyEdit()} className="text-xs underline">{ui('Cancel edit')}</button>}</div>
              {noteError && <p role="alert" className="text-xs text-red-700">{noteError}</p>}
            </section>
            {canCreateShiftTypes && assignableShiftTypes.length > 0 && (
              <div className="pt-2 border-t space-y-2">
                <input
                  placeholder={t.notePlaceholder}
                  value={entryNotes}
                  onChange={(e) => setEntryNotes(e.target.value)}
                  className="w-full border rounded-lg px-2.5 py-1.5 text-xs"
                />
                <div className="flex flex-wrap gap-1.5">
                  {assignableShiftTypes.map((st) => (
                    <button
                      key={st.id}
                      onClick={() => placeShiftOnDate(st, selectedDate)}
                      className="px-2.5 py-1.5 rounded-lg text-white text-xs font-bold"
                      style={{ backgroundColor: st.color }}
                    >
                      + {st.short_code}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Shift Type Create/Edit Modal */}
      {showTypeManager && canCreateShiftTypes && (
        <div
          onClick={() => {
            resetTypeForm();
            setShowTypeManager(false);
          }}
          className="fixed inset-0 z-40 bg-black/40 flex items-end sm:items-center justify-center p-2"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-xl rounded-2xl p-4 shadow-xl space-y-3 max-h-[85dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b pb-2">
              <h2 className="font-bold text-sm">
                {editingTypeId ? t.editShiftTypeTitle : t.createShiftTypeTitle}
              </h2>
              <div className="flex items-center gap-2">
                {editingTypeId && (
                  <button
                    type="button"
                    onClick={resetTypeForm}
                    className="text-xs text-slate-500 underline"
                  >
                    {t.cancelEditBtn}
                  </button>
                )}
                <button
                  onClick={() => {
                    resetTypeForm();
                    setShowTypeManager(false);
                  }}
                  className="text-xs bg-slate-100 px-2.5 py-1 rounded-lg font-medium"
                >
                  {t.closeBtn}
                </button>
              </div>
            </div>

            {typeError && <p className="text-xs text-red-600 bg-red-50 p-2 rounded">{typeError}</p>}

            <form onSubmit={handleSaveShiftType} className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end">
              {me.can_manage_all_shifts && (
                <div>
                  <label className="block text-[11px] text-slate-500 mb-0.5">{t.personLabel}</label>
                  <select
                    value={targetOwnerId}
                    onChange={(e) => setTargetOwnerId(e.target.value)}
                    className="w-full border rounded-lg p-1.5 text-xs"
                  >
                    {profiles.map((p) => (
                      <option key={p.id} value={p.id}>{personName(p)}</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="sm:col-span-2">
                <label className="block text-[11px] text-slate-500 mb-0.5">{t.shiftNameLabel}</label>
                <input
                  required
                  placeholder={t.shiftNamePlaceholder}
                  value={typeName}
                  onChange={(e) => setTypeName(e.target.value)}
                  className="w-full border rounded-lg p-1.5 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">{t.shortCodeLabel}</label>
                <input
                  required
                  maxLength={15}
                  placeholder={t.shortCodePlaceholder}
                  value={shortCode}
                  onChange={(e) => setShortCode(e.target.value)}
                  className="w-full border rounded-lg p-1.5 text-xs uppercase"
                />
              </div>

              <div className="col-span-2 sm:col-span-6">
                <label className="block text-[11px] text-slate-500 mb-0.5">{t.colorLabel}</label>
                <ColorStudio value={typeColor} onChange={setTypeColor} lang={lang} />
              </div>

              <button type="submit" className="bg-blue-600 text-white py-1.5 px-3 rounded-lg text-xs font-medium">
                {editingTypeId ? t.updateTypeBtn : t.saveTypeBtn}
              </button>

              <div className="col-span-2 sm:col-span-6 flex flex-wrap items-center gap-3 pt-1">
                <label className="flex items-center gap-1.5 text-xs font-medium">
                  <input type="checkbox" checked={isAllDay} onChange={(e) => setIsAllDay(e.target.checked)} />
                  {t.allDayLabel}
                </label>
                {!isAllDay && (
                  <div className="flex items-center gap-1.5 text-xs">
                    <span>{t.startLabel}</span>
                    <input
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="border rounded p-1"
                    />
                    <span>{t.endLabel}</span>
                    <input
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="border rounded p-1"
                    />
                  </div>
                )}
              </div>
            </form>

            <div className="pt-2 border-t flex flex-wrap gap-1.5">
              {shiftTypes.map((st) => {
                const owner = profiles.find((p) => p.id === st.user_id);
                const editable = canEditUserRoster(st.user_id);
                return (
                  <div
                    key={st.id}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] text-white font-medium ${
                      editingTypeId === st.id ? 'ring-2 ring-offset-1 ring-blue-600' : ''
                    }`}
                    style={{ backgroundColor: st.color }}
                  >
                    <span>
                      {userIcon(owner?.avatar_icon)} [{personName(owner)}] {st.short_code} - {tr(st.name)} (
                      {st.start_time
                        ? `${formatTime(st.start_time, t.allDayText)}-${formatTime(st.end_time, t.allDayText)}`
                        : t.allDayText}
                      )
                    </span>
                    {editable && (
                      <div className="flex items-center gap-1 ml-1">
                        <button
                          type="button"
                          onClick={() => startEditingShiftType(st)}
                          className="bg-black/25 hover:bg-black/40 px-1.5 py-0.5 rounded text-[10px]"
                        >
                          {t.editBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteShiftType(st.id)}
                          className="bg-black/25 hover:bg-red-600 px-1.5 py-0.5 rounded text-[10px]"
                        >
                          {t.deleteBtn}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- HORIZONTALLY DIVIDED MULTI-SHIFT BLOCKS + HOVER DETAILS ---------------- */

// Full-width horizontal bands grouped by user, with owner markers and separators.
function DayShiftBands({ entries, isDeleteMode, canEditUserRoster, tr,
  onDeleteEntry, onHoverShift, onLeaveShift, compact = false,
}: {
  entries: RosterEntry[];
  isDeleteMode: boolean;
  canEditUserRoster: (ownerId: string) => boolean;
  tr: (text: string | null | undefined) => string;
  onDeleteEntry: (e: React.MouseEvent, entry: RosterEntry) => void;
  onHoverShift: (e: React.MouseEvent, entry: RosterEntry) => void;
  onLeaveShift: () => void;
  compact?: boolean;
}) {
  const groups = Array.from(new Set(entries.map((entry) => entry.user_id))).map((userId) => ({
    userId,
    shifts: entries.filter((entry) => entry.user_id === userId),
  }));
  // Keep all shifts full-width for readable codes, but group by owner.
  // Owner icons distinguish shifts; the shift-type colour remains unchanged.
  return (
    <div className="flex-1 min-h-[18px] w-full flex flex-col overflow-hidden">
      {groups.map((group, groupIndex) => (
        <div key={group.userId}
          className={`min-h-0 flex flex-col ${groupIndex > 0 ? 'border-t border-white' : ''}`}
          style={{ flex: compact ? '0 0 auto' : group.shifts.length }}>
          {group.shifts.map((entry, shiftIndex) => {
            const deletable = isDeleteMode && canEditUserRoster(entry.user_id);
            const ownerName = entry.profiles?.display_name || '';
            return (
              <div key={entry.id}
                onClick={ev => onDeleteEntry(ev, entry)}
                onMouseEnter={ev => onHoverShift(ev, entry)}
                onMouseMove={ev => onHoverShift(ev, entry)}
                onMouseLeave={onLeaveShift}
                title={`${ownerName}: ${entry.shift_types?.short_code || ''}`}
                style={{ backgroundColor: entry.shift_types?.color || '#3b82f6' }}
                className={`relative flex-1 min-h-[20px] flex items-center justify-center px-1 ${compact ? 'text-[10px] sm:text-xs' : 'text-xs'} text-white font-bold leading-tight ${shiftIndex > 0 ? 'border-t border-white/40' : ''} ${deletable ? 'cursor-pointer ring-2 ring-inset ring-red-200 active:brightness-75' : 'hover:brightness-110'}`}>
                <span title={ownerName} aria-label={`Shift belongs to ${ownerName}`} className="absolute top-0 right-0 z-30 h-5 w-5 flex items-center justify-center text-[11px] sm:text-sm leading-none bg-white/90 rounded-full">{singleAvatar(entry.profiles?.avatar_icon)}</span>
                {entry.stamp && <span title={entry.stamp} className="absolute bottom-0 left-0 z-10 rounded-tr bg-white/90 text-slate-900 text-[8px] sm:text-[10px] font-bold px-0.5">{entry.stamp}</span>}
                <span className="block w-full text-center whitespace-nowrap overflow-hidden text-clip drop-shadow-sm pt-1 sm:pt-0" style={{ fontSize: 'clamp(7px, 1.45vw, 13px)', letterSpacing: '-0.025em' }}>
                  {entry.shift_types?.short_code}
                </span>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function MonthGrid({
  cursorDate,
  publicHolidays,
  selectedDate,
  entriesByDate,
  stickyDates,
  calendarNotes,
  hiddenNotes,
  onNoteHover,
  onNoteLeave,
  onNoteTap,
  ui,
  weekdaysShort,
  isPaintMode,
  isDeleteMode,
  canEditUserRoster,
  tr,
  onSelectDate,
  onDeleteEntry,
  onHoverShift,
  onLeaveShift,
}: {
  cursorDate: Date;
  publicHolidays: Record<string, CalendarHoliday[]>;
  selectedDate: string;
  entriesByDate: Record<string, RosterEntry[]>;
  stickyDates: Set<string>;
  calendarNotes: StickyNote[];
  hiddenNotes: StickyNote[];
  onNoteHover: (notes:StickyNote[],x:number,y:number)=>void;
  onNoteLeave: ()=>void;
  onNoteTap: (ymd:string)=>void;
  ui: (label: string) => string;
  weekdaysShort: string[];
  isPaintMode: boolean;
  isDeleteMode: boolean;
  canEditUserRoster: (ownerId: string) => boolean;
  tr: (text: string | null | undefined) => string;
  onSelectDate: (ymd: string) => void;
  onDeleteEntry: (e: React.MouseEvent, entry: RosterEntry) => void;
  onHoverShift: (e: React.MouseEvent, entry: RosterEntry) => void;
  onLeaveShift: () => void;
}) {
  const year = cursorDate.getFullYear();
  const month = cursorDate.getMonth();
  const firstDay = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayYMD = toYMD(new Date());

  const totalCells = 42; // Always show six Monday-first weeks in month view.
  const numRows = 6;

  const calendarDays = Array.from({ length: totalCells }, (_, idx) => {
    const dayOffset = idx - firstDay + 1;
    const dateObj = new Date(year, month, dayOffset);
    const isCurrentMonth = dateObj.getMonth() === month;
    return {
      ymd: toYMD(dateObj),
      dayNumber: dateObj.getDate(),
      isCurrentMonth,
    };
  });

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="grid grid-cols-7 text-center text-[9px] sm:text-xs font-bold text-slate-600 pb-0.5 shrink-0">
        {weekdaysShort.map((d, idx) => (
          <div key={idx}>{d}</div>
        ))}
      </div>

      <div
        className="flex-1 min-h-0 grid grid-cols-7 gap-px sm:gap-0.5"
        style={{
          gridTemplateRows: `repeat(${numRows}, minmax(0, 1fr))`,
        }}
      >
        {calendarDays.map((cell) => {
          const dayEntries = entriesByDate[cell.ymd] || [];
          const hasShifts = dayEntries.length > 0;
          const isSelected = cell.ymd === selectedDate;
          const isToday = cell.ymd === todayYMD;
          const holidays = publicHolidays[cell.ymd] || [];

          return (
            <div
              key={cell.ymd}
              role="button"
              tabIndex={0}
              onClick={() => onSelectDate(cell.ymd)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') onSelectDate(cell.ymd);
              }}
              className={`relative rounded sm:rounded-lg border overflow-hidden flex flex-col transition ${
                isPaintMode ? 'cursor-pointer active:scale-[0.98]' : 'cursor-pointer'
              } ${
                isSelected
                  ? 'border-slate-900 ring-2 ring-slate-900/50'
                  : hasShifts
                  ? 'border-black/15'
                  : cell.isCurrentMonth
                  ? 'border-slate-200 bg-white hover:bg-slate-50'
                  : 'border-slate-300 bg-slate-300 hover:bg-slate-400'
              } ${hasShifts && !cell.isCurrentMonth ? 'opacity-55 grayscale-[0.15]' : ''}`}
            >
              {/* Date Number Badge Overlaid in Top-Left Corner */}
              <span
                className={`absolute top-0.5 left-0.5 z-10 pointer-events-none text-[11px] sm:text-xs font-bold w-5 h-5 sm:w-6 sm:h-6 flex items-center justify-center rounded-full ${
                  isToday
                    ? 'bg-blue-600 text-white shadow'
                    : hasShifts
                    ? 'bg-black/30 text-white'
                    : cell.isCurrentMonth
                    ? 'text-slate-800'
                    : 'text-slate-400'
                }`}
              >
                {cell.dayNumber}
              </span>
              {holidays.length > 0 && (
                <div className={`absolute ${hasShifts ? 'top-7 sm:top-8 left-0.5' : 'top-0.5 right-0.5'} z-20 flex gap-0.5 rounded-full bg-white/90 px-0.5 py-0.5 text-[9px] sm:text-xs leading-none shadow-sm`}>
                  {holidays.map(holiday => (
                    <span key={holiday.name} aria-label={holiday.name} title={holiday.name}>{holiday.icon}</span>
                  ))}
                </div>
              )}

              {hiddenNotes.some(n=>n.note_date===cell.ymd) && <span onMouseEnter={e=>onNoteHover(hiddenNotes.filter(n=>n.note_date===cell.ymd),e.clientX,e.clientY)} onMouseMove={e=>onNoteHover(hiddenNotes.filter(n=>n.note_date===cell.ymd),e.clientX,e.clientY)} onMouseLeave={onNoteLeave} onClick={e=>{if(typeof window!=='undefined' && window.matchMedia('(hover: none), (pointer: coarse)').matches){e.stopPropagation();onNoteTap(cell.ymd);}}} aria-label={ui('Date has sticky notes')} title={ui('Sticky notes')} className="absolute bottom-0 right-0 z-20 text-[10px] sm:text-sm bg-amber-100 rounded-tl cursor-help">📝</span>}
              {(hasShifts || calendarNotes.some(n => n.note_date === cell.ymd)) && <div className="flex-1 min-h-0 flex flex-col overflow-hidden rounded-md bg-slate-50/80" style={{boxShadow:'inset 0 0 0 1px rgba(100,116,139,.12)'}}>
              {hasShifts && (
                <DayShiftBands
                  entries={dayEntries}
                  isDeleteMode={isDeleteMode}
                  canEditUserRoster={canEditUserRoster}
                  tr={tr}
                  onDeleteEntry={onDeleteEntry}
                  onHoverShift={onHoverShift}
                  onLeaveShift={onLeaveShift}
                  compact={calendarNotes.some(n => n.note_date === cell.ymd) && (dayEntries.length > 2 || calendarNotes.filter(n => n.note_date === cell.ymd).map(n => n.content).join(' ').length > 55)}
                />
              )}
              {calendarNotes.some(n => n.note_date === cell.ymd) && (
                <div className={`${calendarNotes.filter(n => n.note_date === cell.ymd).map(n => n.content).join(' ').length > 55 ? 'flex-1 min-h-0' : 'shrink-0 max-h-[45%]'} overflow-hidden border-t border-amber-200/70 bg-amber-50/90 text-amber-950 text-[9px] sm:text-[11px] leading-[1.15] px-0.5 py-0`}
                  title={calendarNotes.filter(n => n.note_date === cell.ymd).map(n => n.content).join(' | ')}>
                  <div className="whitespace-normal [word-break:break-all] [overflow-wrap:anywhere] text-left w-full">{calendarNotes.filter(n => n.note_date === cell.ymd).map((n,i) => <span key={n.id} className="inline">{i > 0 ? ' · ' : ''}<span aria-label={ui('Sticky notes')} className="inline text-[9px] leading-none">📝</span>{n.content.replace(/\s+/g, ' ').trim()}</span>)}</div>
                </div>
              )}
              </div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function WeekGrid({
  cursorDate,
  daysCount = 7,
  publicHolidays,
  selectedDate,
  entriesByDate,
  locale,
  stickyDates,
  isPaintMode,
  isDeleteMode,
  canEditUserRoster,
  tr,
  onSelectDate,
  onDeleteEntry,
  onHoverShift,
  onLeaveShift,
}: {
  cursorDate: Date;
  daysCount?: number;
  publicHolidays: Record<string, CalendarHoliday[]>;
  selectedDate: string;
  entriesByDate: Record<string, RosterEntry[]>;
  locale: string;
  stickyDates: Set<string>;
  isPaintMode: boolean;
  isDeleteMode: boolean;
  canEditUserRoster: (ownerId: string) => boolean;
  tr: (text: string | null | undefined) => string;
  onSelectDate: (ymd: string) => void;
  onDeleteEntry: (e: React.MouseEvent, entry: RosterEntry) => void;
  onHoverShift: (e: React.MouseEvent, entry: RosterEntry) => void;
  onLeaveShift: () => void;
}) {
  const startOfWeek = new Date(cursorDate);
  startOfWeek.setDate(cursorDate.getDate() - ((cursorDate.getDay() + 6) % 7));

  const days = Array.from({ length: daysCount }, (_, i) => {
    const d = new Date(startOfWeek);
    d.setDate(startOfWeek.getDate() + i);
    return d;
  });

  return (
    <div className="flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-7 gap-1 overflow-y-auto">
      {days.map((d) => {
        const ymd = toYMD(d);
        const dayEntries = entriesByDate[ymd] || [];
        const hasShifts = dayEntries.length > 0;
        const isSelected = ymd === selectedDate;
        const holidays = publicHolidays[ymd] || [];

        return (
          <div
            key={ymd}
            role="button"
            tabIndex={0}
            onClick={() => onSelectDate(ymd)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') onSelectDate(ymd);
            }}
            className={`rounded-lg border overflow-hidden flex flex-col cursor-pointer transition ${
              isPaintMode ? 'active:scale-[0.98]' : ''
            } ${
              isSelected
                ? 'border-slate-900 ring-2 ring-slate-900/40'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <div className="text-xs font-bold px-2 py-1 border-b bg-slate-50 text-slate-700 shrink-0">
              {d.toLocaleDateString(locale, { weekday: 'short', day: 'numeric' })} {stickyDates.has(ymd) ? '📝' : ''}
              {holidays.map(holiday => <span key={holiday.name} className="ml-1" aria-label={holiday.name} title={holiday.name}>{holiday.icon}</span>)}
            </div>
            {hasShifts && (
              <DayShiftBands
                entries={dayEntries}
                isDeleteMode={isDeleteMode}
                canEditUserRoster={canEditUserRoster}
                tr={tr}
                onDeleteEntry={onDeleteEntry}
                onHoverShift={onHoverShift}
                onLeaveShift={onLeaveShift}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function YearGrid({
  year,
  publicHolidays,
  entriesByDate,
  locale,
  onPickDay,
}: {
  year: number;
  publicHolidays: Record<string, CalendarHoliday[]>;
  entriesByDate: Record<string, RosterEntry[]>;
  locale: string;
  onPickDay: (ymd: string) => void;
}) {
  const months = Array.from({ length: 12 }, (_, m) => m);

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
      {months.map((month) => {
        const firstDay = (new Date(year, month, 1).getDay() + 6) % 7;
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const totalCells = Math.ceil((firstDay + daysInMonth) / 7) * 7;

        const cells = Array.from({ length: totalCells }, (_, idx) => {
          const dayOffset = idx - firstDay + 1;
          const d = new Date(year, month, dayOffset);
          return {
            ymd: toYMD(d),
            day: d.getDate(),
            isCurrentMonth: d.getMonth() === month,
          };
        });

        return (
          <div key={month} className="border rounded-xl p-1.5">
            <p className="text-xs font-bold text-center mb-1">
              {new Date(year, month, 1).toLocaleDateString(locale, { month: 'short' })}
            </p>
            <div className="grid grid-cols-7 gap-0.5 text-[9px] text-center">
              {cells.map((cell) => {
                const dayEntries = entriesByDate[cell.ymd] || [];
                const holidays = publicHolidays[cell.ymd] || [];
                const hasShifts = dayEntries.length > 0;
                const colors = dayEntries.map((e) => e.shift_types?.color || '#3b82f6');
                const bgStyle: React.CSSProperties =
                  colors.length === 0
                    ? {}
                    : colors.length === 1
                    ? { backgroundColor: colors[0] }
                    : {
                        background: `linear-gradient(180deg, ${colors
                          .map(
                            (c, i) =>
                              `${c} ${(i * 100) / colors.length}%, ${c} ${((i + 1) * 100) / colors.length}%`
                          )
                          .join(', ')})`,
                      };

                return (
                  <button
                    key={cell.ymd}
                    onClick={() => onPickDay(cell.ymd)}
                    aria-label={`${cell.ymd}${holidays.length > 0 ? `: ${holidays.map(holiday => holiday.name).join(', ')}` : ''}`}
                    title={holidays.map(holiday => holiday.name).join(', ') || undefined}
                    className={`aspect-square rounded flex items-center justify-center gap-0.5 font-medium ${
                      !hasShifts && !cell.isCurrentMonth ? 'bg-slate-100 text-slate-400' : ''
                    } ${hasShifts && !cell.isCurrentMonth ? 'opacity-65' : ''}`}
                    style={{
                      ...bgStyle,
                      color: hasShifts ? '#ffffff' : cell.isCurrentMonth ? '#334155' : undefined,
                    }}
                  >
                    {cell.day}
                    {holidays.map(holiday => <span key={holiday.name} aria-hidden="true" className="text-[7px] leading-none">{holiday.icon}</span>)}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
