import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CalendarRange,
  BookOpenCheck,
  BarChart3,
  FileText,
  Printer,
  Download,
  Monitor,
  Layers,
  Users,
  GraduationCap,
  BookOpen,
  Tag,
} from 'lucide-react';
import {
  getActiveComputerRooms,
  getRoomManager,
  getRoomManagersLabel,
  THAI_MONTHS,
  type AppSettings,
  type UsageLog,
} from '../types';
import {
  exportLogsToCSV,
  filterLogsForReport,
  formatBuddhistISO,
  formatThaiFullDate,
  getTodayISO,
} from '../utils/thaiDate';

interface ReportsViewProps {
  logs: UsageLog[];
  settings: AppSettings;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

type ReportType = 'daily' | 'monthly' | 'semester' | 'yearly';

interface ReportCriteria {
  type: ReportType;
  date: string;
  month: number;
  beYear: number;
  semester: '1' | '2';
  academicYear: number;
  yearlyMode: 'academic' | 'calendar';
  roomFilter: 'all' | string;
}

interface BarDatum {
  label: string;
  value: number;
  pct: number;
  color: string;
}

interface GenderSlice {
  key: 'male' | 'female' | 'unknown';
  label: string;
  usages: number;
  uniqueUsers: number;
  pct: number;
  color: string;
}

const CLASS_COLORS = [
  '#2563eb',
  '#0891b2',
  '#0d9488',
  '#10b981',
  '#84cc16',
  '#f59e0b',
  '#f97316',
  '#ec4899',
  '#8b5cf6',
  '#6366f1',
  '#0284c7',
  '#e11d48',
];

const SUBJECT_COLORS = [
  '#7c3aed',
  '#6366f1',
  '#2563eb',
  '#0891b2',
  '#059669',
  '#d97706',
  '#ea580c',
  '#db2777',
  '#0d9488',
  '#4f46e5',
];

const USAGE_COLORS = [
  '#059669',
  '#10b981',
  '#0891b2',
  '#2563eb',
  '#7c3aed',
  '#d97706',
  '#ea580c',
  '#e11d48',
  '#db2777',
  '#4f46e5',
];

function detectGender(name: string): 'male' | 'female' | 'unknown' {
  const n = (name || '').trim();
  if (!n) return 'unknown';
  const lower = n.toLowerCase();
  if (
    n.startsWith('เด็กหญิง') ||
    n.startsWith('ด.ญ.') ||
    n.startsWith('ด.ญ ') ||
    n.startsWith('นางสาว') ||
    n.startsWith('น.ส.') ||
    n.startsWith('น.ส ') ||
    n.startsWith('นาง') ||
    n.startsWith('คุณหญิง') ||
    n.startsWith('ท่านผู้หญิง') ||
    n.startsWith('ว่าที่ ร.ต.หญิง') ||
    lower.startsWith('mrs.') ||
    lower.startsWith('mrs ') ||
    lower.startsWith('miss ') ||
    lower.startsWith('ms.') ||
    lower.startsWith('ms ')
  ) {
    return 'female';
  }
  if (
    n.startsWith('เด็กชาย') ||
    n.startsWith('ด.ช.') ||
    n.startsWith('ด.ช ') ||
    n.startsWith('นาย') ||
    n.startsWith('พระ') ||
    n.startsWith('สามเณร') ||
    n.startsWith('ว่าที่ ร.ต.') ||
    lower.startsWith('mr.') ||
    lower.startsWith('mr ')
  ) {
    return 'male';
  }
  return 'unknown';
}

function polarToCartesian(cx: number, cy: number, radius: number, angleInDegrees: number) {
  const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
  return {
    x: cx + radius * Math.cos(angleInRadians),
    y: cy + radius * Math.sin(angleInRadians),
  };
}

function describeDonutArc(
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number
) {
  const start = polarToCartesian(cx, cy, radius, endAngle);
  const end = polarToCartesian(cx, cy, radius, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return ['M', start.x, start.y, 'A', radius, radius, 0, largeArcFlag, 0, end.x, end.y].join(' ');
}

interface HorizontalBarChartCardProps {
  title: string;
  subtitle: string;
  icon: typeof BarChart3;
  iconClass: string;
  items: BarDatum[];
  totalCount: number;
  unitLabel?: string;
}

function HorizontalBarChartCard({
  title,
  subtitle,
  icon: Icon,
  iconClass,
  items,
  totalCount,
  unitLabel = 'ครั้ง',
}: HorizontalBarChartCardProps) {
  const maxVal = items.length > 0 ? Math.max(...items.map((i) => i.value), 1) : 1;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 break-inside-avoid flex flex-col">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`flex h-7 w-7 items-center justify-center rounded-md shrink-0 ${iconClass}`}>
            <Icon className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <h3 className="text-xs font-bold text-slate-900 truncate">{title}</h3>
            <p className="text-[11px] text-slate-500 truncate">{subtitle}</p>
          </div>
        </div>
        <span className="font-mono-num text-[11px] font-semibold text-slate-600 shrink-0">
          รวม {totalCount.toLocaleString('th-TH')} {unitLabel}
        </span>
      </div>

      {items.length === 0 ? (
        <div className="flex-1 flex items-center justify-center py-8 text-xs text-slate-400">
          ไม่มีข้อมูลในช่วงเวลาที่เลือก
        </div>
      ) : (
        <div className="mt-3 space-y-2.5">
          {items.map((item) => {
            const widthPct = Math.max(2, Math.round((item.value / maxVal) * 100));
            return (
              <div key={item.label} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-medium text-slate-800 truncate" title={item.label}>
                    {item.label}
                  </span>
                  <span className="font-mono-num text-slate-600 whitespace-nowrap shrink-0">
                    <strong className="text-slate-900">
                      {item.value.toLocaleString('th-TH')}
                    </strong>{' '}
                    {unitLabel} ({item.pct}%)
                  </span>
                </div>
                <svg
                  className="w-full h-2.5 block rounded-full overflow-hidden"
                  viewBox="0 0 100 10"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <rect x="0" y="0" width="100" height="10" fill="#f1f5f9" />
                  <rect x="0" y="0" width={widthPct} height="10" fill={item.color} />
                </svg>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function GenderDonutChartCard({
  slices,
  totalUsages,
}: {
  slices: GenderSlice[];
  totalUsages: number;
}) {
  const nonZeroSlices = slices.filter((s) => s.usages > 0);
  const cx = 70;
  const cy = 70;
  const radius = 50;
  const strokeWidth = 22;

  let currentAngle = 0;
  const arcs = nonZeroSlices.map((slice) => {
    const sweep = totalUsages > 0 ? (slice.usages / totalUsages) * 360 : 0;
    const startAngle = currentAngle;
    const endAngle = currentAngle + sweep;
    currentAngle = endAngle;
    return { ...slice, startAngle, endAngle, sweep };
  });

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 break-inside-avoid flex flex-col">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-50 text-blue-600 shrink-0">
            <Users className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <h3 className="text-xs font-bold text-slate-900 truncate">
              กราฟแยกผู้ใช้ ชาย และ หญิง
            </h3>
            <p className="text-[11px] text-slate-500 truncate">
              สัดส่วนการเข้าใช้งานจำแนกตามเพศ
            </p>
          </div>
        </div>
        <span className="font-mono-num text-[11px] font-semibold text-slate-600 shrink-0">
          รวม {totalUsages.toLocaleString('th-TH')} ครั้ง
        </span>
      </div>

      {totalUsages === 0 ? (
        <div className="flex-1 flex items-center justify-center py-8 text-xs text-slate-400">
          ไม่มีข้อมูลในช่วงเวลาที่เลือก
        </div>
      ) : (
        <div className="mt-4 flex flex-col sm:flex-row items-center gap-5">
          <svg
            viewBox="0 0 140 140"
            className="w-36 h-36 shrink-0"
            role="img"
            aria-label="กราฟสัดส่วนผู้ใช้ ชาย และ หญิง"
          >
            <circle
              cx={cx}
              cy={cy}
              r={radius}
              fill="none"
              stroke="#f1f5f9"
              strokeWidth={strokeWidth}
            />
            {arcs.map((arc) =>
              arc.sweep >= 359.9 ? (
                <circle
                  key={arc.key}
                  cx={cx}
                  cy={cy}
                  r={radius}
                  fill="none"
                  stroke={arc.color}
                  strokeWidth={strokeWidth}
                />
              ) : (
                <path
                  key={arc.key}
                  d={describeDonutArc(cx, cy, radius, arc.startAngle, arc.endAngle)}
                  fill="none"
                  stroke={arc.color}
                  strokeWidth={strokeWidth}
                />
              )
            )}
            <text
              x={cx}
              y={cy - 4}
              textAnchor="middle"
              fill="#0f172a"
              fontSize="18"
              fontWeight="700"
            >
              {totalUsages.toLocaleString('th-TH')}
            </text>
            <text x={cx} y={cy + 13} textAnchor="middle" fill="#64748b" fontSize="10">
              ครั้งทั้งหมด
            </text>
          </svg>

          <div className="flex-1 w-full space-y-3">
            {slices.map((item) => (
              <div key={item.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <svg width="10" height="10" viewBox="0 0 10 10" className="shrink-0" aria-hidden="true">
                      <rect x="0" y="0" width="10" height="10" rx="3" fill={item.color} />
                    </svg>
                    <span className="font-semibold text-slate-800">{item.label}</span>
                  </div>
                  <span className="font-mono-num text-[11px] text-slate-600 whitespace-nowrap">
                    <strong className="text-slate-900">
                      {item.usages.toLocaleString('th-TH')}
                    </strong>{' '}
                    ครั้ง ({item.pct}%)
                  </span>
                </div>
                <svg
                  className="w-full h-2 block rounded-full overflow-hidden"
                  viewBox="0 0 100 8"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <rect x="0" y="0" width="100" height="8" fill="#f1f5f9" />
                  <rect
                    x="0"
                    y="0"
                    width={item.usages > 0 ? Math.max(2, item.pct) : 0}
                    height="8"
                    fill={item.color}
                  />
                </svg>
                <div className="text-[10px] text-slate-500 font-mono-num">
                  จำนวนผู้ใช้ไม่ซ้ำ {item.uniqueUsers.toLocaleString('th-TH')} คน
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function queryLogs(logs: UsageLog[], criteria: ReportCriteria): UsageLog[] {
  return filterLogsForReport(logs, {
    type: criteria.type,
    date: criteria.date,
    month: criteria.month,
    beYear: criteria.beYear,
    semester: criteria.semester,
    academicYear: criteria.academicYear,
    yearlyMode: criteria.yearlyMode,
    roomFilter: criteria.roomFilter,
  });
}

export function ReportsView({ logs, settings, onNotify }: ReportsViewProps) {
  const now = new Date();
  const defaultBeYear = Number(settings.academicYear) || now.getFullYear() + 543;

  const activeRooms = useMemo(() => getActiveComputerRooms(settings), [settings]);
  const allKnownRooms = useMemo(
    () =>
      Array.from(
        new Set([
          ...activeRooms,
          ...logs.map((l) => (l.computerRoom || '').trim()).filter(Boolean),
        ])
      ),
    [activeRooms, logs]
  );

  const [draft, setDraft] = useState<ReportCriteria>({
    type: 'monthly',
    date: getTodayISO(),
    month: now.getMonth() + 1,
    beYear: defaultBeYear,
    semester: '1',
    academicYear: defaultBeYear,
    yearlyMode: 'academic',
    roomFilter: 'all',
  });

  const [applied, setApplied] = useState<ReportCriteria>(draft);

  useEffect(() => {
    if (draft.roomFilter !== 'all' && !allKnownRooms.includes(draft.roomFilter)) {
      setDraft((prev) => ({ ...prev, roomFilter: 'all' }));
    }
    if (applied.roomFilter !== 'all' && !allKnownRooms.includes(applied.roomFilter)) {
      setApplied((prev) => ({ ...prev, roomFilter: 'all' }));
    }
  }, [allKnownRooms, draft.roomFilter, applied.roomFilter]);

  const availableBeYears = useMemo(() => {
    const set = new Set<number>([defaultBeYear, now.getFullYear() + 543, 2568, 2567]);
    logs.forEach((l) => {
      if (l.date && /^\d{4}/.test(l.date)) {
        set.add(Number(l.date.slice(0, 4)) + 543);
      }
    });
    return Array.from(set).sort((a, b) => b - a);
  }, [logs, defaultBeYear]);

  // Usage counts per room for the current draft period
  const draftPeriodLogs = useMemo(
    () => queryLogs(logs, { ...draft, roomFilter: 'all' }),
    [logs, draft]
  );

  const draftRoomCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of allKnownRooms) {
      counts.set(r, 0);
    }
    for (const log of draftPeriodLogs) {
      const rm = (log.computerRoom || '').trim();
      if (rm) {
        counts.set(rm, (counts.get(rm) || 0) + 1);
      }
    }
    return counts;
  }, [draftPeriodLogs, allKnownRooms]);

  const reportLogs = useMemo(
    () =>
      queryLogs(logs, applied).sort((a, b) => {
        const d = a.date.localeCompare(b.date);
        if (d !== 0) return d;
        return (a.timeIn || '').localeCompare(b.timeIn || '');
      }),
    [logs, applied]
  );

  const analytics = useMemo(() => {
    const studentSet = new Set<string>();
    const maleUsers = new Set<string>();
    const femaleUsers = new Set<string>();
    const unknownUsers = new Set<string>();
    const classCounts = new Map<string, number>();
    const subjectCounts = new Map<string, number>();
    const usageTypeCounts = new Map<string, number>();

    let maleUsages = 0;
    let femaleUsages = 0;
    let unknownUsages = 0;
    let totalUsageTags = 0;

    for (const log of reportLogs) {
      const personKey = `${log.className}::${log.studentName}`;
      studentSet.add(personKey);

      const g = detectGender(log.studentName);
      if (g === 'male') {
        maleUsages += 1;
        maleUsers.add(personKey);
      } else if (g === 'female') {
        femaleUsages += 1;
        femaleUsers.add(personKey);
      } else {
        unknownUsages += 1;
        unknownUsers.add(personKey);
      }

      const cls = (log.className || 'ไม่ระบุชั้น').trim() || 'ไม่ระบุชั้น';
      classCounts.set(cls, (classCounts.get(cls) || 0) + 1);

      const sub = (log.subjectName || 'ไม่ระบุวิชา').trim() || 'ไม่ระบุวิชา';
      subjectCounts.set(sub, (subjectCounts.get(sub) || 0) + 1);

      const types = Array.isArray(log.usageTypes) ? log.usageTypes : [];
      if (types.length === 0) {
        usageTypeCounts.set('ไม่ระบุรูปแบบ', (usageTypeCounts.get('ไม่ระบุรูปแบบ') || 0) + 1);
        totalUsageTags += 1;
      } else {
        for (const t of types) {
          const clean = (t || '').trim();
          if (!clean) continue;
          usageTypeCounts.set(clean, (usageTypeCounts.get(clean) || 0) + 1);
          totalUsageTags += 1;
        }
      }
    }

    const total = reportLogs.length;
    const toPct = (v: number, denom: number) => (denom > 0 ? Math.round((v / denom) * 100) : 0);

    const genderSlices: GenderSlice[] = [
      {
        key: 'male',
        label: 'ชาย',
        usages: maleUsages,
        uniqueUsers: maleUsers.size,
        pct: toPct(maleUsages, total),
        color: '#2563eb',
      },
      {
        key: 'female',
        label: 'หญิง',
        usages: femaleUsages,
        uniqueUsers: femaleUsers.size,
        pct: toPct(femaleUsages, total),
        color: '#ec4899',
      },
    ];
    if (unknownUsages > 0) {
      genderSlices.push({
        key: 'unknown',
        label: 'ไม่ระบุเพศ',
        usages: unknownUsages,
        uniqueUsers: unknownUsers.size,
        pct: toPct(unknownUsages, total),
        color: '#94a3b8',
      });
    }

    const toBarList = (
      counts: Map<string, number>,
      palette: string[],
      denom: number
    ): BarDatum[] =>
      Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'th'))
        .map(([label, value], idx) => ({
          label,
          value,
          pct: toPct(value, denom),
          color: palette[idx % palette.length],
        }));

    return {
      totalUsages: total,
      uniqueStudents: studentSet.size,
      uniqueClasses: classCounts.size,
      uniqueSubjects: subjectCounts.size,
      maleUsages,
      maleUnique: maleUsers.size,
      malePct: toPct(maleUsages, total),
      femaleUsages,
      femaleUnique: femaleUsers.size,
      femalePct: toPct(femaleUsages, total),
      unknownUsages,
      unknownUnique: unknownUsers.size,
      genderSlices,
      classBars: toBarList(classCounts, CLASS_COLORS, total),
      subjectBars: toBarList(subjectCounts, SUBJECT_COLORS, total),
      usageTypeBars: toBarList(usageTypeCounts, USAGE_COLORS, totalUsageTags),
      totalUsageTags,
    };
  }, [reportLogs]);

  const roomBreakdown = useMemo(() => {
    if (applied.roomFilter !== 'all') return [];
    const total = reportLogs.length;
    const rows = allKnownRooms.map((room) => {
      const items = reportLogs.filter((l) => (l.computerRoom || '').trim() === room);
      const stuSet = new Set(items.map((l) => `${l.className}::${l.studentName}`));
      const pct = total > 0 ? Math.round((items.length / total) * 100) : 0;
      return {
        room,
        usages: items.length,
        uniqueStudents: stuSet.size,
        pct,
      };
    });
    const unspecified = reportLogs.filter((l) => !(l.computerRoom || '').trim());
    if (unspecified.length > 0) {
      const stuSet = new Set(unspecified.map((l) => `${l.className}::${l.studentName}`));
      rows.push({
        room: 'ไม่ระบุห้อง',
        usages: unspecified.length,
        uniqueStudents: stuSet.size,
        pct: total > 0 ? Math.round((unspecified.length / total) * 100) : 0,
      });
    }
    return rows;
  }, [applied.roomFilter, reportLogs, allKnownRooms]);

  const reportRoomLabel = useMemo(() => {
    if (applied.roomFilter === 'all') {
      return 'รวมทุกห้อง';
    }
    return applied.roomFilter.startsWith('ห้อง')
      ? applied.roomFilter
      : `ห้อง ${applied.roomFilter}`;
  }, [applied.roomFilter]);

  const reportTitle = useMemo(() => {
    const roomSuffix = ` (${reportRoomLabel})`;
    if (applied.type === 'daily') {
      return `รายงานสรุปการใช้ห้องคอมพิวเตอร์${roomSuffix} ประจำวันที่ ${formatThaiFullDate(applied.date)}`;
    }
    if (applied.type === 'monthly') {
      const m = THAI_MONTHS[applied.month - 1];
      return `รายงานสรุปการใช้ห้องคอมพิวเตอร์${roomSuffix} ประจำเดือน ${m ? m.full : applied.month} พ.ศ. ${applied.beYear}`;
    }
    if (applied.type === 'semester') {
      const semLabel =
        applied.semester === '1' ? 'ภาคเรียนที่ 1 (พ.ค. – ก.ย.)' : 'ภาคเรียนที่ 2 (ต.ค. – เม.ย.)';
      return `รายงานสรุปการใช้ห้องคอมพิวเตอร์${roomSuffix} ${semLabel} ปีการศึกษา ${applied.academicYear}`;
    }
    return applied.yearlyMode === 'academic'
      ? `รายงานสรุปการใช้ห้องคอมพิวเตอร์${roomSuffix} ประจำปีการศึกษา ${applied.academicYear} (พ.ค. ${applied.academicYear} – เม.ย. ${applied.academicYear + 1})`
      : `รายงานสรุปการใช้ห้องคอมพิวเตอร์${roomSuffix} ประจำปี พ.ศ. ${applied.academicYear} (ม.ค. – ธ.ค.)`;
  }, [applied, reportRoomLabel]);

  const handleTypeSelect = (type: ReportType) => {
    const next = { ...draft, type };
    setDraft(next);
    setApplied(next);
  };

  const handleRoomSelect = (room: 'all' | string) => {
    setDraft((prev) => ({ ...prev, roomFilter: room }));
    setApplied((prev) => ({ ...prev, roomFilter: room }));
  };

  const handleGenerate = () => {
    setApplied({ ...draft });
    onNotify('success', 'สร้างสรุปรายงานเรียบร้อยแล้ว');
  };

  const handlePrint = () => {
    setApplied({ ...draft });
    setTimeout(() => {
      window.print();
    }, 80);
  };

  const handleExportCSV = () => {
    const rowsToExport = queryLogs(logs, draft).sort((a, b) => {
      const d = a.date.localeCompare(b.date);
      if (d !== 0) return d;
      return (a.timeIn || '').localeCompare(b.timeIn || '');
    });
    if (rowsToExport.length === 0) {
      onNotify('error', 'ไม่มีข้อมูลในช่วงเวลาและห้องคอมที่เลือกสำหรับส่งออก CSV');
      return;
    }
    const suffix =
      draft.type === 'daily'
        ? draft.date
        : draft.type === 'monthly'
        ? `${draft.beYear}-${String(draft.month).padStart(2, '0')}`
        : draft.type === 'semester'
        ? `${draft.academicYear}-sem${draft.semester}`
        : `${draft.academicYear}`;
    const roomSlug =
      draft.roomFilter === 'all' ? 'all-rooms' : draft.roomFilter.replace(/\s+/g, '-');
    exportLogsToCSV(rowsToExport, `computer-lab-report-${roomSlug}-${suffix}.csv`);
    onNotify('success', `ส่งออกไฟล์ CSV จำนวน ${rowsToExport.length} รายการเรียบร้อยแล้ว`);
  };

  const todayThai = formatThaiFullDate(getTodayISO());

  return (
    <div className="space-y-6">
      {/* Control Panel (hidden on print) */}
      <div className="no-print rounded-xl border border-slate-200 dark:border-slate-800 bg-[var(--theme-surface)] overflow-hidden">
        <div className="flex items-center gap-3 border-b border-rose-100/80 dark:border-rose-900/50 bg-gradient-to-r from-rose-50/90 via-pink-50/60 to-transparent dark:from-rose-950/40 dark:via-pink-950/30 dark:to-transparent px-6 py-4">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-rose-600 to-pink-600 text-white shadow-xs shrink-0">
            <BarChart3 className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              กำหนดเงื่อนไขและออกรายงานสรุปการใช้ห้องคอมพิวเตอร์
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              เลือกรายวัน รายเดือน รายภาค หรือรายปี เลือกดูแยกห้องหรือรวมทุกห้อง แสดงผลสรุปและกราฟพร้อมพิมพ์ A4
            </p>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* 4 Report Type Buttons */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            {[
              {
                id: 'daily' as const,
                label: '1. รายวัน',
                icon: Calendar,
                activeGrad: 'from-sky-600 to-cyan-600',
                iconBg: 'bg-sky-100 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400',
              },
              {
                id: 'monthly' as const,
                label: '2. รายเดือน',
                icon: CalendarRange,
                activeGrad: 'from-indigo-600 to-violet-600',
                iconBg: 'bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400',
              },
              {
                id: 'semester' as const,
                label: '3. รายภาค',
                icon: BookOpenCheck,
                activeGrad: 'from-amber-500 to-orange-600',
                iconBg: 'bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400',
              },
              {
                id: 'yearly' as const,
                label: '4. รายปี',
                icon: BarChart3,
                activeGrad: 'from-rose-600 to-pink-600',
                iconBg: 'bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400',
              },
            ].map((item) => {
              const Icon = item.icon;
              const active = draft.type === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTypeSelect(item.id)}
                  className={`flex items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold transition-all whitespace-nowrap ${
                    active
                      ? `border-transparent bg-gradient-to-r ${item.activeGrad} text-white shadow-sm`
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/80'
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-md shrink-0 ${
                      active ? 'bg-white/20 text-white' : item.iconBg
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Dynamic Criteria Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            {draft.type === 'daily' && (
              <div>
                <label
                  htmlFor="rep-date"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  เลือกวันที่
                </label>
                <input
                  id="rep-date"
                  type="date"
                  value={draft.date}
                  onChange={(e) => setDraft((p) => ({ ...p, date: e.target.value }))}
                  className="font-mono-num w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
            )}

            {draft.type === 'monthly' && (
              <>
                <div>
                  <label
                    htmlFor="rep-month"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    เลือกเดือน
                  </label>
                  <select
                    id="rep-month"
                    value={draft.month}
                    onChange={(e) => setDraft((p) => ({ ...p, month: Number(e.target.value) }))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  >
                    {THAI_MONTHS.map((m) => (
                      <option key={m.index} value={m.index + 1}>
                        {m.full}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="rep-year"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    ปี พ.ศ.
                  </label>
                  <select
                    id="rep-year"
                    value={draft.beYear}
                    onChange={(e) => setDraft((p) => ({ ...p, beYear: Number(e.target.value) }))}
                    className="font-mono-num w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  >
                    {availableBeYears.map((y) => (
                      <option key={y} value={y}>
                        พ.ศ. {y}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {draft.type === 'semester' && (
              <>
                <div>
                  <label
                    htmlFor="rep-sem"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    ภาคเรียน
                  </label>
                  <select
                    id="rep-sem"
                    value={draft.semester}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, semester: e.target.value as '1' | '2' }))
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="1">ภาคเรียนที่ 1 (พ.ค. – ก.ย.)</option>
                    <option value="2">ภาคเรียนที่ 2 (ต.ค. – เม.ย.)</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="rep-acad"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    ปีการศึกษา
                  </label>
                  <select
                    id="rep-acad"
                    value={draft.academicYear}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, academicYear: Number(e.target.value) }))
                    }
                    className="font-mono-num w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  >
                    {availableBeYears.map((y) => (
                      <option key={y} value={y}>
                        ปีการศึกษา {y}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {draft.type === 'yearly' && (
              <>
                <div>
                  <label
                    htmlFor="rep-yearly-acad"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    ปีการศึกษา
                  </label>
                  <select
                    id="rep-yearly-acad"
                    value={draft.academicYear}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, academicYear: Number(e.target.value) }))
                    }
                    className="font-mono-num w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  >
                    {availableBeYears.map((y) => (
                      <option key={y} value={y}>
                        ปีการศึกษา {y}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="rep-yearly-mode"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    ขอบเขตเดือน
                  </label>
                  <select
                    id="rep-yearly-mode"
                    value={draft.yearlyMode}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        yearlyMode: e.target.value as 'academic' | 'calendar',
                      }))
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="academic">ตามปีการศึกษา (พ.ค. – เม.ย.)</option>
                    <option value="calendar">ตามปีปฏิทิน (ม.ค. – ธ.ค.)</option>
                  </select>
                </div>
              </>
            )}
          </div>

          {/* Computer Room Scope Filter */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                เลือกห้องคอมพิวเตอร์ (แยกห้อง หรือ รวมทุกห้อง)
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                คลิกเพื่อสลับดูรายงานทันที
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleRoomSelect('all')}
                className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-all whitespace-nowrap ${
                  draft.roomFilter === 'all'
                    ? 'border-transparent bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 shadow-xs'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/80'
                }`}
              >
                <Layers className="h-3.5 w-3.5 shrink-0" />
                <span>รวมทุกห้อง</span>
                <span
                  className={`font-mono-num text-[11px] ${
                    draft.roomFilter === 'all'
                      ? 'text-slate-300 dark:text-slate-600'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  ({draftPeriodLogs.length})
                </span>
              </button>

              {allKnownRooms.map((room) => {
                const isSelected = draft.roomFilter === room;
                const count = draftRoomCounts.get(room) || 0;
                const isConfigured = activeRooms.includes(room);
                return (
                  <button
                    key={room}
                    type="button"
                    onClick={() => handleRoomSelect(room)}
                    className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-all whitespace-nowrap ${
                      isSelected
                        ? 'border-transparent bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-xs'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/80'
                    }`}
                  >
                    <Monitor className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {room}
                      {!isConfigured ? ' (เดิม)' : ''}
                    </span>
                    <span
                      className={`font-mono-num text-[11px] ${
                        isSelected ? 'text-blue-100' : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      ({count})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={handleGenerate}
              className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-95 whitespace-nowrap"
              style={{ backgroundColor: 'var(--theme-primary)' }}
            >
              <FileText className="h-4 w-4" />
              <span>สร้างรายงาน</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 rounded-lg border border-indigo-200 dark:border-indigo-800/70 bg-indigo-50/70 dark:bg-indigo-950/40 px-4 py-2.5 text-sm font-medium text-indigo-700 dark:text-indigo-200 hover:bg-indigo-100/80 dark:hover:bg-indigo-900/50 transition-colors whitespace-nowrap"
            >
              <Printer className="h-4 w-4" />
              <span>พิมพ์ A4</span>
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 whitespace-nowrap"
              style={{ backgroundColor: 'var(--theme-accent)' }}
            >
              <Download className="h-4 w-4" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
      </div>

      {/* Print-Friendly A4 Summary & Charts Document */}
      <article className="print-only-container mx-auto max-w-[920px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white text-slate-900 p-8 sm:p-10 shadow-sm">
        {/* Document Header */}
        <header className="border-b-2 border-slate-800 pb-4 text-center">
          <h2 className="text-lg font-bold text-slate-900">{settings.schoolName}</h2>
          <p className="mt-1 text-base font-semibold text-indigo-900">{reportTitle}</p>
          <p className="mt-1 text-xs text-slate-500">
            ปีการศึกษา {settings.academicYear} · ขอบเขต: {reportRoomLabel} · ผู้รับผิดชอบห้องคอมพิวเตอร์:{' '}
            {getRoomManagersLabel(settings, applied.roomFilter)}
          </p>
        </header>

        {/* 5 Summary Stat Cards */}
        <section className="mt-6 space-y-2">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div className="rounded-lg border border-blue-200/80 bg-blue-50/70 p-3.5 text-center">
              <div className="text-xs font-medium text-blue-700">ครั้งการใช้</div>
              <div className="mt-1 font-mono-num text-2xl font-bold text-blue-950">
                {analytics.totalUsages.toLocaleString('th-TH')}
              </div>
              <div className="mt-0.5 font-mono-num text-[11px] text-blue-700/80">
                ผู้ใช้รวม {analytics.uniqueStudents.toLocaleString('th-TH')} คน
              </div>
            </div>

            <div className="rounded-lg border border-sky-200/80 bg-sky-50/70 p-3.5 text-center">
              <div className="text-xs font-medium text-sky-700">ผู้ใช้ ชาย</div>
              <div className="mt-1 font-mono-num text-2xl font-bold text-sky-950">
                {analytics.maleUsages.toLocaleString('th-TH')}
              </div>
              <div className="mt-0.5 font-mono-num text-[11px] text-sky-700/80">
                {analytics.maleUnique.toLocaleString('th-TH')} คน · {analytics.malePct}%
              </div>
            </div>

            <div className="rounded-lg border border-pink-200/80 bg-pink-50/70 p-3.5 text-center">
              <div className="text-xs font-medium text-pink-700">ผู้ใช้ หญิง</div>
              <div className="mt-1 font-mono-num text-2xl font-bold text-pink-950">
                {analytics.femaleUsages.toLocaleString('th-TH')}
              </div>
              <div className="mt-0.5 font-mono-num text-[11px] text-pink-700/80">
                {analytics.femaleUnique.toLocaleString('th-TH')} คน · {analytics.femalePct}%
              </div>
            </div>

            <div className="rounded-lg border border-amber-200/80 bg-amber-50/70 p-3.5 text-center">
              <div className="text-xs font-medium text-amber-700">ชั้นเรียน</div>
              <div className="mt-1 font-mono-num text-2xl font-bold text-amber-950">
                {analytics.uniqueClasses.toLocaleString('th-TH')}
              </div>
              <div className="mt-0.5 text-[11px] text-amber-700/80">ชั้นเรียนที่เข้าใช้</div>
            </div>

            <div className="rounded-lg border border-violet-200/80 bg-violet-50/70 p-3.5 text-center col-span-2 sm:col-span-1">
              <div className="text-xs font-medium text-violet-700">วิชา</div>
              <div className="mt-1 font-mono-num text-2xl font-bold text-violet-950">
                {analytics.uniqueSubjects.toLocaleString('th-TH')}
              </div>
              <div className="mt-0.5 text-[11px] text-violet-700/80">รายวิชาที่ใช้งาน</div>
            </div>
          </div>

          {analytics.unknownUsages > 0 && (
            <p className="text-[11px] text-slate-500">
              * มีรายการที่ไม่ระบุคำนำหน้าเพศจำนวน {analytics.unknownUsages.toLocaleString('th-TH')}{' '}
              ครั้ง ({analytics.unknownUnique.toLocaleString('th-TH')} คน)
            </p>
          )}
        </section>

        {/* Per-Room Summary Breakdown (when viewing combined report) */}
        {applied.roomFilter === 'all' && roomBreakdown.length > 0 && (
          <section className="mt-5">
            <div className="text-xs font-semibold text-slate-700 mb-2">
              สรุปจำนวนการใช้งานแยกตามห้องคอมพิวเตอร์
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {roomBreakdown.map((item) => (
                <div
                  key={item.room}
                  className="rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 truncate">{item.room}</div>
                    <div className="text-[11px] text-slate-500 font-mono-num">
                      {item.uniqueStudents.toLocaleString('th-TH')} คน
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono-num text-sm font-bold text-indigo-900">
                      {item.usages.toLocaleString('th-TH')} ครั้ง
                    </div>
                    <div className="font-mono-num text-[11px] text-slate-500">{item.pct}%</div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 4 Summary Charts (shown for Semester and Yearly reports only) */}
        {(draft.type === 'semester' || draft.type === 'yearly') &&
          (applied.type === 'semester' || applied.type === 'yearly') && (
          <section className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
            <GenderDonutChartCard
              slices={analytics.genderSlices}
              totalUsages={analytics.totalUsages}
            />

            <HorizontalBarChartCard
              title="กราฟชั้นเรียน"
              subtitle="จำนวนครั้งการใช้จำแนกตามชั้นเรียน"
              icon={GraduationCap}
              iconClass="bg-amber-50 text-amber-600"
              items={analytics.classBars}
              totalCount={analytics.totalUsages}
            />

            <HorizontalBarChartCard
              title="กราฟวิชา"
              subtitle="จำนวนครั้งการใช้จำแนกตามรายวิชา"
              icon={BookOpen}
              iconClass="bg-violet-50 text-violet-600"
              items={analytics.subjectBars}
              totalCount={analytics.totalUsages}
            />

            <HorizontalBarChartCard
              title="กราฟรูปแบบการใช้"
              subtitle="จำนวนการเลือกใช้งานจำแนกตามรูปแบบ"
              icon={Tag}
              iconClass="bg-emerald-50 text-emerald-600"
              items={analytics.usageTypeBars}
              totalCount={analytics.totalUsageTags}
            />
          </section>
        )}

        {/* Detail Table (shown for Daily and Monthly reports only) */}
        {(draft.type === 'daily' || draft.type === 'monthly') &&
          (applied.type === 'daily' || applied.type === 'monthly') && (
          <section className="mt-6">
            <div className="text-xs font-semibold text-slate-700 mb-2">
              รายละเอียดรายการเข้าใช้ห้องคอมพิวเตอร์ ({reportLogs.length.toLocaleString('th-TH')} รายการ)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-slate-300 text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-800">
                    <th className="border border-slate-300 px-2.5 py-2 text-center w-12">ลำดับ</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-left whitespace-nowrap">วันที่</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-center whitespace-nowrap">เข้าใช้</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-center whitespace-nowrap">ห้อง/เครื่อง</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-left">ชื่อ</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-center whitespace-nowrap">ชั้น</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-left">วิชา</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-left">รูปแบบการใช้</th>
                  </tr>
                </thead>
                <tbody>
                  {reportLogs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="border border-slate-300 px-4 py-8 text-center text-slate-500"
                      >
                        ไม่พบข้อมูลการใช้ห้องคอมพิวเตอร์ในช่วงเวลาที่เลือก
                      </td>
                    </tr>
                  ) : (
                    reportLogs.map((log, i) => (
                      <tr key={log.id} className="odd:bg-white even:bg-slate-50/50">
                        <td className="border border-slate-300 px-2.5 py-1.5 text-center font-mono-num">
                          {i + 1}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1.5 font-mono-num whitespace-nowrap">
                          {formatBuddhistISO(log.date)}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1.5 text-center font-mono-num whitespace-nowrap">
                          {log.timeIn || '-'}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1.5 text-center font-mono-num whitespace-nowrap">
                          {log.computerRoom || log.computerNumber
                            ? `${log.computerRoom || '-'}${
                                log.computerNumber ? `/${log.computerNumber}` : ''
                              }`
                            : '-'}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1.5 font-medium">
                          {log.studentName}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1.5 text-center whitespace-nowrap">
                          {log.className}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1.5">
                          {log.subjectName}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1.5">
                          {log.usageTypes.length > 0 ? log.usageTypes.join(', ') : '-'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Signatures Block */}
        <section className="mt-10 grid grid-cols-3 gap-6 text-center text-xs text-slate-800 break-inside-avoid">
          <div>
            <p className="mb-8">ลงชื่อ ............................................</p>
            <p>(............................................)</p>
            <p className="mt-1 font-semibold">ผู้ตรวจสอบ 1</p>
          </div>
          <div>
            <p className="mb-8">ลงชื่อ ............................................</p>
            <p>(............................................)</p>
            <p className="mt-1 font-semibold">ผู้ตรวจสอบ 2</p>
          </div>
          <div>
            <p className="mb-8">ลงชื่อ ............................................</p>
            <p>({getRoomManager(settings, applied.roomFilter)})</p>
            <p className="mt-1 font-semibold">ผู้รับผิดชอบ</p>
          </div>
        </section>

        {/* Document Footer */}
        <footer className="mt-8 pt-3 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
          <span>หน้า 1 / 1</span>
          <span>วันที่พิมพ์: {todayThai}</span>
          <span>{settings.schoolName}</span>
        </footer>
      </article>
    </div>
  );
}
