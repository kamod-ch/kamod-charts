import { useEffect, useRef, useState } from "preact/hooks";
import { Chart, useChartContext } from "../core";
import { heatmapColor } from "./heatmap-model";
import {
  calendarDays,
  type CalendarAggregate,
  type CalendarDay,
  type CalendarEvent,
  type WeekStart,
} from "./calendar-model";

export interface CalendarHeatmapProps {
  year: number;
  timeZone: string;
  events?: readonly CalendarEvent[];
  weekStartsOn?: WeekStart;
  aggregate?: CalendarAggregate;
  width?: number;
  height?: number;
  initialWidth?: number;
  responsive?: boolean;
  aspectRatio?: number;
  title?: string;
  description?: string;
}

const calendarMargin = { top: 0, right: 0, bottom: 0, left: 0 };
const monthNames = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const weekdayLabels = (weekStartsOn: WeekStart): readonly string[] =>
  weekStartsOn === "sunday"
    ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const calendarMetrics = (plotWidth: number, weeks: number) => {
  const weekdayGutter = plotWidth >= 360 ? 28 : 0;
  const gap = plotWidth >= 420 ? 2 : 1;
  const innerWidth = Math.max(1, plotWidth - weekdayGutter);
  const cell = Math.max(2, Math.floor((innerWidth - gap * (weeks - 1)) / weeks));
  return {
    weekdayGutter,
    gap,
    cell,
    height: 16 + cell * 7 + gap * 6,
  };
};

const formatDayLabel = (day: CalendarDay): string =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(Date.UTC(day.year, day.month - 1, day.day)));

const dayFill = (day: CalendarDay, min: number, max: number): string => {
  if (day.missing) {
    return "var(--chart-grid)";
  }
  if (day.value === 0) {
    return "var(--chart-neutral, var(--muted))";
  }
  if (min === max) {
    return "var(--chart-2)";
  }
  return heatmapColor(day.value, min, max, "sequential");
};

const CalendarPlot = ({
  days,
  focus,
  engaged,
  min,
  max,
  weekStartsOn,
  onFocus,
}: {
  days: readonly CalendarDay[];
  focus: number;
  engaged: boolean;
  min: number;
  max: number;
  weekStartsOn: WeekStart;
  onFocus: (index: number) => void;
}) => {
  const { plotArea } = useChartContext();
  const width = Math.max(plotArea.width, 1);
  const height = Math.max(plotArea.height, 1);
  const firstColumn = days[0]?.column ?? 0;
  const weeks = Math.max(1, Math.ceil((firstColumn + days.length) / 7));
  const metrics = calendarMetrics(width, weeks);
  const weekdayGutter = metrics.weekdayGutter;
  const monthGutter = 16;
  const gap = metrics.gap;
  const innerHeight = Math.max(1, height - monthGutter);
  const cell = Math.max(2, Math.min(metrics.cell, Math.floor((innerHeight - gap * 6) / 7)));
  const step = cell + gap;
  const labels = weekdayLabels(weekStartsOn);
  const monthMarks = days.flatMap((day, index) => {
    if (day.day !== 1) {
      return [];
    }
    return [{ month: day.month, week: Math.floor((firstColumn + index) / 7) }];
  });
  let lastMonthX = Number.NEGATIVE_INFINITY;
  const visibleMonths = monthMarks.filter((mark) => {
    const x = weekdayGutter + mark.week * step;
    if (x - lastMonthX < (cell < 8 ? 30 : 24)) {
      return false;
    }
    lastMonthX = x;
    return true;
  });

  return (
    <g data-kamod-calendar-plot="">
      {visibleMonths.map((mark) => (
        <text
          key={`month-${mark.month}`}
          x={weekdayGutter + mark.week * step}
          y={11}
          font-size={10}
          data-kamod-calendar-month=""
        >
          {monthNames[mark.month - 1]}
        </text>
      ))}
      {weekdayGutter > 0
        ? labels.map((label, column) =>
            column % 2 === 0 ? (
              <text
                key={label}
                x={0}
                y={monthGutter + column * step + cell / 2}
                dominant-baseline="middle"
                font-size={10}
                data-kamod-calendar-weekday=""
              >
                {label}
              </text>
            ) : null,
          )
        : null}
      {days.map((day, index) => {
        const week = Math.floor((firstColumn + index) / 7);
        const active = engaged && focus === index;
        const label = formatDayLabel(day);
        return (
          <rect
            key={day.key}
            data-kamod-calendar-day=""
            data-key={day.key}
            data-missing={day.missing ? "true" : "false"}
            data-value={day.value ?? ""}
            data-column={day.column}
            data-iso-week={day.isoWeek}
            data-active={active ? "true" : "false"}
            data-label={label}
            x={weekdayGutter + week * step}
            y={monthGutter + day.column * step}
            width={cell}
            height={cell}
            rx={Math.min(2, cell / 4)}
            fill={dayFill(day, min, max)}
            stroke={active ? "var(--foreground, currentColor)" : "none"}
            stroke-width={active ? 1.25 : 0}
            onPointerEnter={() => onFocus(index)}
            onClick={() => onFocus(index)}
          >
            <title>
              {label}: {day.missing ? "missing" : day.value}
            </title>
          </rect>
        );
      })}
    </g>
  );
};

export const CalendarHeatmap = ({
  year,
  timeZone,
  events = [],
  weekStartsOn = "monday",
  aggregate = "sum",
  width = 720,
  height = 180,
  initialWidth,
  responsive = false,
  aspectRatio,
  title = "Calendar",
  description,
}: CalendarHeatmapProps) => {
  const days = calendarDays({ year, timeZone, weekStartsOn, aggregate, events });
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [focus, setFocus] = useState(0);
  const [engaged, setEngaged] = useState(false);
  const [measuredWidth, setMeasuredWidth] = useState(initialWidth ?? width);
  const moveFocus = (index: number) => {
    setEngaged(true);
    setFocus(index);
  };
  const finite = days.flatMap((day) => (day.value == null ? [] : [day.value]));
  const min = finite.length ? Math.min(...finite) : 0;
  const max = finite.length ? Math.max(...finite) : 1;
  const firstColumn = days[0]?.column ?? 0;
  const weeks = Math.ceil((firstColumn + days.length) / 7);
  const focused = days[focus];
  const focusedLabel = focused ? formatDayLabel(focused) : "";
  const focusedValue = focused ? (focused.missing ? "missing" : String(focused.value)) : "";
  const plotWidth = responsive ? measuredWidth : width;
  const plotHeight =
    responsive && aspectRatio == null ? calendarMetrics(plotWidth, weeks).height : height;

  useEffect(() => {
    if (!responsive) {
      return;
    }
    const element = wrapRef.current;
    if (!element || typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver((entries) => {
      const next = entries[0]?.contentRect.width;
      if (typeof next === "number" && Number.isFinite(next) && next > 0) {
        setMeasuredWidth(Math.max(1, Math.round(next)));
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [responsive]);

  return (
    <div
      ref={wrapRef}
      data-kamod-calendar=""
      data-kamod-calendar-weeks={weeks}
      style={{
        display: "grid",
        gap: "0.5rem",
        width: "100%",
        maxWidth: "100%",
        minWidth: 0,
      }}
    >
      <Chart
        data={days}
        width={responsive ? undefined : width}
        height={plotHeight}
        initialWidth={initialWidth ?? width}
        responsive={responsive}
        aspectRatio={aspectRatio}
        margin={calendarMargin}
        title={title}
        description={description ?? `${year} in ${timeZone}, week starts on ${weekStartsOn}`}
        role="group"
        tabIndex={0}
        aria-label={title}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") {
            event.preventDefault();
            setEngaged(true);
            setFocus((index) => Math.min(days.length - 1, index + 1));
          }
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            setEngaged(true);
            setFocus((index) => Math.max(0, index - 1));
          }
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setEngaged(true);
            setFocus((index) => Math.min(days.length - 1, index + 7));
          }
          if (event.key === "ArrowUp") {
            event.preventDefault();
            setEngaged(true);
            setFocus((index) => Math.max(0, index - 7));
          }
        }}
      >
        <CalendarPlot
          days={days}
          focus={focus}
          engaged={engaged}
          min={min}
          max={max}
          weekStartsOn={weekStartsOn}
          onFocus={moveFocus}
        />
      </Chart>
      <div
        data-kamod-calendar-footer=""
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "0.5rem 1rem",
          fontSize: "0.75rem",
          lineHeight: 1.35,
          color: "var(--foreground, currentColor)",
        }}
      >
        <span data-kamod-calendar-status="">
          {focused ? `${focusedLabel} · ${focusedValue}` : ""}
        </span>
        <div
          data-kamod-calendar-legend=""
          style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}
        >
          <span>Missing</span>
          <span
            aria-hidden="true"
            style={{
              width: "0.7rem",
              height: "0.7rem",
              borderRadius: "2px",
              background: "var(--chart-grid)",
            }}
          />
          <span>Less</span>
          <span
            aria-hidden="true"
            style={{
              width: "0.7rem",
              height: "0.7rem",
              borderRadius: "2px",
              background: "var(--chart-neutral, var(--muted))",
            }}
          />
          <span
            aria-hidden="true"
            style={{
              width: "0.7rem",
              height: "0.7rem",
              borderRadius: "2px",
              background:
                "color-mix(in srgb, var(--chart-2) 55%, var(--chart-neutral, var(--muted)))",
            }}
          />
          <span
            aria-hidden="true"
            style={{
              width: "0.7rem",
              height: "0.7rem",
              borderRadius: "2px",
              background: "var(--chart-2)",
            }}
          />
          <span>More {min === max ? max : `${min}–${max}`}</span>
        </div>
      </div>
    </div>
  );
};
