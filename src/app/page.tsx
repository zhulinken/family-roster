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
    everyoneRoster: string;
    userRosterSuffix: string;
    views: Record<ViewMode, string>;
    weekdaysShort: string[];
    scheduleFor: string;
    noShiftsDay: string;
    removeBtn: string;
    selectedDateLabel: string;
    rosteredShiftsLabel: string;
    noShiftsDate: string;
    tapToAddLabel: string;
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
    everyoneRoster: "Everyone's Roster",
    userRosterSuffix: "'s Roster",
    views: { month: 'Month', week: 'Week', day: 'Day', year: 'Year' },
    weekdaysShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    scheduleFor: 'Schedule for',
    noShiftsDay: 'No shifts rostered on this day.',
    removeBtn: 'Remove',
    selectedDateLabel: 'Selected Date',
    rosteredShiftsLabel: 'Rostered Shifts',
    noShiftsDate: 'No shifts on this date.',
    tapToAddLabel: 'Tap to Add Shift to This Day',
    notePlaceholder: 'Optional note (e.g. Swap, Overtime)...',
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
    everyoneRoster: '所有人的排班',
    userRosterSuffix: ' 的排班',
    views: { month: '月', week: '周', day: '日', year: '年' },
    weekdaysShort: ['日', '一', '二', '三', '四', '五', '六'],
    scheduleFor: '排班详情：',
    noShiftsDay: '当天暂无排班。',
    removeBtn: '移除',
    selectedDateLabel: '已选日期',
    rosteredShiftsLabel: '当天已排班次',
    noShiftsDate: '此日期暂无班次。',
    tapToAddLabel: '点击下方班次添加到当天',
    notePlaceholder: '可选备注（例如：换班、加班）...',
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
    everyoneRoster: '全員のシフト',
    userRosterSuffix: ' のシフト',
    views: { month: '月', week: '週', day: '日', year: '年' },
    weekdaysShort: ['日', '月', '火', '水', '木', '金', '土'],
    scheduleFor: 'スケジュール：',
    noShiftsDay: 'この日のシフトはありません。',
    removeBtn: '削除',
    selectedDateLabel: '選択中の日付',
    rosteredShiftsLabel: '登録済みシフト',
    noShiftsDate: 'この日にシフトはありません。',
    tapToAddLabel: 'タップしてこの日にシフトを追加',
    notePlaceholder: 'メモ（任意：交代、残業など）...',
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
  const [filterUserId, setFilterUserId] = useState<string>('ALL');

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

  const loadAll = async () => {
    const [{ data: pData }, { data: stData }, { data: reData }] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at'),
      supabase.from('shift_types').select('*').order('created_at'),
      supabase.from('roster_entries').select('*, shift_types(*), profiles(*)'),
    ]);
    if (pData) setProfiles(pData);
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
      await loadAll();
    };

    init();

    const channel = supabase
      .channel('roster-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shift_types' }, loadAll)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'roster_entries' }, loadAll)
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

  const visibleEntries = useMemo(() => {
    if (filterUserId === 'ALL') return entries;
    return entries.filter((e) => e.user_id === filterUserId);
  }, [entries, filterUserId]);

  const entriesByDate = useMemo(() => {
    const map: Record<string, RosterEntry[]> = {};
    for (const entry of visibleEntries) {
      if (!map[entry.shift_date]) map[entry.shift_date] = [];
      map[entry.shift_date].push(entry);
    }
    return map;
  }, [visibleEntries]);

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
    await loadAll();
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
    await loadAll();
  };

  const handleAttachShift = async (st: ShiftType) => {
    if (!canEditUserRoster(st.user_id)) return;
    await supabase.from('roster_entries').insert({
      user_id: st.user_id,
      shift_type_id: st.id,
      shift_date: selectedDate,
      notes: entryNotes.trim() || null,
    });
    setEntryNotes('');
    await loadAll();
  };

  const handleRemoveEntry = async (entryId: string) => {
    await supabase.from('roster_entries').delete().eq('id', entryId);
    await loadAll();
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

  const handleSelectMonthDate = (ymd: string) => {
    setSelectedDate(ymd);
    const picked = new Date(ymd + 'T00:00:00');
    if (
      picked.getMonth() !== cursorDate.getMonth() ||
      picked.getFullYear() !== cursorDate.getFullYear()
    ) {
      setCursorDate(new Date(picked.getFullYear(), picked.getMonth(), 1));
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/login');
  };

  if (!me) return <div className="p-8 text-center text-slate-500">{t.loading}</div>;

  const selectedDayEntries = entriesByDate[selectedDate] || [];

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      <header className="bg-white border-b sticky top-0 z-20 px-4 py-3">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2">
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

      <main className="max-w-5xl mx-auto p-4 space-y-4">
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

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterUserId}
              onChange={(e) => setFilterUserId(e.target.value)}
              className="border rounded-lg px-2.5 py-1 text-xs font-medium bg-slate-50"
            >
              <option value="ALL">{t.everyoneRoster}</option>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.display_name}
                  {t.userRosterSuffix}
                </option>
              ))}
            </select>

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
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-white p-3 sm:p-4 rounded-2xl border">
            {viewMode === 'month' && (
              <MonthGrid
                cursorDate={cursorDate}
                selectedDate={selectedDate}
                entriesByDate={entriesByDate}
                weekdaysShort={t.weekdaysShort}
                tr={tr}
                onSelectDate={handleSelectMonthDate}
              />
            )}

            {viewMode === 'week' && (
              <WeekGrid
                cursorDate={cursorDate}
                selectedDate={selectedDate}
                entriesByDate={entriesByDate}
                locale={t.locale}
                allDayText={t.allDayText}
                tr={tr}
                onSelectDate={(ymd) => setSelectedDate(ymd)}
              />
            )}

            {viewMode === 'day' && (
              <div className="space-y-3">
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
                      className="p-3 rounded-xl text-white flex justify-between items-center"
                      style={{ backgroundColor: entry.shift_types?.color || '#3b82f6' }}
                    >
                      <div>
                        <p className="text-xs uppercase font-bold opacity-90">{entry.profiles?.display_name}</p>
                        <p className="font-bold">
                          {tr(entry.shift_types?.name)} ({tr(entry.shift_types?.short_code)})
                        </p>
                        <p className="text-xs opacity-90">
                          {entry.shift_types?.start_time
                            ? `${formatTime(entry.shift_types.start_time, t.allDayText)} – ${formatTime(entry.shift_types.end_time, t.allDayText)}`
                            : t.allDayText}
                        </p>
                        {entry.notes && (
                          <p className="text-xs mt-1 bg-black/15 px-2 py-0.5 rounded">{tr(entry.notes)}</p>
                        )}
                      </div>
                      {canEditUserRoster(entry.user_id) && (
                        <button
                          onClick={() => handleRemoveEntry(entry.id)}
                          className="text-xs bg-white/20 hover:bg-white/30 px-2.5 py-1 rounded"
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

          <aside className="bg-white p-4 rounded-2xl border space-y-4 h-fit">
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
                  className="p-2.5 rounded-xl text-white flex justify-between items-center text-xs"
                  style={{ backgroundColor: entry.shift_types?.color || '#3b82f6' }}
                >
                  <div>
                    <span className="font-bold">{entry.profiles?.display_name}: </span>
                    <span>
                      {tr(entry.shift_types?.name)} ({tr(entry.shift_types?.short_code)})
                    </span>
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
                      className="bg-black/20 hover:bg-black/30 px-2 py-1 rounded text-[11px]"
                    >
                      {t.removeBtn}
                    </button>
                  )}
                </div>
              ))}
            </div>

            {assignableShiftTypes.length > 0 && (
              <div className="pt-3 border-t space-y-2">
                <p className="text-xs font-semibold text-slate-600">{t.tapToAddLabel}</p>
                <input
                  placeholder={t.notePlaceholder}
                  value={entryNotes}
                  onChange={(e) => setEntryNotes(e.target.value)}
                  className="w-full border rounded-lg p-2 text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  {assignableShiftTypes.map((st) => {
                    const owner = profiles.find((p) => p.id === st.user_id);
                    return (
                      <button
                        key={st.id}
                        onClick={() => handleAttachShift(st)}
                        className="p-2 rounded-xl text-white text-left text-xs font-medium shadow-sm hover:opacity-90 transition"
                        style={{ backgroundColor: st.color }}
                      >
                        <div className="font-bold truncate">
                          + {tr(st.short_code)} ({tr(st.name)})
                        </div>
                        <div className="text-[10px] opacity-90">
                          {me.can_manage_all_shifts ? `${owner?.display_name} • ` : ''}
                          {st.start_time
                            ? `${formatTime(st.start_time, t.allDayText)}-${formatTime(st.end_time, t.allDayText)}`
                            : t.allDayText}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {canCreateShiftTypes && assignableShiftTypes.length === 0 && (
              <p className="text-xs text-amber-700 bg-amber-50 p-2.5 rounded-lg">
                {t.hintCreateTypes}
              </p>
            )}
          </aside>
        </div>
      </main>
    </div>
  );
}

function MonthGrid({
  cursorDate,
  selectedDate,
  entriesByDate,
  weekdaysShort,
  tr,
  onSelectDate,
}: {
  cursorDate: Date;
  selectedDate: string;
  entriesByDate: Record<string, RosterEntry[]>;
  weekdaysShort: string[];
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
      <div className="grid grid-cols-7 text-center text-xs font-semibold text-slate-500 pb-2">
        {weekdaysShort.map((d) => (
          <div key={d}>{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {calendarDays.map((cell) => {
          const dayEntries = entriesByDate[cell.ymd] || [];
          const isSelected = cell.ymd === selectedDate;
          const isToday = cell.ymd === todayYMD;

          return (
            <button
              key={cell.ymd}
              onClick={() => onSelectDate(cell.ymd)}
              className={`h-20 sm:h-24 p-1 rounded-lg border text-left flex flex-col overflow-hidden transition ${
                isSelected
                  ? 'border-blue-600 ring-2 ring-blue-100 bg-blue-50/40'
                  : cell.isCurrentMonth
                  ? 'border-slate-200 bg-white hover:bg-slate-50'
                  : 'border-slate-100 bg-slate-100/80 hover:bg-slate-200/60'
              }`}
            >
              <span
                className={`text-xs font-semibold w-5 h-5 flex items-center justify-center rounded-full ${
                  isToday
                    ? 'bg-blue-600 text-white'
                    : cell.isCurrentMonth
                    ? 'text-slate-700'
                    : 'text-slate-400'
                }`}
              >
                {cell.dayNumber}
              </span>
              <div
                className={`mt-1 space-y-0.5 w-full overflow-y-auto ${
                  cell.isCurrentMonth ? '' : 'opacity-65'
                }`}
              >
                {dayEntries.map((e) => (
                  <div
                    key={e.id}
                    className="text-[10px] leading-tight px-1 py-0.5 rounded text-white font-medium truncate"
                    style={{ backgroundColor: e.shift_types?.color || '#3b82f6' }}
                  >
                    {e.profiles?.display_name?.slice(0, 1)}: {tr(e.shift_types?.short_code)}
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
  tr,
  onSelectDate,
}: {
  cursorDate: Date;
  selectedDate: string;
  entriesByDate: Record<string, RosterEntry[]>;
  locale: string;
  allDayText: string;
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
        const isSelected = ymd === selectedDate;
        return (
          <button
            key={ymd}
            onClick={() => onSelectDate(ymd)}
            className={`p-2 rounded-xl border text-left min-h-[110px] flex flex-col ${
              isSelected ? 'border-blue-600 ring-2 ring-blue-100' : 'border-slate-200 hover:bg-slate-50'
            }`}
          >
            <div className="text-xs font-bold text-slate-700 pb-1 border-b mb-1.5">
              {d.toLocaleDateString(locale, { weekday: 'short', day: 'numeric' })}
            </div>
            <div className="space-y-1 w-full">
              {dayEntries.map((e) => (
                <div
                  key={e.id}
                  className="p-1.5 rounded text-white text-[11px] leading-tight"
                  style={{ backgroundColor: e.shift_types?.color || '#3b82f6' }}
                >
                  <div className="font-bold">
                    {e.profiles?.display_name} • {tr(e.shift_types?.short_code)}
                  </div>
                  <div className="opacity-90 text-[10px]">
                    {e.shift_types?.start_time ? formatTime(e.shift_types.start_time, allDayText) : allDayText}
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
                const bg = dayEntries[0]?.shift_types?.color;

                return (
                  <button
                    key={cell.ymd}
                    onClick={() => onPickDay(cell.ymd)}
                    className={`aspect-square rounded flex items-center justify-center font-medium ${
                      !bg && !cell.isCurrentMonth ? 'bg-slate-100 text-slate-400' : ''
                    } ${bg && !cell.isCurrentMonth ? 'opacity-65' : ''}`}
                    style={{
                      backgroundColor: bg || undefined,
                      color: bg ? '#ffffff' : cell.isCurrentMonth ? '#334155' : undefined,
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
