import { useState } from "preact/hooks";
import { Chart } from "../core";
import { heatmapColor } from "./heatmap-model";
import {
  calendarDays,
  type CalendarAggregate,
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
  title?: string;
  description?: string;
}

export const CalendarHeatmap = ({
  year,
  timeZone,
  events = [],
  weekStartsOn = "monday",
  aggregate = "sum",
  width = 720,
  height = 180,
  title = "Calendar",
  description,
}: CalendarHeatmapProps) => {
  const days = calendarDays({ year, timeZone, weekStartsOn, aggregate, events });
  const [focus, setFocus] = useState(0);
  const finite = days.flatMap((day) => (day.value == null ? [] : [day.value]));
  const min = finite.length ? Math.min(...finite) : 0;
  const max = finite.length ? Math.max(...finite) : 1;
  const cell = Math.max(2, Math.floor(width / 54) - 1);
  const firstColumn = days[0]?.column ?? 0;
  const weeks = Math.ceil((firstColumn + days.length) / 7);

  return (
    <div data-kamod-calendar="">
      <Chart
        data={days}
        width={width}
        height={height}
        margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
        title={title}
        description={description ?? `${year} in ${timeZone}, week starts on ${weekStartsOn}`}
        role="group"
        tabIndex={0}
        aria-label={title}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") {
            event.preventDefault();
            setFocus((index) => Math.min(days.length - 1, index + 1));
          }
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            setFocus((index) => Math.max(0, index - 1));
          }
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setFocus((index) => Math.min(days.length - 1, index + 7));
          }
          if (event.key === "ArrowUp") {
            event.preventDefault();
            setFocus((index) => Math.max(0, index - 7));
          }
        }}
      >
        {days.map((day, index) => {
          const week = Math.floor((firstColumn + index) / 7);
          const label = new Intl.DateTimeFormat("en-GB", {
            timeZone: "UTC",
            day: "numeric",
            month: "long",
            year: "numeric",
          }).format(new Date(Date.UTC(day.year, day.month - 1, day.day)));
          return (
            <rect
              key={day.key}
              data-kamod-calendar-day=""
              data-key={day.key}
              data-missing={day.missing ? "true" : "false"}
              data-value={day.value ?? ""}
              data-column={day.column}
              data-iso-week={day.isoWeek}
              data-active={focus === index ? "true" : "false"}
              data-label={label}
              x={week * (cell + 1)}
              y={day.column * (cell + 1)}
              width={cell}
              height={cell}
              fill={
                day.missing ? "var(--chart-grid)" : heatmapColor(day.value, min, max, "sequential")
              }
            >
              <title>
                {label}: {day.missing ? "missing" : day.value}
              </title>
            </rect>
          );
        })}
      </Chart>
      <p data-kamod-calendar-status="">
        {days[focus]
          ? `${days[focus].key} ${days[focus].missing ? "missing" : days[focus].value}`
          : ""}
      </p>
      <p data-kamod-calendar-weeks="">{weeks}</p>
    </div>
  );
};
