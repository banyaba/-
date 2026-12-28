import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  BookOpen,
  PieChart,
  GraduationCap,
  Layers,
  Users,
  Activity,
  Printer,
} from 'lucide-react';
import { type AppSettings, type UsageLog } from '../types';
import { filterLogsForReport, formatThaiFullDate, getTodayISO } from '../utils/thaiDate';

interface StatisticsViewProps {
  logs: UsageLog[];
  settings: AppSettings;
}

interface PieDatum {
  label: string;
  value: number;
  percentage: number;
  color: string;
}

const CLASS_CHART_COLORS: readonly string[] = [
  '#2563eb', // blue-600
  '#0891b2', // cyan-600
  '#10b981', // emerald-500
  '#f59e0b', // amber-500
  '#8b5cf6', // violet-500
  '#ec4899', // pink-500
  '#f97316', // orange-500
  '#14b8a6', // teal-500
  '#6366f1', // indigo-500
  '#e11d48', // rose-600
  '#84cc16', // lime-500
  '#0284c7', // sky-600
  '#a855f7', // purple-500
  '#d97706', // amber-600
  '#059669', // emerald-600
  '#db2777', // pink-600
  '#4f46e5', // indigo-600
  '#0d9488', // teal-600
];

const SUBJECT_CHART_COLORS: readonly string[] = [
  '#4f46e5', // indigo-600
  '#7c3aed', // violet-600
  '#2563eb', // blue-600
  '#0891b2', // cyan-600
  '#059669', // emerald-600
  '#d97706', // amber-600
  '#ea580c', // orange-600
  '#db2777', // pink-600
  '#0d9488', // teal-600
  '#6366f1', // indigo-500
  '#9333ea', // purple-600
  '#0284c7', // sky-600
];

const USAGE_CHART_COLORS: readonly string[] = [
  '#059669', // emerald-600
  '#0d9488', // teal-600
  '#2563eb', // blue-600
  '#7c3aed', // violet-600
  '#f59e0b', // amber-500
  '#e11d48', // rose-600
  '#0891b2', // cyan-600
  '#ea580c', // orange-600
  '#db2777', // pink-600
  '#4f46e5', // indigo-600
  '#65a30d', // lime-600
  '#c026d3', // fuchsia-600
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

function describePieSlice(cx: number, cy: number, radius: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, radius, endAngle);
  const end = polarToCartesian(cx, cy, radius, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return [
    'M',
    cx,
    cy,
    'L',
    start.x,
    start.y,
    'A',
    radius,
    radius,
    0,
    largeArcFlag,
    0,
    end.x,
    end.y,
    'Z',
  ].join(' ');
}

interface InteractivePieCardProps {
  title: string;
  subtitle: string;
  icon: typeof PieChart;
  headerGradient: string;
  iconGradient: string;
  borderAccent: string;
  unitLabel: string;
  data: PieDatum[];
  totalValue: number;
  onPrint?: () => void;
  printButtonClass?: string;
  printHidden?: boolean;
  isPrintTarget?: boolean;
  printHeader?: {
    schoolName: string;
    periodLabel: string;
    academicYear: string;
    labManager: string;
    printedDate: string;
  };
}

function InteractivePieCard({
  title,
  subtitle,
  icon: Icon,
  headerGradient,
  iconGradient,
  borderAccent,
  unitLabel,
  data,
  totalValue,
  onPrint,
  printButtonClass = 'border-sky-200 dark:border-sky-800/80 text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-slate-700',
  printHidden = false,
  isPrintTarget = false,
  printHeader,
}: InteractivePieCardProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const slices = useMemo(() => {
    let currentAngle = 0;
    return data.map((item, idx) => {
      const sweepAngle = totalValue > 0 ? (item.value / totalValue) * 360 : 0;
      const startAngle = currentAngle;
      const endAngle = currentAngle + sweepAngle;
      const midAngle = startAngle + sweepAngle / 2;
      currentAngle = endAngle;
      return {
        ...item,
        idx,
        startAngle,
        endAngle,
        midAngle,
        sweepAngle,
      };
    });
  }, [data, totalValue]);

  const activeSlice = hoveredIndex !== null ? slices[hoveredIndex] ?? null : null;

  return (
    <section
      className={`rounded-xl border border-slate-200 dark:border-slate-800 bg-[var(--theme-surface)] overflow-hidden flex flex-col ${
        printHidden ? 'no-print' : ''
      } ${isPrintTarget ? 'print-only-container' : ''}`}
    >
      {/* Official Print Header (A4 only) */}
      {isPrintTarget && printHeader && (
        <header className="hidden print:block border-b-2 border-slate-800 pb-4 mb-4 text-center">
          <h2 className="text-lg font-bold text-slate-900">{printHeader.schoolName}</h2>
          <p className="mt-1 text-base font-semibold text-sky-900">
            {title} — {subtitle}
          </p>
          <p className="mt-1 text-xs font-medium text-slate-700">{printHeader.periodLabel}</p>
          <p className="mt-0.5 text-xs text-slate-500">
            ปีการศึกษา {printHeader.academicYear} · ผู้รับผิดชอบห้องคอมพิวเตอร์: {printHeader.labManager} · รวม{' '}
            {totalValue.toLocaleString('th-TH')} {unitLabel}
          </p>
        </header>
      )}

      {/* Header Banner */}
      <div
        className={`${
          isPrintTarget ? 'print:hidden' : ''
        } flex flex-wrap items-center justify-between gap-3 border-b ${borderAccent} bg-gradient-to-r ${headerGradient} px-6 py-4`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span
            className={`flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br ${iconGradient} text-white shadow-xs shrink-0`}
          >
            <Icon className="h-4.5 w-4.5" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {title}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{subtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="font-mono-num text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
            รวม {totalValue.toLocaleString('th-TH')} {unitLabel}
          </span>
          {onPrint && (
            <button
              type="button"
              onClick={onPrint}
              className={`no-print inline-flex items-center gap-1.5 rounded-lg border bg-white/95 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold shadow-2xs transition-colors whitespace-nowrap ${printButtonClass}`}
              title={`พิมพ์${title}`}
            >
              <Printer className="h-3.5 w-3.5" />
              <span>พิมพ์</span>
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      {slices.length === 0 || totalValue === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center px-6 py-14 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 mb-3">
            <PieChart className="h-6 w-6" />
          </div>
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
            ยังไม่มีข้อมูลในวันที่เลือก
          </p>
          <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
            ลองเลือกวันที่อื่นที่มีการบันทึกใช้งาน
          </p>
        </div>
      ) : (
        <div className="p-6 flex flex-col lg:flex-row items-center lg:items-start gap-6 flex-1">
          {/* SVG Pie Chart */}
          <div className="flex flex-col items-center shrink-0">
            <div className="relative w-60 h-60 sm:w-64 sm:h-64">
              <svg
                viewBox="0 0 260 260"
                className="w-full h-full drop-shadow-xs"
                role="img"
                aria-label={title}
              >
                {slices.length === 1 || slices[0].sweepAngle >= 359.99 ? (
                  <g
                    onMouseEnter={() => setHoveredIndex(0)}
                    onMouseLeave={() => setHoveredIndex(null)}
                    className="cursor-pointer transition-transform duration-150"
                  >
                    <circle
                      cx={130}
                      cy={130}
                      r={110}
                      fill={slices[0].color}
                      stroke="var(--theme-surface)"
                      strokeWidth={2.5}
                    />
                    <text
                      x={130}
                      y={135}
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="15"
                      fontWeight="700"
                      className="pointer-events-none select-none font-mono-num"
                    >
                      100%
                    </text>
                  </g>
                ) : (
                  slices.map((slice) => {
                    const isHovered = hoveredIndex === slice.idx;
                    const isDimmed = hoveredIndex !== null && !isHovered;
                    const labelPos = polarToCartesian(130, 130, 72, slice.midAngle);
                    const offsetPos = isHovered
                      ? polarToCartesian(0, 0, 5, slice.midAngle)
                      : { x: 0, y: 0 };

                    return (
                      <g
                        key={slice.label}
                        transform={`translate(${offsetPos.x}, ${offsetPos.y})`}
                        onMouseEnter={() => setHoveredIndex(slice.idx)}
                        onMouseLeave={() => setHoveredIndex(null)}
                        className="cursor-pointer transition-all duration-150"
                        style={{ opacity: isDimmed ? 0.55 : 1 }}
                      >
                        <path
                          d={describePieSlice(130, 130, 108, slice.startAngle, slice.endAngle)}
                          fill={slice.color}
                          stroke="var(--theme-surface)"
                          strokeWidth={2.5}
                          strokeLinejoin="round"
                        />
                        {slice.percentage >= 6 && (
                          <text
                            x={labelPos.x}
                            y={labelPos.y + 4}
                            textAnchor="middle"
                            fill="#ffffff"
                            fontSize="11.5"
                            fontWeight="700"
                            className="pointer-events-none select-none font-mono-num"
                            style={{ textShadow: '0 1px 2px rgba(0,0,0,0.35)' }}
                          >
                            {slice.percentage.toFixed(0)}%
                          </text>
                        )}
                      </g>
                    );
                  })
                )}
              </svg>
            </div>

            {/* Active / Hovered Slice Detail Strip */}
            <div className="no-print mt-2 min-h-[2.25rem] flex items-center justify-center">
              {activeSlice ? (
                <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: activeSlice.color }}
                  />
                  <span className="font-semibold">{activeSlice.label}</span>
                  <span className="font-mono-num text-slate-600 dark:text-slate-300">
                    {activeSlice.value.toLocaleString('th-TH')} {unitLabel} (
                    {activeSlice.percentage.toFixed(1)}%)
                  </span>
                </div>
              ) : (
                <span className="text-[11px] text-slate-400 dark:text-slate-500">
                  ชี้ที่ชิ้นกราฟหรือรายการด้านข้างเพื่อดูรายละเอียด
                </span>
              )}
            </div>
          </div>

          {/* Interactive Legend & Percentage Breakdown */}
          <div className="w-full flex-1 space-y-2 max-h-[21rem] overflow-y-auto pr-1 print:max-h-none print:overflow-visible print:pr-0">
            {slices.map((slice) => {
              const isHovered = hoveredIndex === slice.idx;
              return (
                <div
                  key={slice.label}
                  onMouseEnter={() => setHoveredIndex(slice.idx)}
                  onMouseLeave={() => setHoveredIndex(null)}
                  className={`rounded-lg border px-3 py-2 transition-colors cursor-default print:bg-white print:border-slate-200 ${
                    isHovered
                      ? 'border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800/80'
                      : 'border-slate-100 dark:border-slate-800/80 bg-white/70 dark:bg-slate-900/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-3 w-3 rounded-sm shrink-0"
                        style={{ backgroundColor: slice.color }}
                      />
                      <span className="font-medium text-slate-800 dark:text-slate-100 print:text-slate-900 truncate">
                        {slice.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 font-mono-num">
                      <span className="font-semibold text-slate-900 dark:text-slate-100 print:text-slate-900">
                        {slice.value.toLocaleString('th-TH')} {unitLabel}
                      </span>
                      <span className="w-12 text-right text-slate-500 dark:text-slate-400 print:text-slate-600">
                        {slice.percentage.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 print:bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.max(slice.percentage, 2)}%`,
                        backgroundColor: slice.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Official Print Footer (A4 only) */}
      {isPrintTarget && printHeader && (
        <footer className="hidden print:flex mt-8 pt-3 border-t border-slate-200 items-center justify-between text-[11px] text-slate-500">
          <span>วันที่พิมพ์: {printHeader.printedDate}</span>
          <span>{printHeader.schoolName}</span>
        </footer>
      )}
    </section>
  );
}

export function StatisticsView({ logs, settings }: StatisticsViewProps) {
  const todayISO = getTodayISO();
  const [date, setDate] = useState<string>(todayISO);
  const [printingChart, setPrintingChart] = useState<
    'gender' | 'classes' | 'subjects' | 'usage' | null
  >(null);

  useEffect(() => {
    const handleAfterPrint = () => {
      setPrintingChart(null);
    };
    window.addEventListener('afterprint', handleAfterPrint);
    return () => window.removeEventListener('afterprint', handleAfterPrint);
  }, []);

  const handlePrintChart = (target: 'gender' | 'classes' | 'subjects' | 'usage') => {
    setPrintingChart(target);
    setTimeout(() => {
      window.print();
    }, 80);
  };

  const todayThai = formatThaiFullDate(todayISO);

  const filteredLogs = useMemo(
    () =>
      filterLogsForReport(logs, {
        type: 'daily',
        date,
        month: 1,
        beYear: Number(settings.academicYear) || new Date().getFullYear() + 543,
        semester: '1',
        academicYear: Number(settings.academicYear) || new Date().getFullYear() + 543,
        yearlyMode: 'academic',
      }),
    [logs, date, settings.academicYear]
  );

  const periodLabel = useMemo(() => `สถิติประจำวันที่ ${formatThaiFullDate(date)}`, [date]);

  const {
    genderPieData,
    classPieData,
    subjectPieData,
    usagePieData,
    totalUsageSelections,
    uniqueStudentsCount,
    maleUsages,
    maleUnique,
    malePct,
    femaleUsages,
    femaleUnique,
    femalePct,
    unknownUsages,
    unknownUnique,
  } = useMemo(() => {
    const classCounts = new Map<string, number>();
    const subjectCounts = new Map<string, number>();
    const usageCounts = new Map<string, number>();
    const studentKeys = new Set<string>();
    const malePeople = new Set<string>();
    const femalePeople = new Set<string>();
    const unknownPeople = new Set<string>();
    let mUsages = 0;
    let fUsages = 0;
    let uUsages = 0;

    for (const log of filteredLogs) {
      const cls = log.className?.trim() || 'ไม่ระบุชั้น';
      classCounts.set(cls, (classCounts.get(cls) || 0) + 1);

      const subj = log.subjectName?.trim() || 'ไม่ระบุวิชา';
      subjectCounts.set(subj, (subjectCounts.get(subj) || 0) + 1);

      const personKey = `${cls}::${log.studentName}`;
      studentKeys.add(personKey);

      const gender = detectGender(log.studentName);
      if (gender === 'male') {
        mUsages += 1;
        malePeople.add(personKey);
      } else if (gender === 'female') {
        fUsages += 1;
        femalePeople.add(personKey);
      } else {
        uUsages += 1;
        unknownPeople.add(personKey);
      }

      if (log.usageTypes && log.usageTypes.length > 0) {
        for (const u of log.usageTypes) {
          const clean = u.trim();
          if (clean) {
            usageCounts.set(clean, (usageCounts.get(clean) || 0) + 1);
          }
        }
      } else {
        usageCounts.set('ไม่ระบุรูปแบบ', (usageCounts.get('ไม่ระบุรูปแบบ') || 0) + 1);
      }
    }

    const totalLogs = filteredLogs.length;
    const mPct = totalLogs > 0 ? (mUsages / totalLogs) * 100 : 0;
    const fPct = totalLogs > 0 ? (fUsages / totalLogs) * 100 : 0;
    const uPct = totalLogs > 0 ? (uUsages / totalLogs) * 100 : 0;

    const genderData: PieDatum[] = [];
    if (totalLogs > 0) {
      genderData.push({
        label: 'ชาย',
        value: mUsages,
        percentage: mPct,
        color: '#2563eb',
      });
      genderData.push({
        label: 'หญิง',
        value: fUsages,
        percentage: fPct,
        color: '#ec4899',
      });
      if (uUsages > 0) {
        genderData.push({
          label: 'ไม่ระบุเพศ',
          value: uUsages,
          percentage: uPct,
          color: '#94a3b8',
        });
      }
    }

    const classData: PieDatum[] = Array.from(classCounts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'th'))
      .map(([label, value], index) => ({
        label,
        value,
        percentage: totalLogs > 0 ? (value / totalLogs) * 100 : 0,
        color: CLASS_CHART_COLORS[index % CLASS_CHART_COLORS.length],
      }));

    const subjectData: PieDatum[] = Array.from(subjectCounts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'th'))
      .map(([label, value], index) => ({
        label,
        value,
        percentage: totalLogs > 0 ? (value / totalLogs) * 100 : 0,
        color: SUBJECT_CHART_COLORS[index % SUBJECT_CHART_COLORS.length],
      }));

    const totalSelections = Array.from(usageCounts.values()).reduce((sum, v) => sum + v, 0);
    const usageData: PieDatum[] = Array.from(usageCounts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'th'))
      .map(([label, value], index) => ({
        label,
        value,
        percentage: totalSelections > 0 ? (value / totalSelections) * 100 : 0,
        color: USAGE_CHART_COLORS[index % USAGE_CHART_COLORS.length],
      }));

    return {
      genderPieData: genderData,
      classPieData: classData,
      subjectPieData: subjectData,
      usagePieData: usageData,
      totalUsageSelections: totalSelections,
      uniqueStudentsCount: studentKeys.size,
      maleUsages: mUsages,
      maleUnique: malePeople.size,
      malePct: mPct,
      femaleUsages: fUsages,
      femaleUnique: femalePeople.size,
      femalePct: fPct,
      unknownUsages: uUsages,
      unknownUnique: unknownPeople.size,
    };
  }, [filteredLogs]);

  return (
    <div className="space-y-6">
      {/* Daily Date Selector Card */}
      <div
        className={`${
          printingChart ? 'no-print' : ''
        } rounded-xl border border-slate-200 dark:border-slate-800 bg-[var(--theme-surface)] overflow-hidden`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-cyan-100/80 dark:border-cyan-900/50 bg-gradient-to-r from-cyan-50/90 via-sky-50/70 to-transparent dark:from-cyan-950/40 dark:via-sky-950/30 dark:to-transparent px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-sky-600 to-cyan-600 text-white shadow-xs shrink-0">
              <Calendar className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                สถิติรายวันการใช้ห้องคอมพิวเตอร์
              </h2>
              <p className="text-xs text-cyan-700 dark:text-cyan-300 font-medium">{periodLabel}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label
              htmlFor="stat-date"
              className="text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap"
            >
              เลือกวันที่
            </label>
            <input
              id="stat-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="font-mono-num rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
            {date !== todayISO && (
              <button
                type="button"
                onClick={() => setDate(todayISO)}
                className="rounded-lg border border-sky-200 dark:border-sky-800/80 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
              >
                วันนี้
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 5 Summary KPI Tiles */}
      <div className={printingChart ? 'no-print' : ''}>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          <div className="rounded-xl border border-blue-200/80 dark:border-blue-900/60 bg-gradient-to-br from-blue-50/90 via-white to-indigo-50/60 dark:from-blue-950/40 dark:via-slate-900 dark:to-indigo-950/30 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                ครั้งการใช้
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-xs shrink-0">
                <Activity className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-2 font-mono-num text-2xl font-bold text-slate-900 dark:text-white">
              {filteredLogs.length.toLocaleString('th-TH')}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              ผู้ใช้รวม {uniqueStudentsCount.toLocaleString('th-TH')} คน
            </div>
          </div>

          <div className="rounded-xl border border-sky-200/80 dark:border-sky-900/60 bg-gradient-to-br from-sky-50/90 via-white to-blue-50/60 dark:from-sky-950/40 dark:via-slate-900 dark:to-blue-950/30 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-sky-700 dark:text-sky-300">
                ผู้ใช้ ชาย
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-sky-500 text-white shadow-xs shrink-0">
                <Users className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-2 font-mono-num text-2xl font-bold text-slate-900 dark:text-white">
              {maleUsages.toLocaleString('th-TH')}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono-num">
              {maleUnique.toLocaleString('th-TH')} คน · {malePct.toFixed(1)}%
            </div>
          </div>

          <div className="rounded-xl border border-pink-200/80 dark:border-pink-900/60 bg-gradient-to-br from-pink-50/90 via-white to-rose-50/60 dark:from-pink-950/40 dark:via-slate-900 dark:to-rose-950/30 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-pink-700 dark:text-pink-300">
                ผู้ใช้ หญิง
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-pink-500 to-rose-500 text-white shadow-xs shrink-0">
                <Users className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-2 font-mono-num text-2xl font-bold text-slate-900 dark:text-white">
              {femaleUsages.toLocaleString('th-TH')}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono-num">
              {femaleUnique.toLocaleString('th-TH')} คน · {femalePct.toFixed(1)}%
            </div>
          </div>

          <div className="rounded-xl border border-amber-200/80 dark:border-amber-900/60 bg-gradient-to-br from-amber-50/90 via-white to-orange-50/60 dark:from-amber-950/40 dark:via-slate-900 dark:to-orange-950/30 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                ชั้นเรียน
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-xs shrink-0">
                <GraduationCap className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-2 font-mono-num text-2xl font-bold text-slate-900 dark:text-white">
              {classPieData.length.toLocaleString('th-TH')}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              ชั้นเรียนที่มีการใช้งาน
            </div>
          </div>

          <div className="col-span-2 sm:col-span-1 rounded-xl border border-violet-200/80 dark:border-violet-900/60 bg-gradient-to-br from-violet-50/90 via-white to-indigo-50/60 dark:from-violet-950/40 dark:via-slate-900 dark:to-indigo-950/30 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-violet-700 dark:text-violet-300">
                วิชา
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-xs shrink-0">
                <BookOpen className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-2 font-mono-num text-2xl font-bold text-slate-900 dark:text-white">
              {subjectPieData.length.toLocaleString('th-TH')}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              รายวิชาที่มีการใช้งาน
            </div>
          </div>
        </div>

        {unknownUsages > 0 && (
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            * มีรายการที่ไม่ระบุคำนำหน้าเพศ{' '}
            <span className="font-mono-num font-semibold">
              {unknownUsages.toLocaleString('th-TH')}
            </span>{' '}
            ครั้ง ({unknownUnique.toLocaleString('th-TH')} คน)
          </p>
        )}
      </div>

      {/* 4 Pie Charts Grid */}
      <div
        className={
          printingChart
            ? 'print:block grid grid-cols-1 xl:grid-cols-2 gap-6'
            : 'grid grid-cols-1 xl:grid-cols-2 gap-6'
        }
      >
        <InteractivePieCard
          title="กราฟแยกผู้ใช้ ชาย และ ผู้หญิง"
          subtitle="สัดส่วนการเข้าใช้งานจำแนกตามเพศ"
          icon={Users}
          headerGradient="from-blue-50/90 via-pink-50/60 to-transparent dark:from-blue-950/40 dark:via-pink-950/25 dark:to-transparent"
          iconGradient="from-blue-600 to-pink-500"
          borderAccent="border-pink-100/80 dark:border-pink-900/50"
          unitLabel="ครั้ง"
          data={genderPieData}
          totalValue={filteredLogs.length}
          onPrint={() => handlePrintChart('gender')}
          printButtonClass="border-pink-200 dark:border-pink-800/80 text-pink-700 dark:text-pink-300 hover:bg-pink-50 dark:hover:bg-slate-700"
          printHidden={printingChart !== null && printingChart !== 'gender'}
          isPrintTarget={printingChart === 'gender'}
          printHeader={{
            schoolName: settings.schoolName,
            periodLabel,
            academicYear: settings.academicYear,
            labManager: settings.labManager,
            printedDate: todayThai,
          }}
        />

        <InteractivePieCard
          title="กราฟชั้นเรียน"
          subtitle="จำนวนครั้งการใช้จำแนกตามชั้นเรียน"
          icon={GraduationCap}
          headerGradient="from-sky-50/90 via-cyan-50/70 to-transparent dark:from-sky-950/40 dark:via-cyan-950/30 dark:to-transparent"
          iconGradient="from-sky-600 to-cyan-600"
          borderAccent="border-sky-100/80 dark:border-sky-900/50"
          unitLabel="ครั้ง"
          data={classPieData}
          totalValue={filteredLogs.length}
          onPrint={() => handlePrintChart('classes')}
          printHidden={printingChart !== null && printingChart !== 'classes'}
          isPrintTarget={printingChart === 'classes'}
          printHeader={{
            schoolName: settings.schoolName,
            periodLabel,
            academicYear: settings.academicYear,
            labManager: settings.labManager,
            printedDate: todayThai,
          }}
        />

        <InteractivePieCard
          title="กราฟวิชา"
          subtitle="จำนวนครั้งการใช้จำแนกตามรายวิชา"
          icon={BookOpen}
          headerGradient="from-indigo-50/90 via-violet-50/70 to-transparent dark:from-indigo-950/40 dark:via-violet-950/30 dark:to-transparent"
          iconGradient="from-indigo-600 to-violet-600"
          borderAccent="border-indigo-100/80 dark:border-indigo-900/50"
          unitLabel="ครั้ง"
          data={subjectPieData}
          totalValue={filteredLogs.length}
          onPrint={() => handlePrintChart('subjects')}
          printButtonClass="border-indigo-200 dark:border-indigo-800/80 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-slate-700"
          printHidden={printingChart !== null && printingChart !== 'subjects'}
          isPrintTarget={printingChart === 'subjects'}
          printHeader={{
            schoolName: settings.schoolName,
            periodLabel,
            academicYear: settings.academicYear,
            labManager: settings.labManager,
            printedDate: todayThai,
          }}
        />

        <InteractivePieCard
          title="กราฟรูปแบบการใช้"
          subtitle="จำนวนการเลือกใช้งานจำแนกตามรูปแบบ"
          icon={Layers}
          headerGradient="from-emerald-50/90 via-teal-50/70 to-transparent dark:from-emerald-950/40 dark:via-teal-950/30 dark:to-transparent"
          iconGradient="from-emerald-600 to-teal-600"
          borderAccent="border-emerald-100/80 dark:border-emerald-900/50"
          unitLabel="ครั้ง"
          data={usagePieData}
          totalValue={totalUsageSelections}
          onPrint={() => handlePrintChart('usage')}
          printButtonClass="border-emerald-200 dark:border-emerald-800/80 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-slate-700"
          printHidden={printingChart !== null && printingChart !== 'usage'}
          isPrintTarget={printingChart === 'usage'}
          printHeader={{
            schoolName: settings.schoolName,
            periodLabel,
            academicYear: settings.academicYear,
            labManager: settings.labManager,
            printedDate: todayThai,
          }}
        />
      </div>
    </div>
  );
}
