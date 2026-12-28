'use client';

import { useEffect, useState, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

type Profile = {
  id: string;
  username: string;
  display_name: string;
  can_manage_own_shifts: boolean;
  can_manage_all_shifts: boolean;
  can_manage_users: boolean;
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
  shift_types?: ShiftType;
  profiles?: Profile;
};

type ViewMode = 'month' | 'week' | 'day' | 'year';
type Lang = 'en' | 'zh' | 'ja';

const TRANSLATIONS: Record<
  Lang,
  {
    appTitle: string;
    signedInAs: string;
    shiftTypesBtn: string;
    closeShiftTypesBtn: string;
    usersBtn: string;
    logoutBtn: string;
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
    allDayLabel: string;
    startLabel: string;
    endLabel: string;
    allDayText: string;
    todayBtn: string;
    showPeopleLabel: string;
    showAllBtn: string;
    views: Record<ViewMode, string>;
    weekdaysShort: string[];
    scheduleFor: string;
    noShiftsDay: string;
    removeBtn: string;
    selectedDateLabel: string;
    rosteredShiftsLabel: string;
    noShiftsDate: string;
    paintBrushLabel: string;
    paintBrushActiveHint: string;
    paintBrushOffHint: string;
    stopPaintingBtn: string;
    notePlaceholder: string;
    hintCreateTypes: string;
    confirmDeleteType: string;
    loading: string;
    translating: string;
    locale: string;
  }
> = {
  en: {
    appTitle: 'Shared Roster',
    signedInAs: 'Signed in as',
    shiftTypesBtn: '+ Shift Types',
    closeShiftTypesBtn: 'Close Shift Types',
    usersBtn: 'Users',
    logoutBtn: 'Logout',
    createShiftTypeTitle: 'Create Custom Shift Type',
    editShiftTypeTitle: 'Edit Shift Type',
    cancelEditBtn: 'Cancel Edit',
    personLabel: 'Person',
    shiftNameLabel: 'Shift Name',
    shiftNamePlaceholder: 'e.g. Morning, Night, RDO',
    shortCodeLabel: 'Short Code',
    shortCodePlaceholder: 'e.g. MORN-12, N12',
    colorLabel: 'Color',
    saveTypeBtn: 'Save Type',
    updateTypeBtn: 'Update Type',
    editBtn: 'Edit',
    deleteBtn: 'Delete',
    allDayLabel: 'All-Day / No Fixed Hours (e.g. Day Off, Leave)',
    startLabel: 'Start:',
    endLabel: 'End:',
    allDayText: 'All Day',
    todayBtn: 'Today',
    showPeopleLabel: 'Show on Calendar:',
    showAllBtn: 'All',
    views: { month: 'Month', week: 'Week', day: 'Day', year: 'Year' },
    weekdaysShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    scheduleFor: 'Schedule for',
    noShiftsDay: 'No shifts rostered on this day.',
    removeBtn: 'Remove',
    selectedDateLabel: 'Selected Date',
    rosteredShiftsLabel: 'Rostered Shifts on Selected Day',
    noShiftsDate: 'No shifts on this date.',
    paintBrushLabel: 'Quick-Place Shift (Pick Shift → Tap Day):',
    paintBrushActiveHint: 'Selected! Tap any day on the calendar to place this shift (tap again to add multiple).',
    paintBrushOffHint: 'Select a shift below, then tap any day on the calendar to place it.',
    stopPaintingBtn: 'Done Placing',
    notePlaceholder: 'Optional note before placing...',
    hintCreateTypes: 'Click + Shift Types at the top to create your colored shifts first.',
    confirmDeleteType: 'Delete this shift type? Any calendar days using it will also be removed.',
    loading: 'Loading roster...',
    translating: 'Translating...',
    locale: 'en-AU',
  },
  zh: {
    appTitle: '家庭共享排班表',
    signedInAs: '当前登录：',
    shiftTypesBtn: '+ 班次类型',
    closeShiftTypesBtn: '关闭班次设置',
    usersBtn: '用户管理',
    logoutBtn: '退出',
    createShiftTypeTitle: '创建自定义班次类型',
    editShiftTypeTitle: '编辑班次类型',
    cancelEditBtn: '取消编辑',
    personLabel: '所属人员',
    shiftNameLabel: '班次名称',
    shiftNamePlaceholder: '例如：早班、夜班、休息',
    shortCodeLabel: '班次代码',
    shortCodePlaceholder: '例如：早班12H、NIGHT-A',
    colorLabel: '颜色',
    saveTypeBtn: '保存班次',
    updateTypeBtn: '更新班次',
    editBtn: '编辑',
    deleteBtn: '删除',
    allDayLabel: '全天 / 无固定时间（例如：休息、年假）',
    startLabel: '开始：',
    endLabel: '结束：',
    allDayText: '全天',
    todayBtn: '今天',
    showPeopleLabel: '显示人员排班：',
    showAllBtn: '全部',
    views: { month: '月', week: '周', day: '日', year: '年' },
    weekdaysShort: ['日', '一', '二', '三', '四', '五', '六'],
    scheduleFor: '排班详情：',
    noShiftsDay: '当天暂无排班。',
    removeBtn: '移除',
    selectedDateLabel: '已选日期',
    rosteredShiftsLabel: '已选日期班次',
    noShiftsDate: '此日期暂无班次。',
    paintBrushLabel: '快速排班（先选班次 → 再点日历日期）：',
    paintBrushActiveHint: '已选中！直接点击日历上的任意日期即可添加（可重复点击添加多个班次）。',
    paintBrushOffHint: '请先在下方选择一个班次，然后点击日历日期放置。',
    stopPaintingBtn: '完成放置',
    notePlaceholder: '放置前可选备注...',
    hintCreateTypes: '请先点击顶部的“+ 班次类型”创建您的彩色班次。',
    confirmDeleteType: '确定删除此班次类型？日历中使用该班次的记录也会一并删除。',
    loading: '正在加载排班表...',
    translating: '正在翻译...',
    locale: 'zh-CN',
  },
  ja: {
    appTitle: '共有シフト表',
    signedInAs: 'ログイン中：',
    shiftTypesBtn: '+ シフト種別',
    closeShiftTypesBtn: '閉じる',
    usersBtn: 'ユーザー管理',
    logoutBtn: 'ログアウト',
    createShiftTypeTitle: 'カスタムシフト種別の作成',
    editShiftTypeTitle: 'シフト種別の編集',
    cancelEditBtn: 'キャンセル',
    personLabel: '担当者',
    shiftNameLabel: 'シフト名',
    shiftNamePlaceholder: '例：日勤、夜勤、公休',
    shortCodeLabel: '短縮コード',
    shortCodePlaceholder: '例：DAY-12、NIGHT-A',
    colorLabel: 'カラー',
    saveTypeBtn: '保存',
    updateTypeBtn: '更新',
    editBtn: '編集',
    deleteBtn: '削除',
    allDayLabel: '終日 / 時間指定なし（例：休日、有給）',
    startLabel: '開始：',
    endLabel: '終了：',
    allDayText: '終日',
    todayBtn: '今日',
    showPeopleLabel: '表示ユーザー：',
    showAllBtn: '全員',
    views: { month: '月', week: '週', day: '日', year: '年' },
    weekdaysShort: ['日', '月', '火', '水', '木', '金', '土'],
    scheduleFor: 'スケジュール：',
    noShiftsDay: 'この日のシフトはありません。',
    removeBtn: '削除',
    selectedDateLabel: '選択中の日付',
    rosteredShiftsLabel: '選択日のシフト',
    noShiftsDate: 'この日にシフトはありません。',
    paintBrushLabel: 'クイック配置（シフト選択 → 日付をタップ）：',
    paintBrushActiveHint: '選択中！カレンダーの日付をタップして配置（複数追加可能）。',
    paintBrushOffHint: '下のシフトを選んでから、カレンダーの日付をタップしてください。',
    stopPaintingBtn: '配置終了',
    notePlaceholder: '配置前のメモ（任意）...',
    hintCreateTypes: '先に上部の「+ シフト種別」からシフトを作成してください。',
    confirmDeleteType: 'このシフト種別を削除しますか？カレンダー上の該当シフトも削除されます。',
    loading: '読み込み中...',
    translating: '翻訳中...',
    locale: 'ja-JP',
  },
};

const toYMD = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const formatTime = (t: string | null, allDayText: string) => (t ? t.slice(0, 5) : allDayText);

// Build CSS background style filling the entire day cell (supports 1 or multiple shift colors)
function getFullCellBackground(dayEntries: RosterEntry[]): React.CSSProperties {
  if (dayEntries.length === 0) return {};
  const colors = dayEntries.map((e) => e.shift_types?.color || '#3b82f6');
  if (colors.length === 1) {
    return { backgroundColor: colors[0] };
  }
  const step = 100 / colors.length;
  const stops = colors
    .map((c, idx) => `${c} ${idx * step}%, ${c} ${(idx + 1) * step}%`)
    .join(', ');
  return { background: `linear-gradient(135deg, ${stops})` };
}

export default function RosterCalendarPage() {
  const [me, setMe] = useState<Profile | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [shiftTypes, setShiftTypes] = useState<ShiftType[]>([]);
  const [entries, setEntries] = useState<RosterEntry[]>([]);

  const [lang, setLang] = useState<Lang>('en');
  const t = TRANSLATIONS[lang];

  const [dynamicDict, setDynamicDict] = useState<Record<string, Record<string, string>>>({});
  const [isTranslating, setIsTranslating] = useState(false);

  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [cursorDate, setCursorDate] = useState<Date>(new Date());
  const [selectedDate, setSelectedDate] = useState<string>(toYMD(new Date()));

  // Multi-user toggle visibility (Set of visible user IDs)
  const [visibleUserIds, setVisibleUserIds] = useState<string[]>([]);

  // Active shift brush (pick a shift type -> click any day block to place it)
  const [activeShiftTypeId, setActiveShiftTypeId] = useState<string | null>(null);

  // Shift Type Create/Edit State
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
  const router = useRouter();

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
  };

  const tr = useCallback(
    (text: string | null | undefined) => {
      if (!text) return '';
      return dynamicDict[lang]?.[text] || text;
    },
    [dynamicDict, lang]
  );

  useEffect(() => {
    const allTexts = new Set<string>();
    shiftTypes.forEach((st) => {
      if (st.name) allTexts.add(st.name);
      if (st.short_code) allTexts.add(st.short_code);
    });
    entries.forEach((e) => {
      if (e.notes) allTexts.add(e.notes);
      if (e.shift_types?.name) allTexts.add(e.shift_types.name);
      if (e.shift_types?.short_code) allTexts.add(e.shift_types.short_code);
    });

    const currentLangCache = dynamicDict[lang] || {};
    const missing = Array.from(allTexts).filter((txt) => !(txt in currentLangCache));

    if (missing.length === 0) return;

    let cancelled = false;
    setIsTranslating(true);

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
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsTranslating(false);
      });

    return () => {
      cancelled = true;
    };
  }, [lang, shiftTypes, entries, dynamicDict]);

  const loadAll = async (initializeUsers = false) => {
    const [{ data: pData }, { data: stData }, { data: reData }] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at'),
      supabase.from('shift_types').select('*').order('created_at'),
      supabase.from('roster_entries').select('*, shift_types(*), profiles(*)').order('created_at'),
    ]);
    if (pData) {
      setProfiles(pData);
      if (initializeUsers) {
        setVisibleUserIds(pData.map((p: Profile) => p.id));
      }
    }
    if (stData) setShiftTypes(stData);
    if (reData) setEntries(reData);
  };

  useEffect(() => {
    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return router.push('/login');

      const { data: myProfile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single();

      if (!myProfile) return router.push('/login');
      setMe(myProfile);
      setTargetOwnerId(myProfile.id);
      await loadAll(true);
    };

    init();

    const channel = supabase
      .channel('roster-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shift_types' }, () => loadAll(false))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'roster_entries' }, () => loadAll(false))
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const canCreateShiftTypes = me ? me.can_manage_own_shifts || me.can_manage_all_shifts : false;

  const canEditUserRoster = (ownerId: string) => {
    if (!me) return false;
    if (me.can_manage_all_shifts) return true;
    return me.can_manage_own_shifts && me.id === ownerId;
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

  // Filter entries by toggled user visibility
  const visibleEntries = useMemo(() => {
    return entries.filter((e) => visibleUserIds.includes(e.user_id));
  }, [entries, visibleUserIds]);

  const entriesByDate = useMemo(() => {
    const map: Record<string, RosterEntry[]> = {};
    for (const entry of visibleEntries) {
      if (!map[entry.shift_date]) map[entry.shift_date] = [];
      map[entry.shift_date].push(entry);
    }
    return map;
  }, [visibleEntries]);

  const toggleUserVisibility = (userId: string) => {
    setVisibleUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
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

  // Place selected shift type onto target date (supports multiple shifts per day)
  const placeShiftOnDate = async (st: ShiftType, dateYMD: string) => {
    if (!canEditUserRoster(st.user_id)) return;
    // Automatically ensure the shift owner's layer is visible on calendar
    if (!visibleUserIds.includes(st.user_id)) {
      setVisibleUserIds((prev) => [...prev, st.user_id]);
    }
    await supabase.from('roster_entries').insert({
      user_id: st.user_id,
      shift_type_id: st.id,
      shift_date: dateYMD,
      notes: entryNotes.trim() || null,
    });
    await loadAll(false);
  };

  // Clicking any day block selects it AND places the active shift type if one is chosen
  const handleDayBlockClick = async (ymd: string, adjustMonth = false) => {
    setSelectedDate(ymd);
    if (adjustMonth) {
      const picked = new Date(ymd + 'T00:00:00');
      if (
        picked.getMonth() !== cursorDate.getMonth() ||
        picked.getFullYear() !== cursorDate.getFullYear()
      ) {
        setCursorDate(new Date(picked.getFullYear(), picked.getMonth(), 1));
      }
    }
    if (activeShiftType) {
      await placeShiftOnDate(activeShiftType, ymd);
    }
  };

  const handleRemoveEntry = async (entryId: string) => {
    await supabase.from('roster_entries').delete().eq('id', entryId);
    await loadAll(false);
  };

  const stepDate = (dir: -1 | 1) => {
    const d = new Date(cursorDate);
    if (viewMode === 'month') d.setMonth(d.getMonth() + dir);
    if (viewMode === 'week') d.setDate(d.getDate() + dir * 7);
    if (viewMode === 'day') {
      d.setDate(d.getDate() + dir);
      setSelectedDate(toYMD(d));
    }
    if (viewMode === 'year') d.setFullYear(d.getFullYear() + dir);
    setCursorDate(d);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/login');
  };

  if (!me) return <div className="p-8 text-center text-slate-500">{t.loading}</div>;

  const selectedDayEntries = entriesByDate[selectedDate] || [];

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      {/* Top Navigation Bar */}
      <header className="bg-white border-b sticky top-0 z-20 px-3 sm:px-4 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-bold text-lg text-slate-900">{t.appTitle}</h1>
              {isTranslating && <span className="text-[11px] text-blue-600">{t.translating}</span>}
            </div>
            <p className="text-xs text-slate-500">
              {t.signedInAs} <strong>{me.display_name}</strong>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Language"
              value={lang}
              onChange={(e) => handleLanguageChange(e.target.value as Lang)}
              className="border rounded-lg px-2 py-1.5 text-xs font-medium bg-slate-50"
            >
              <option value="en">EN</option>
              <option value="zh">中文</option>
              <option value="ja">日本語</option>
            </select>

            {canCreateShiftTypes && (
              <button
                onClick={() => {
                  if (showTypeManager) resetTypeForm();
                  setShowTypeManager(!showTypeManager);
                }}
                className="text-xs sm:text-sm bg-blue-600 text-white px-3 py-1.5 rounded-lg font-medium hover:bg-blue-700"
              >
                {showTypeManager ? t.closeShiftTypesBtn : t.shiftTypesBtn}
              </button>
            )}
            {me.can_manage_users && (
              <Link href="/admin" className="text-xs sm:text-sm bg-slate-100 px-3 py-1.5 rounded-lg font-medium">
                {t.usersBtn}
              </Link>
            )}
            <button onClick={handleLogout} className="text-xs sm:text-sm text-slate-500 px-2 py-1.5">
              {t.logoutBtn}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-1.5 sm:px-4 pt-3 space-y-3">
        {/* Shift Type Builder / Editor Drawer */}
        {showTypeManager && canCreateShiftTypes && (
          <section className="bg-white p-4 rounded-2xl border shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm">
                {editingTypeId ? t.editShiftTypeTitle : t.createShiftTypeTitle}
              </h2>
              {editingTypeId && (
                <button
                  type="button"
                  onClick={resetTypeForm}
                  className="text-xs text-slate-500 hover:text-slate-800 underline"
                >
                  {t.cancelEditBtn}
                </button>
              )}
            </div>

            {typeError && (
              <p className="text-xs text-red-600 bg-red-50 p-2 rounded-lg">{typeError}</p>
            )}

            <form onSubmit={handleSaveShiftType} className="grid grid-cols-1 sm:grid-cols-6 gap-3 items-end">
              {me.can_manage_all_shifts && (
                <div>
                  <label className="block text-xs text-slate-500 mb-1">{t.personLabel}</label>
                  <select
                    value={targetOwnerId}
                    onChange={(e) => setTargetOwnerId(e.target.value)}
                    className="w-full border rounded-lg p-2 text-sm"
                  >
                    {profiles.map((p) => (
                      <option key={p.id} value={p.id}>{p.display_name}</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="sm:col-span-2">
                <label className="block text-xs text-slate-500 mb-1">{t.shiftNameLabel}</label>
                <input
                  required
                  placeholder={t.shiftNamePlaceholder}
                  value={typeName}
                  onChange={(e) => setTypeName(e.target.value)}
                  className="w-full border rounded-lg p-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-500 mb-1">{t.shortCodeLabel}</label>
                <input
                  required
                  maxLength={15}
                  placeholder={t.shortCodePlaceholder}
                  value={shortCode}
                  onChange={(e) => setShortCode(e.target.value)}
                  className="w-full border rounded-lg p-2 text-sm uppercase"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-500 mb-1">{t.colorLabel}</label>
                <input
                  type="color"
                  value={typeColor}
                  onChange={(e) => setTypeColor(e.target.value)}
                  className="w-full h-9 border rounded-lg cursor-pointer"
                />
              </div>

              <button type="submit" className="bg-blue-600 text-white py-2 px-4 rounded-lg text-sm font-medium">
                {editingTypeId ? t.updateTypeBtn : t.saveTypeBtn}
              </button>

              <div className="sm:col-span-6 flex flex-wrap items-center gap-4 pt-1">
                <label className="flex items-center gap-2 text-xs font-medium">
                  <input type="checkbox" checked={isAllDay} onChange={(e) => setIsAllDay(e.target.checked)} />
                  {t.allDayLabel}
                </label>
                {!isAllDay && (
                  <div className="flex items-center gap-2 text-xs">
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

            <div className="pt-3 border-t flex flex-wrap gap-2">
              {shiftTypes.map((st) => {
                const owner = profiles.find((p) => p.id === st.user_id);
                const editable = canEditUserRoster(st.user_id);
                return (
                  <div
                    key={st.id}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs text-white font-medium ${
                      editingTypeId === st.id ? 'ring-2 ring-offset-2 ring-blue-600' : ''
                    }`}
                    style={{ backgroundColor: st.color }}
                  >
                    <span>
                      [{owner?.display_name}] {tr(st.short_code)} - {tr(st.name)} (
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
                          className="bg-black/25 hover:bg-black/40 px-2 py-0.5 rounded text-[11px]"
                        >
                          {t.editBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteShiftType(st.id)}
                          className="bg-black/25 hover:bg-red-600 px-2 py-0.5 rounded text-[11px]"
                        >
                          {t.deleteBtn}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Quick-Place Shift Brush Bar (Choose Shift Type -> Tap Day Block to Place) */}
        {assignableShiftTypes.length > 0 && (
          <section className="bg-white p-3 rounded-2xl border shadow-sm space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-700">{t.paintBrushLabel}</p>
              {activeShiftType && (
                <button
                  onClick={() => setActiveShiftTypeId(null)}
                  className="text-xs bg-slate-800 text-white px-2.5 py-1 rounded-lg font-medium"
                >
                  {t.stopPaintingBtn}
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {assignableShiftTypes.map((st) => {
                const owner = profiles.find((p) => p.id === st.user_id);
                const isSelectedBrush = activeShiftTypeId === st.id;
                return (
                  <button
                    key={st.id}
                    onClick={() => setActiveShiftTypeId(isSelectedBrush ? null : st.id)}
                    className={`px-3 py-2 rounded-xl text-white text-xs font-bold transition flex items-center gap-1.5 ${
                      isSelectedBrush
                        ? 'ring-4 ring-offset-1 ring-slate-900 scale-[1.03] shadow-md'
                        : 'opacity-90 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: st.color }}
                  >
                    <span>
                      {me.can_manage_all_shifts ? `[${owner?.display_name}] ` : ''}
                      {tr(st.short_code)} ({tr(st.name)})
                    </span>
                    <span className="text-[10px] font-normal opacity-90">
                      {st.start_time
                        ? `${formatTime(st.start_time, t.allDayText)}-${formatTime(st.end_time, t.allDayText)}`
                        : t.allDayText}
                    </span>
                  </button>
                );
              })}

              <input
                placeholder={t.notePlaceholder}
                value={entryNotes}
                onChange={(e) => setEntryNotes(e.target.value)}
                className="border rounded-xl px-3 py-1.5 text-xs flex-1 min-w-[160px]"
              />
            </div>

            <p className={`text-[11px] ${activeShiftType ? 'text-blue-700 font-semibold' : 'text-slate-500'}`}>
              {activeShiftType ? t.paintBrushActiveHint : t.paintBrushOffHint}
            </p>
          </section>
        )}

        {canCreateShiftTypes && assignableShiftTypes.length === 0 && (
          <p className="text-xs text-amber-700 bg-amber-50 p-3 rounded-xl border border-amber-200">
            {t.hintCreateTypes}
          </p>
        )}

        {/* Calendar Toolbar: Date Nav, Show/Hide User Toggles, and View Switcher */}
        <section className="bg-white p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button onClick={() => stepDate(-1)} className="px-2.5 py-1 border rounded-lg text-sm hover:bg-slate-50">
              ←
            </button>
            <button
              onClick={() => {
                const now = new Date();
                setCursorDate(now);
                setSelectedDate(toYMD(now));
              }}
              className="px-2.5 py-1 border rounded-lg text-xs font-medium hover:bg-slate-50"
            >
              {t.todayBtn}
            </button>
            <button onClick={() => stepDate(1)} className="px-2.5 py-1 border rounded-lg text-sm hover:bg-slate-50">
              →
            </button>
            <span className="font-bold text-sm sm:text-base ml-1">
              {viewMode === 'year'
                ? cursorDate.getFullYear()
                : viewMode === 'day'
                ? new Date(selectedDate + 'T00:00:00').toLocaleDateString(t.locale, {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })
                : cursorDate.toLocaleDateString(t.locale, { month: 'long', year: 'numeric' })}
            </span>
          </div>

          {/* Show/Hide Other Users' Shifts Toggles */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-500 mr-1">{t.showPeopleLabel}</span>
            <button
              onClick={() => setVisibleUserIds(profiles.map((p) => p.id))}
              className={`px-2 py-1 rounded-lg text-xs font-medium border ${
                visibleUserIds.length === profiles.length
                  ? 'bg-slate-800 text-white border-slate-800'
                  : 'bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {t.showAllBtn}
            </button>
            {profiles.map((p) => {
              const active = visibleUserIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  onClick={() => toggleUserVisibility(p.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition ${
                    active
                      ? 'bg-blue-50 text-blue-800 border-blue-300'
                      : 'bg-slate-100 text-slate-400 border-slate-200 line-through'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: active ? p.color : '#cbd5e1' }}
                  />
                  {p.display_name}
                </button>
              );
            })}
          </div>

          {/* View Mode Switcher */}
          <div className="flex bg-slate-100 p-0.5 rounded-lg text-xs font-medium">
            {(['month', 'week', 'day', 'year'] as ViewMode[]).map((mode) => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={`px-2.5 py-1 rounded-md ${
                  viewMode === mode ? 'bg-white shadow-sm text-blue-600' : 'text-slate-600'
                }`}
              >
                {t.views[mode]}
              </button>
            ))}
          </div>
        </section>

        {/* Large Calendar Grid + Selected Day Details */}
        <div className="grid grid-cols-1 xl:grid-cols-4 gap-4">
          <div className="xl:col-span-3 bg-white p-1.5 sm:p-4 rounded-2xl border">
            {viewMode === 'month' && (
              <MonthGrid
                cursorDate={cursorDate}
                selectedDate={selectedDate}
                entriesByDate={entriesByDate}
                weekdaysShort={t.weekdaysShort}
                allDayText={t.allDayText}
                isPaintMode={!!activeShiftType}
                tr={tr}
                onSelectDate={(ymd) => handleDayBlockClick(ymd, true)}
              />
            )}

            {viewMode === 'week' && (
              <WeekGrid
                cursorDate={cursorDate}
                selectedDate={selectedDate}
                entriesByDate={entriesByDate}
                locale={t.locale}
                allDayText={t.allDayText}
                isPaintMode={!!activeShiftType}
                tr={tr}
                onSelectDate={(ymd) => handleDayBlockClick(ymd, false)}
              />
            )}

            {viewMode === 'day' && (
              <div className="space-y-3 p-2">
                <h3 className="font-semibold text-sm text-slate-600">
                  {t.scheduleFor}{' '}
                  {new Date(selectedDate + 'T00:00:00').toLocaleDateString(t.locale, {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                  })}
                </h3>
                {selectedDayEntries.length === 0 ? (
                  <p className="text-sm text-slate-400 py-8 text-center">{t.noShiftsDay}</p>
                ) : (
                  selectedDayEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="p-3.5 rounded-xl text-white flex justify-between items-center shadow-sm"
                      style={{ backgroundColor: entry.shift_types?.color || '#3b82f6' }}
                    >
                      <div>
                        <p className="text-xs uppercase font-bold opacity-90">{entry.profiles?.display_name}</p>
                        <p className="font-bold text-base">
                          {tr(entry.shift_types?.name)} ({tr(entry.shift_types?.short_code)})
                        </p>
                        <p className="text-xs opacity-95">
                          {entry.shift_types?.start_time
                            ? `${formatTime(entry.shift_types.start_time, t.allDayText)} – ${formatTime(entry.shift_types.end_time, t.allDayText)}`
                            : t.allDayText}
                        </p>
                        {entry.notes && (
                          <p className="text-xs mt-1 bg-black/20 px-2 py-0.5 rounded">{tr(entry.notes)}</p>
                        )}
                      </div>
                      {canEditUserRoster(entry.user_id) && (
                        <button
                          onClick={() => handleRemoveEntry(entry.id)}
                          className="text-xs bg-black/25 hover:bg-black/40 px-3 py-1.5 rounded-lg font-medium"
                        >
                          {t.removeBtn}
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {viewMode === 'year' && (
              <YearGrid
                year={cursorDate.getFullYear()}
                entriesByDate={entriesByDate}
                locale={t.locale}
                onPickDay={(ymd) => {
                  setSelectedDate(ymd);
                  setCursorDate(new Date(ymd + 'T00:00:00'));
                  setViewMode('day');
                }}
              />
            )}
          </div>

          {/* Selected Day Inspector (Manage / Remove Multiple Shifts on that Day) */}
          <aside className="bg-white p-4 rounded-2xl border space-y-3 h-fit">
            <div>
              <p className="text-xs text-slate-500 uppercase font-semibold">{t.selectedDateLabel}</p>
              <h2 className="font-bold text-base">
                {new Date(selectedDate + 'T00:00:00').toLocaleDateString(t.locale, {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </h2>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-600">{t.rosteredShiftsLabel}</p>
              {selectedDayEntries.length === 0 && (
                <p className="text-xs text-slate-400">{t.noShiftsDate}</p>
              )}
              {selectedDayEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="p-3 rounded-xl text-white flex justify-between items-center text-xs shadow-sm"
                  style={{ backgroundColor: entry.shift_types?.color || '#3b82f6' }}
                >
                  <div>
                    <div className="font-bold text-sm">
                      {entry.profiles?.display_name}: {tr(entry.shift_types?.short_code)}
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
                      onClick={() => handleRemoveEntry(entry.id)}
                      className="bg-black/25 hover:bg-black/40 px-2.5 py-1.5 rounded-lg text-xs font-medium"
                    >
                      {t.removeBtn}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}

/* ---------------- FULL-BLEED COLORED DAY BLOCKS FOR MONTH, WEEK, AND YEAR ---------------- */

function MonthGrid({
  cursorDate,
  selectedDate,
  entriesByDate,
  weekdaysShort,
  allDayText,
  isPaintMode,
  tr,
  onSelectDate,
}: {
  cursorDate: Date;
  selectedDate: string;
  entriesByDate: Record<string, RosterEntry[]>;
  weekdaysShort: string[];
  allDayText: string;
  isPaintMode: boolean;
  tr: (text: string | null | undefined) => string;
  onSelectDate: (ymd: string) => void;
}) {
  const year = cursorDate.getFullYear();
  const month = cursorDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayYMD = toYMD(new Date());

  const totalCells = Math.ceil((firstDay + daysInMonth) / 7) * 7;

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
    <div>
      <div className="grid grid-cols-7 text-center text-xs sm:text-sm font-bold text-slate-600 pb-2">
        {weekdaysShort.map((d) => (
          <div key={d}>{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-0.5 sm:gap-1.5">
        {calendarDays.map((cell) => {
          const dayEntries = entriesByDate[cell.ymd] || [];
          const hasShifts = dayEntries.length > 0;
          const isSelected = cell.ymd === selectedDate;
          const isToday = cell.ymd === todayYMD;
          const bgStyle = getFullCellBackground(dayEntries);

          return (
            <button
              key={cell.ymd}
              onClick={() => onSelectDate(cell.ymd)}
              style={bgStyle}
              className={`min-h-[112px] sm:min-h-[132px] p-1 sm:p-2 rounded-lg sm:rounded-xl border text-left flex flex-col justify-between overflow-hidden transition ${
                isPaintMode ? 'cursor-pointer active:scale-[0.98]' : ''
              } ${
                isSelected
                  ? 'border-slate-900 ring-2 ring-slate-900/40'
                  : hasShifts
                  ? 'border-black/10'
                  : cell.isCurrentMonth
                  ? 'border-slate-200 bg-white hover:bg-slate-50'
                  : 'border-slate-100 bg-slate-100/85 hover:bg-slate-200/70'
              } ${hasShifts && !cell.isCurrentMonth ? 'opacity-75' : ''}`}
            >
              {/* Date Number Header */}
              <div className="flex items-center justify-between w-full">
                <span
                  className={`text-xs sm:text-sm font-bold w-6 h-6 flex items-center justify-center rounded-full ${
                    isToday
                      ? hasShifts
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'bg-blue-600 text-white'
                      : hasShifts
                      ? 'text-white drop-shadow-sm'
                      : cell.isCurrentMonth
                      ? 'text-slate-800'
                      : 'text-slate-400'
                  }`}
                >
                  {cell.dayNumber}
                </span>
              </div>

              {/* Expanded Shift Details Inside the Colored Day Block */}
              <div className="mt-1 space-y-1 w-full flex-1 flex flex-col justify-end">
                {dayEntries.map((e) => (
                  <div
                    key={e.id}
                    className={`rounded px-1 py-0.5 text-white leading-tight break-words ${
                      dayEntries.length > 1 ? 'bg-black/25 backdrop-blur-[1px]' : ''
                    }`}
                  >
                    <div className="text-[11px] sm:text-xs font-extrabold drop-shadow-sm">
                      {e.profiles?.display_name}: {tr(e.shift_types?.short_code)}
                    </div>
                    <div className="text-[10px] sm:text-[11px] font-medium opacity-95">
                      {tr(e.shift_types?.name)}
                    </div>
                    <div className="text-[9px] sm:text-[10px] opacity-90">
                      {e.shift_types?.start_time
                        ? `${formatTime(e.shift_types.start_time, allDayText)}-${formatTime(e.shift_types.end_time, allDayText)}`
                        : allDayText}
                    </div>
                  </div>
                ))}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function WeekGrid({
  cursorDate,
  selectedDate,
  entriesByDate,
  locale,
  allDayText,
  isPaintMode,
  tr,
  onSelectDate,
}: {
  cursorDate: Date;
  selectedDate: string;
  entriesByDate: Record<string, RosterEntry[]>;
  locale: string;
  allDayText: string;
  isPaintMode: boolean;
  tr: (text: string | null | undefined) => string;
  onSelectDate: (ymd: string) => void;
}) {
  const startOfWeek = new Date(cursorDate);
  startOfWeek.setDate(cursorDate.getDate() - cursorDate.getDay());

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(startOfWeek);
    d.setDate(startOfWeek.getDate() + i);
    return d;
  });

  return (
    <div className="grid grid-cols-1 sm:grid-cols-7 gap-2">
      {days.map((d) => {
        const ymd = toYMD(d);
        const dayEntries = entriesByDate[ymd] || [];
        const hasShifts = dayEntries.length > 0;
        const isSelected = ymd === selectedDate;
        const bgStyle = getFullCellBackground(dayEntries);

        return (
          <button
            key={ymd}
            onClick={() => onSelectDate(ymd)}
            style={bgStyle}
            className={`p-2.5 rounded-xl border text-left min-h-[140px] flex flex-col justify-between transition ${
              isPaintMode ? 'cursor-pointer active:scale-[0.98]' : ''
            } ${
              isSelected
                ? 'border-slate-900 ring-2 ring-slate-900/40'
                : hasShifts
                ? 'border-black/10 text-white'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <div
              className={`text-xs sm:text-sm font-bold pb-1 border-b w-full mb-1.5 ${
                hasShifts ? 'border-white/30 text-white' : 'border-slate-200 text-slate-700'
              }`}
            >
              {d.toLocaleDateString(locale, { weekday: 'short', day: 'numeric' })}
            </div>
            <div className="space-y-1.5 w-full">
              {dayEntries.map((e) => (
                <div
                  key={e.id}
                  className={`p-1.5 rounded text-white text-xs leading-snug ${
                    dayEntries.length > 1 ? 'bg-black/25' : ''
                  }`}
                >
                  <div className="font-extrabold">
                    {e.profiles?.display_name}: {tr(e.shift_types?.short_code)}
                  </div>
                  <div className="text-[11px] opacity-95">{tr(e.shift_types?.name)}</div>
                  <div className="opacity-90 text-[10px]">
                    {e.shift_types?.start_time
                      ? `${formatTime(e.shift_types.start_time, allDayText)}-${formatTime(e.shift_types.end_time, allDayText)}`
                      : allDayText}
                  </div>
                </div>
              ))}
            </div>
          </button>
        );
      })}
    </div>
  );
}

function YearGrid({
  year,
  entriesByDate,
  locale,
  onPickDay,
}: {
  year: number;
  entriesByDate: Record<string, RosterEntry[]>;
  locale: string;
  onPickDay: (ymd: string) => void;
}) {
  const months = Array.from({ length: 12 }, (_, m) => m);

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
      {months.map((month) => {
        const firstDay = new Date(year, month, 1).getDay();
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
          <div key={month} className="border rounded-xl p-2">
            <p className="text-xs font-bold text-center mb-1">
              {new Date(year, month, 1).toLocaleDateString(locale, { month: 'short' })}
            </p>
            <div className="grid grid-cols-7 gap-0.5 text-[9px] text-center">
              {cells.map((cell) => {
                const dayEntries = entriesByDate[cell.ymd] || [];
                const hasShifts = dayEntries.length > 0;
                const bgStyle = getFullCellBackground(dayEntries);

                return (
                  <button
                    key={cell.ymd}
                    onClick={() => onPickDay(cell.ymd)}
                    className={`aspect-square rounded flex items-center justify-center font-medium ${
                      !hasShifts && !cell.isCurrentMonth ? 'bg-slate-100 text-slate-400' : ''
                    } ${hasShifts && !cell.isCurrentMonth ? 'opacity-65' : ''}`}
                    style={{
                      ...bgStyle,
                      color: hasShifts ? '#ffffff' : cell.isCurrentMonth ? '#334155' : undefined,
                    }}
                  >
                    {cell.day}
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
