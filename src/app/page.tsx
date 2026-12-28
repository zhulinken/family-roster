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
  shift_types?: ShiftType;
  profiles?: Profile;
};

type ViewMode = 'month' | 'week' | 'day' | 'year';
type Lang = 'en' | 'zh' | 'ja';

const TRANSLATIONS: Record<
  Lang,
  {
    appTitle: string;
    shiftTypesBtn: string;
    closeBtn: string;
    usersBtn: string;
    logoutBtn: string;
    privacyVisibleShort: string;
    privacyHiddenShort: string;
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
    detailsBtn: string;
    selectedDateLabel: string;
    noShiftsDate: string;
    notePlaceholder: string;
    hintCreateTypes: string;
    confirmDeleteType: string;
    loading: string;
    locale: string;
  }
> = {
  en: {
    appTitle: 'Roster',
    shiftTypesBtn: '+ Shifts',
    closeBtn: 'Close',
    usersBtn: 'Users',
    logoutBtn: 'Exit',
    privacyVisibleShort: 'Visible',
    privacyHiddenShort: 'Hidden',
    createShiftTypeTitle: 'Create Shift Type',
    editShiftTypeTitle: 'Edit Shift Type',
    cancelEditBtn: 'Cancel',
    personLabel: 'Person',
    shiftNameLabel: 'Shift Name',
    shiftNamePlaceholder: 'e.g. Morning, Night',
    shortCodeLabel: 'Shift Code',
    shortCodePlaceholder: 'e.g. MORN-12, N12',
    colorLabel: 'Color',
    saveTypeBtn: 'Save',
    updateTypeBtn: 'Update',
    editBtn: 'Edit',
    deleteBtn: 'Delete',
    deleteModeBtn: 'Delete',
    deleteModeActiveBtn: 'Done',
    allDayLabel: 'All-Day / No Fixed Hours',
    startLabel: 'Start:',
    endLabel: 'End:',
    allDayText: 'All Day',
    todayBtn: 'Today',
    showAllBtn: 'All',
    views: { month: 'M', week: 'W', day: 'D', year: 'Y' },
    weekdaysShort: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
    scheduleFor: 'Schedule for',
    noShiftsDay: 'No shifts on this day.',
    removeBtn: 'Remove',
    detailsBtn: 'Details',
    selectedDateLabel: 'Selected Date',
    noShiftsDate: 'No shifts on this date.',
    notePlaceholder: 'Optional note...',
    hintCreateTypes: 'Tap "+ Shifts" to create shift types.',
    confirmDeleteType: 'Delete this shift type? Calendar shifts using it will also be removed.',
    loading: 'Loading...',
    locale: 'en-AU',
  },
  zh: {
    appTitle: '排班表',
    shiftTypesBtn: '+ 班次',
    closeBtn: '关闭',
    usersBtn: '用户',
    logoutBtn: '退出',
    privacyVisibleShort: '已公开',
    privacyHiddenShort: '已隐藏',
    createShiftTypeTitle: '创建班次类型',
    editShiftTypeTitle: '编辑班次类型',
    cancelEditBtn: '取消',
    personLabel: '人员',
    shiftNameLabel: '班次名称',
    shiftNamePlaceholder: '例如：早班、夜班',
    shortCodeLabel: '班次代码',
    shortCodePlaceholder: '例如：早班12H、N12',
    colorLabel: '颜色',
    saveTypeBtn: '保存',
    updateTypeBtn: '更新',
    editBtn: '编辑',
    deleteBtn: '删除',
    deleteModeBtn: '删除排班',
    deleteModeActiveBtn: '完成',
    allDayLabel: '全天 / 无固定时间',
    startLabel: '开始：',
    endLabel: '结束：',
    allDayText: '全天',
    todayBtn: '今天',
    showAllBtn: '全部',
    views: { month: '月', week: '周', day: '日', year: '年' },
    weekdaysShort: ['日', '一', '二', '三', '四', '五', '六'],
    scheduleFor: '排班详情：',
    noShiftsDay: '当天暂无排班。',
    removeBtn: '移除',
    detailsBtn: '详情',
    selectedDateLabel: '已选日期',
    noShiftsDate: '此日期暂无班次。',
    notePlaceholder: '备注（可选）...',
    hintCreateTypes: '请先点击“+ 班次”创建彩色班次类型。',
    confirmDeleteType: '确定删除此班次类型？日历中使用该班次的记录也会删除。',
    loading: '加载中...',
    locale: 'zh-CN',
  },
  ja: {
    appTitle: 'シフト',
    shiftTypesBtn: '+ シフト',
    closeBtn: '閉じる',
    usersBtn: 'ユーザー',
    logoutBtn: '終了',
    privacyVisibleShort: '公開中',
    privacyHiddenShort: '非公開',
    createShiftTypeTitle: 'シフト種別の作成',
    editShiftTypeTitle: 'シフト種別の編集',
    cancelEditBtn: 'キャンセル',
    personLabel: '担当者',
    shiftNameLabel: 'シフト名',
    shiftNamePlaceholder: '例：日勤、夜勤',
    shortCodeLabel: 'シフトコード',
    shortCodePlaceholder: '例：DAY-12、N12',
    colorLabel: 'カラー',
    saveTypeBtn: '保存',
    updateTypeBtn: '更新',
    editBtn: '編集',
    deleteBtn: '削除',
    deleteModeBtn: '削除',
    deleteModeActiveBtn: '完了',
    allDayLabel: '終日 / 時間指定なし',
    startLabel: '開始：',
    endLabel: '終了：',
    allDayText: '終日',
    todayBtn: '今日',
    showAllBtn: '全員',
    views: { month: '月', week: '週', day: '日', year: '年' },
    weekdaysShort: ['日', '月', '火', '水', '木', '金', '土'],
    scheduleFor: 'スケジュール：',
    noShiftsDay: 'この日のシフトはありません。',
    removeBtn: '削除',
    detailsBtn: '詳細',
    selectedDateLabel: '選択中の日付',
    noShiftsDate: 'この日にシフトはありません。',
    notePlaceholder: 'メモ（任意）...',
    hintCreateTypes: '先に「+ シフト」からシフト種別を作成してください。',
    confirmDeleteType: 'このシフト種別を削除しますか？関連する予定も削除されます。',
    loading: '読み込み中...',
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

  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [cursorDate, setCursorDate] = useState<Date>(new Date());
  const [selectedDate, setSelectedDate] = useState<string>(toYMD(new Date()));

  const [visibleUserIds, setVisibleUserIds] = useState<string[]>([]);
  const [activeShiftTypeId, setActiveShiftTypeId] = useState<string | null>(null);
  const [isDeleteMode, setIsDeleteMode] = useState(false);

  // Modal / Drawer toggles so main screen never overflows vertically
  const [showTypeManager, setShowTypeManager] = useState(false);
  const [showDayModal, setShowDayModal] = useState(false);

  // Hover tooltip state for PC mouse hover
  const [hoveredShift, setHoveredShift] = useState<{
    entry: RosterEntry;
    x: number;
    y: number;
  } | null>(null);

  // Shift Type Create/Edit Form State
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
      setMe({
        ...myProfile,
        is_roster_public: myProfile.is_roster_public ?? true,
      });
      setTargetOwnerId(myProfile.id);
      await loadAll(true);
    };

    init();

    const channel = supabase
      .channel('roster-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => loadAll(false))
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

  const handleToggleMyRosterPrivacy = async () => {
    if (!me) return;
    const nextValue = !(me.is_roster_public ?? true);
    setMe({ ...me, is_roster_public: nextValue });
    await supabase
      .from('profiles')
      .update({ is_roster_public: nextValue })
      .eq('id', me.id);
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

  const placeShiftOnDate = async (st: ShiftType, dateYMD: string) => {
    if (!canEditUserRoster(st.user_id)) return;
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
    if (isDeleteMode) return;
    if (activeShiftType) {
      await placeShiftOnDate(activeShiftType, ymd);
    } else {
      // Open compact details popup when tapping a day without an active brush
      setShowDayModal(true);
    }
  };

  const handleShiftBadgeClick = async (e: React.MouseEvent, entry: RosterEntry) => {
    if (!isDeleteMode) return;
    e.stopPropagation();
    if (!canEditUserRoster(entry.user_id)) return;
    setHoveredShift(null);
    await supabase.from('roster_entries').delete().eq('id', entry.id);
    await loadAll(false);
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
    /* Locked strictly to 100dvh on mobile & desktop so zero page scrolling is needed */
    <div className="h-[100dvh] w-full overflow-hidden flex flex-col bg-slate-50">
      {/* Row 1: Single-line Ultra-Compact Header */}
      <header className="bg-white border-b px-1.5 sm:px-4 py-1 shrink-0 flex items-center justify-between gap-1">
        <div className="flex items-center gap-1.5 min-w-0">
          <h1 className="font-bold text-xs sm:text-base text-slate-900 truncate">{t.appTitle}</h1>
          <span className="text-[10px] sm:text-xs bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded font-semibold truncate">
            {me.display_name}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={handleToggleMyRosterPrivacy}
            title="Toggle visibility of your roster to others"
            className={`px-1.5 py-0.5 rounded text-[10px] sm:text-xs font-semibold border ${
              me.is_roster_public
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-amber-50 text-amber-800 border-amber-300'
            }`}
          >
            {me.is_roster_public ? `👁 ${t.privacyVisibleShort}` : `🙈 ${t.privacyHiddenShort}`}
          </button>

          <select
            aria-label="Language"
            value={lang}
            onChange={(e) => handleLanguageChange(e.target.value as Lang)}
            className="border rounded px-1 py-0.5 text-[10px] sm:text-xs font-medium bg-slate-50"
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
              className="text-[10px] sm:text-xs bg-blue-600 text-white px-2 py-0.5 sm:py-1 rounded font-semibold hover:bg-blue-700"
            >
              {t.shiftTypesBtn}
            </button>
          )}

          {me.can_manage_users && (
            <Link href="/admin" className="text-[10px] sm:text-xs bg-slate-100 px-1.5 py-0.5 sm:py-1 rounded font-medium">
              {t.usersBtn}
            </Link>
          )}

          <button onClick={handleLogout} className="text-[10px] sm:text-xs text-slate-500 px-1 py-0.5">
            {t.logoutBtn}
          </button>
        </div>
      </header>

      {/* Row 2: Horizontal Scrollable Shift Brush + Delete Mode Bar */}
      {canCreateShiftTypes && (
        <div className="bg-white border-b px-1.5 sm:px-4 py-1 shrink-0 flex items-center gap-1 overflow-x-auto no-scrollbar">
          {assignableShiftTypes.map((st) => {
            const owner = profiles.find((p) => p.id === st.user_id);
            const isSelectedBrush = !isDeleteMode && activeShiftTypeId === st.id;
            return (
              <button
                key={st.id}
                onClick={() => {
                  setIsDeleteMode(false);
                  setActiveShiftTypeId(isSelectedBrush ? null : st.id);
                }}
                className={`px-2 py-0.5 sm:py-1 rounded text-white text-[11px] sm:text-xs font-bold shrink-0 transition ${
                  isSelectedBrush
                    ? 'ring-2 ring-offset-1 ring-slate-900 scale-[1.03]'
                    : 'opacity-90 hover:opacity-100'
                }`}
                style={{ backgroundColor: st.color }}
              >
                {me.can_manage_all_shifts ? `${owner?.display_name}: ` : ''}
                {tr(st.short_code)}
              </button>
            );
          })}

          <button
            onClick={() => {
              const next = !isDeleteMode;
              setIsDeleteMode(next);
              if (next) setActiveShiftTypeId(null);
            }}
            className={`px-2 py-0.5 sm:py-1 rounded text-[11px] sm:text-xs font-bold shrink-0 border transition ${
              isDeleteMode
                ? 'bg-red-600 text-white border-red-700 ring-2 ring-red-200'
                : 'bg-red-50 text-red-600 border-red-200 hover:bg-red-100'
            }`}
          >
            🗑 {isDeleteMode ? t.deleteModeActiveBtn : t.deleteModeBtn}
          </button>

          {assignableShiftTypes.length === 0 && (
            <span className="text-[11px] text-amber-700 truncate">{t.hintCreateTypes}</span>
          )}
        </div>
      )}

      {/* Row 3: Single-Line Date Nav + User Layer Toggles + View Switcher */}
      <div className="bg-white border-b px-1.5 sm:px-4 py-1 shrink-0 flex items-center justify-between gap-1 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          <button onClick={() => stepDate(-1)} className="px-1.5 py-0.5 border rounded text-[11px] hover:bg-slate-50">
            ←
          </button>
          <button
            onClick={() => {
              const now = new Date();
              setCursorDate(now);
              setSelectedDate(toYMD(now));
            }}
            className="px-1.5 py-0.5 border rounded text-[10px] font-medium hover:bg-slate-50"
          >
            {t.todayBtn}
          </button>
          <button onClick={() => stepDate(1)} className="px-1.5 py-0.5 border rounded text-[11px] hover:bg-slate-50">
            →
          </button>
          <span className="font-bold text-xs sm:text-sm ml-1">
            {viewMode === 'year'
              ? cursorDate.getFullYear()
              : viewMode === 'day'
              ? new Date(selectedDate + 'T00:00:00').toLocaleDateString(t.locale, {
                  day: 'numeric',
                  month: 'short',
                })
              : cursorDate.toLocaleDateString(t.locale, { month: 'short', year: 'numeric' })}
          </span>
        </div>

        {/* User Visibility Chips */}
        <div className="flex items-center gap-1 shrink-0">
          {visibleProfiles.map((p) => {
            const active = visibleUserIds.includes(p.id);
            return (
              <button
                key={p.id}
                onClick={() => toggleUserVisibility(p.id)}
                className={`px-1.5 py-0.5 rounded text-[10px] sm:text-xs font-semibold border flex items-center gap-1 ${
                  active
                    ? 'bg-blue-50 text-blue-800 border-blue-300'
                    : 'bg-slate-100 text-slate-400 border-slate-200 line-through'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: active ? p.color : '#cbd5e1' }}
                />
                {p.display_name}
              </button>
            );
          })}
        </div>

        {/* View Mode Switcher + Selected Day Details Button */}
        <div className="flex items-center gap-1 shrink-0">
          <div className="flex bg-slate-100 p-0.5 rounded text-[10px] sm:text-xs font-bold">
            {(['month', 'week', 'day', 'year'] as ViewMode[]).map((mode) => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={`px-1.5 py-0.5 rounded ${
                  viewMode === mode ? 'bg-white shadow-sm text-blue-600' : 'text-slate-600'
                }`}
              >
                {t.views[mode]}
              </button>
            ))}
          </div>
          <button
            onClick={() => setShowDayModal(true)}
            className="px-1.5 py-0.5 rounded border text-[10px] sm:text-xs font-semibold bg-slate-50 hover:bg-slate-100"
          >
            {t.detailsBtn}
          </button>
        </div>
      </div>

      {/* Main Calendar Container: Fills 100% of remaining viewport height & full width */}
      <main className="flex-1 min-h-0 w-full max-w-7xl mx-auto p-0.5 sm:p-2 flex flex-col">
        <div className="flex-1 min-h-0 w-full bg-white rounded-lg sm:rounded-xl border p-0.5 sm:p-2 flex flex-col">
          {viewMode === 'month' && (
            <MonthGrid
              cursorDate={cursorDate}
              selectedDate={selectedDate}
              entriesByDate={entriesByDate}
              weekdaysShort={t.weekdaysShort}
              isPaintMode={!!activeShiftType}
              isDeleteMode={isDeleteMode}
              canEditUserRoster={canEditUserRoster}
              tr={tr}
              onSelectDate={(ymd) => handleDayBlockClick(ymd, true)}
              onDeleteEntry={handleShiftBadgeClick}
              onHoverShift={setHoveredShift}
            />
          )}

          {viewMode === 'week' && (
            <WeekGrid
              cursorDate={cursorDate}
              selectedDate={selectedDate}
              entriesByDate={entriesByDate}
              locale={t.locale}
              isPaintMode={!!activeShiftType}
              isDeleteMode={isDeleteMode}
              canEditUserRoster={canEditUserRoster}
              tr={tr}
              onSelectDate={(ymd) => handleDayBlockClick(ymd, false)}
              onDeleteEntry={handleShiftBadgeClick}
              onHoverShift={setHoveredShift}
            />
          )}

          {viewMode === 'day' && (
            <div className="flex-1 overflow-y-auto space-y-2 p-2">
              <h3 className="font-semibold text-xs sm:text-sm text-slate-600">
                {t.scheduleFor}{' '}
                {new Date(selectedDate + 'T00:00:00').toLocaleDateString(t.locale, {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                })}
              </h3>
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
                      <p className="text-xs uppercase font-bold opacity-90">{entry.profiles?.display_name}</p>
                      <p className="font-bold text-sm">
                        {tr(entry.shift_types?.short_code)} — {tr(entry.shift_types?.name)}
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
                    {canEditUserRoster(entry.user_id) && (
                      <button
                        onClick={() => handleRemoveEntry(entry.id)}
                        className="text-xs bg-black/25 hover:bg-black/40 px-2.5 py-1 rounded-lg"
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
            <div className="flex-1 overflow-y-auto">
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
            </div>
          )}
        </div>
      </main>

      {/* Mouse Hover Floating Tooltip for Shift Details */}
      {hoveredShift && (
        <div
          className="fixed z-50 pointer-events-none bg-slate-900/95 text-white rounded-xl px-3 py-2 shadow-xl text-xs max-w-[240px] border border-white/15"
          style={{
            left: Math.min(hoveredShift.x + 12, typeof window !== 'undefined' ? window.innerWidth - 250 : hoveredShift.x),
            top: Math.max(hoveredShift.y - 85, 8),
          }}
        >
          <div className="flex items-center gap-1.5 font-bold text-sm">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: hoveredShift.entry.shift_types?.color || '#3b82f6' }}
            />
            <span>{hoveredShift.entry.profiles?.display_name}</span>
          </div>
          <div className="font-semibold mt-0.5">
            {tr(hoveredShift.entry.shift_types?.short_code)} — {tr(hoveredShift.entry.shift_types?.name)}
          </div>
          <div className="text-slate-300 text-[11px] mt-0.5">
            {hoveredShift.entry.shift_types?.start_time
              ? `${formatTime(hoveredShift.entry.shift_types.start_time, t.allDayText)} – ${formatTime(
                  hoveredShift.entry.shift_types.end_time,
                  t.allDayText
                )}`
              : t.allDayText}
          </div>
          {hoveredShift.entry.notes && (
            <div className="text-amber-300 text-[11px] mt-0.5">
              {tr(hoveredShift.entry.notes)}
            </div>
          )}
        </div>
      )}

      {/* Modal Overlay: Shift Type Creator/Editor */}
      {showTypeManager && canCreateShiftTypes && (
        <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-3">
          <div className="bg-white w-full max-w-lg rounded-2xl p-4 shadow-xl max-h-[90dvh] overflow-y-auto space-y-3">
            <div className="flex items-center justify-between border-b pb-2">
              <h2 className="font-bold text-sm">
                {editingTypeId ? t.editShiftTypeTitle : t.createShiftTypeTitle}
              </h2>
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

            {typeError && <p className="text-xs text-red-600 bg-red-50 p-2 rounded">{typeError}</p>}

            <form onSubmit={handleSaveShiftType} className="grid grid-cols-2 gap-2.5 items-end">
              {me.can_manage_all_shifts && (
                <div className="col-span-2">
                  <label className="block text-[11px] text-slate-500 mb-0.5">{t.personLabel}</label>
                  <select
                    value={targetOwnerId}
                    onChange={(e) => setTargetOwnerId(e.target.value)}
                    className="w-full border rounded-lg p-2 text-xs"
                  >
                    {profiles.map((p) => (
                      <option key={p.id} value={p.id}>{p.display_name}</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">{t.shiftNameLabel}</label>
                <input
                  required
                  placeholder={t.shiftNamePlaceholder}
                  value={typeName}
                  onChange={(e) => setTypeName(e.target.value)}
                  className="w-full border rounded-lg p-2 text-xs"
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
                  className="w-full border rounded-lg p-2 text-xs uppercase"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">{t.colorLabel}</label>
                <input
                  type="color"
                  value={typeColor}
                  onChange={(e) => setTypeColor(e.target.value)}
                  className="w-full h-9 border rounded-lg cursor-pointer"
                />
              </div>

              <div className="flex gap-1.5">
                <button type="submit" className="flex-1 bg-blue-600 text-white py-2 px-3 rounded-lg text-xs font-semibold">
                  {editingTypeId ? t.updateTypeBtn : t.saveTypeBtn}
                </button>
                {editingTypeId && (
                  <button
                    type="button"
                    onClick={resetTypeForm}
                    className="border px-2.5 py-2 rounded-lg text-xs"
                  >
                    {t.cancelEditBtn}
                  </button>
                )}
              </div>

              <div className="col-span-2 flex flex-wrap items-center gap-3 pt-1">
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
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] text-white font-medium"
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

      {/* Modal Overlay: Selected Day Shift Details & Notes */}
      {showDayModal && (
        <div
          className="fixed inset-0 z-40 bg-black/50 flex items-end sm:items-center justify-center p-3"
          onClick={() => setShowDayModal(false)}
        >
          <div
            className="bg-white w-full max-w-md rounded-2xl p-4 shadow-xl space-y-3"
            onClick={(e) => e.stopPropagation()}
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
              </div>
              <button
                onClick={() => setShowDayModal(false)}
                className="text-xs bg-slate-100 px-2.5 py-1 rounded-lg font-medium"
              >
                {t.closeBtn}
              </button>
            </div>

            {canCreateShiftTypes && (
              <input
                placeholder={t.notePlaceholder}
                value={entryNotes}
                onChange={(e) => setEntryNotes(e.target.value)}
                className="w-full border rounded-lg px-2.5 py-1.5 text-xs"
              />
            )}

            <div className="space-y-1.5 max-h-[50dvh] overflow-y-auto">
              {selectedDayEntries.length === 0 && (
                <p className="text-xs text-slate-400 py-4 text-center">{t.noShiftsDate}</p>
              )}
              {selectedDayEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="p-2.5 rounded-xl text-white flex justify-between items-center text-xs"
                  style={{ backgroundColor: entry.shift_types?.color || '#3b82f6' }}
                >
                  <div>
                    <span className="font-bold">
                      {entry.profiles?.display_name}: {tr(entry.shift_types?.short_code)}
                    </span>{' '}
                    <span className="opacity-90">({tr(entry.shift_types?.name)})</span>
                    <div className="opacity-90 text-[11px]">
                      {entry.shift_types?.start_time
                        ? `${formatTime(entry.shift_types.start_time, t.allDayText)} – ${formatTime(
                            entry.shift_types.end_time,
                            t.allDayText
                          )}`
                        : t.allDayText}
                      {entry.notes ? ` • ${tr(entry.notes)}` : ''}
                    </div>
                  </div>
                  {canEditUserRoster(entry.user_id) && (
                    <button
                      onClick={() => handleRemoveEntry(entry.id)}
                      className="bg-black/25 hover:bg-black/40 px-2 py-1 rounded text-[11px]"
                    >
                      {t.removeBtn}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- FULL-VIEWPORT MONTH GRID WITH WIDER DAY BLOCKS & HOVER TOOLTIP ---------------- */

function MonthGrid({
  cursorDate,
  selectedDate,
  entriesByDate,
  weekdaysShort,
  isPaintMode,
  isDeleteMode,
  canEditUserRoster,
  tr,
  onSelectDate,
  onDeleteEntry,
  onHoverShift,
}: {
  cursorDate: Date;
  selectedDate: string;
  entriesByDate: Record<string, RosterEntry[]>;
  weekdaysShort: string[];
  isPaintMode: boolean;
  isDeleteMode: boolean;
  canEditUserRoster: (ownerId: string) => boolean;
  tr: (text: string | null | undefined) => string;
  onSelectDate: (ymd: string) => void;
  onDeleteEntry: (e: React.MouseEvent, entry: RosterEntry) => void;
  onHoverShift: (info: { entry: RosterEntry; x: number; y: number } | null) => void;
}) {
  const year = cursorDate.getFullYear();
  const month = cursorDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayYMD = toYMD(new Date());

  const totalCells = Math.ceil((firstDay + daysInMonth) / 7) * 7;
  const numRows = totalCells / 7;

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
    <div className="flex-1 min-h-0 flex flex-col w-full">
      <div className="grid grid-cols-7 text-center text-[11px] sm:text-xs font-bold text-slate-600 pb-0.5 shrink-0">
        {weekdaysShort.map((d, idx) => (
          <div key={idx}>{d}</div>
        ))}
      </div>

      {/* Zero horizontal gap on mobile so each day block gets maximum width */}
      <div
        className="flex-1 min-h-0 grid grid-cols-7 gap-px sm:gap-1 bg-slate-200 border border-slate-200 rounded overflow-hidden"
        style={{
          gridTemplateRows: `repeat(${numRows}, minmax(0, 1fr))`,
        }}
      >
        {calendarDays.map((cell) => {
          const dayEntries = entriesByDate[cell.ymd] || [];
          const hasShifts = dayEntries.length > 0;
          const isSelected = cell.ymd === selectedDate;
          const isToday = cell.ymd === todayYMD;
          const bgStyle = getFullCellBackground(dayEntries);

          return (
            <div
              key={cell.ymd}
              role="button"
              tabIndex={0}
              onClick={() => onSelectDate(cell.ymd)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') onSelectDate(cell.ymd);
              }}
              style={bgStyle}
              className={`p-0.5 sm:p-1 text-left flex flex-col justify-between overflow-hidden select-none transition ${
                isPaintMode ? 'cursor-pointer active:opacity-80' : 'cursor-pointer'
              } ${
                isSelected
                  ? 'ring-2 ring-inset ring-slate-900'
                  : ''
              } ${
                !hasShifts
                  ? cell.isCurrentMonth
                    ? 'bg-white hover:bg-slate-50'
                    : 'bg-slate-100 hover:bg-slate-200/70'
                  : ''
              } ${hasShifts && !cell.isCurrentMonth ? 'opacity-75' : ''}`}
            >
              {/* Compact Date Number */}
              <span
                className={`text-[10px] sm:text-xs font-bold w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center rounded-full shrink-0 ${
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

              {/* Full-Width Shift Code Badges with Mouse Hover Details */}
              <div className="mt-0.5 space-y-0.5 w-full overflow-y-auto no-scrollbar">
                {dayEntries.map((e) => {
                  const deletable = isDeleteMode && canEditUserRoster(e.user_id);
                  return (
                    <div
                      key={e.id}
                      onClick={(ev) => onDeleteEntry(ev, e)}
                      onMouseEnter={(ev) =>
                        onHoverShift({ entry: e, x: ev.clientX, y: ev.clientY })
                      }
                      onMouseMove={(ev) =>
                        onHoverShift({ entry: e, x: ev.clientX, y: ev.clientY })
                      }
                      onMouseLeave={() => onHoverShift(null)}
                      className={`w-full rounded-sm px-0.5 py-0.5 text-white font-extrabold text-[10px] sm:text-xs leading-none text-center truncate ${
                        dayEntries.length > 1 ? 'bg-black/25' : ''
                      } ${
                        deletable
                          ? 'ring-1 ring-white bg-red-600 hover:bg-red-700 cursor-pointer animate-pulse'
                          : ''
                      }`}
                    >
                      {deletable ? `×${tr(e.shift_types?.short_code)}` : tr(e.shift_types?.short_code)}
                    </div>
                  );
                })}
              </div>
            </div>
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
  isPaintMode,
  isDeleteMode,
  canEditUserRoster,
  tr,
  onSelectDate,
  onDeleteEntry,
  onHoverShift,
}: {
  cursorDate: Date;
  selectedDate: string;
  entriesByDate: Record<string, RosterEntry[]>;
  locale: string;
  isPaintMode: boolean;
  isDeleteMode: boolean;
  canEditUserRoster: (ownerId: string) => boolean;
  tr: (text: string | null | undefined) => string;
  onSelectDate: (ymd: string) => void;
  onDeleteEntry: (e: React.MouseEvent, entry: RosterEntry) => void;
  onHoverShift: (info: { entry: RosterEntry; x: number; y: number } | null) => void;
}) {
  const startOfWeek = new Date(cursorDate);
  startOfWeek.setDate(cursorDate.getDate() - cursorDate.getDay());

  const days = Array.from({ length: 7 }, (_, i) => {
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
        const bgStyle = getFullCellBackground(dayEntries);

        return (
          <div
            key={ymd}
            role="button"
            tabIndex={0}
            onClick={() => onSelectDate(ymd)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') onSelectDate(ymd);
            }}
            style={bgStyle}
            className={`p-2 rounded-lg border text-left flex flex-col justify-between cursor-pointer transition ${
              isPaintMode ? 'active:opacity-80' : ''
            } ${
              isSelected
                ? 'border-slate-900 ring-2 ring-slate-900/40'
                : hasShifts
                ? 'border-black/10 text-white'
                : 'border-slate-200 bg-white hover:bg-slate-50'
            }`}
          >
            <div
              className={`text-xs font-bold pb-1 border-b w-full mb-1 ${
                hasShifts ? 'border-white/30 text-white' : 'border-slate-200 text-slate-700'
              }`}
            >
              {d.toLocaleDateString(locale, { weekday: 'short', day: 'numeric' })}
            </div>
            <div className="space-y-1 w-full">
              {dayEntries.map((e) => {
                const deletable = isDeleteMode && canEditUserRoster(e.user_id);
                return (
                  <div
                    key={e.id}
                    onClick={(ev) => onDeleteEntry(ev, e)}
                    onMouseEnter={(ev) =>
                      onHoverShift({ entry: e, x: ev.clientX, y: ev.clientY })
                    }
                    onMouseMove={(ev) =>
                      onHoverShift({ entry: e, x: ev.clientX, y: ev.clientY })
                    }
                    onMouseLeave={() => onHoverShift(null)}
                    className={`p-1 rounded text-white text-xs font-bold leading-tight ${
                      dayEntries.length > 1 ? 'bg-black/25' : ''
                    } ${deletable ? 'ring-2 ring-white bg-red-600 cursor-pointer' : ''}`}
                  >
                    {deletable ? `× ${tr(e.shift_types?.short_code)}` : tr(e.shift_types?.short_code)}
                  </div>
                );
              })}
            </div>
          </div>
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
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 p-1">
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
          <div key={month} className="border rounded-lg p-1.5">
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
