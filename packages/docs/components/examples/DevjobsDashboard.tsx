import { Button } from "@kamod-ch/ui";
import { useMemo, useState } from "preact/hooks";
import { ComposedChart, BarChart } from "@kamod-ch/charts";

type Day = { day: string; calls: number; applications: number };

type Week = {
  id: string;
  label: string;
  team: string;
  calls: number;
  applications: number;
  days: Day[];
};

const split = (total: number, parts: number): number[] => {
  const base = Math.floor(total / parts);
  const values = Array.from({ length: parts }, () => base);
  values[0] = (values[0] ?? 0) + (total - base * parts);
  return values;
};

const week = (
  id: string,
  label: string,
  team: string,
  calls: number,
  applications: number,
): Week => {
  const callDays = split(calls, 7);
  const applicationDays = split(applications, 7);
  return {
    id,
    label,
    team,
    calls,
    applications,
    days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day, index) => ({
      day,
      calls: callDays[index] ?? 0,
      applications: applicationDays[index] ?? 0,
    })),
  };
};

const weeks: Week[] = [
  week("kw48", "KW 48", "Platform", 1200, 48),
  week("kw49", "KW 49", "Platform", 1500, 75),
  week("kw50", "KW 50", "Design", 1800, 81),
  week("kw51", "KW 51", "Design", 0, 0),
];

const rate = (calls: number, applications: number): number | null =>
  calls === 0 ? null : applications / calls;

const percent = new Intl.NumberFormat("de-DE", {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

const count = new Intl.NumberFormat("de-DE");

export const DevjobsDashboard = () => {
  const [team, setTeam] = useState("all");
  const [selected, setSelected] = useState<string | null>("kw50");
  const visible = weeks.filter((entry) => team === "all" || entry.team === team);
  const selectedWeek = visible.find((entry) => entry.id === selected) ?? null;
  const totals = visible.reduce(
    (sum, entry) => ({
      calls: sum.calls + entry.calls,
      applications: sum.applications + entry.applications,
    }),
    { calls: 0, applications: 0 },
  );
  const overall = rate(totals.calls, totals.applications);
  const rows = useMemo(
    () =>
      visible.map((entry) => ({
        ...entry,
        rate: rate(entry.calls, entry.applications),
      })),
    [visible],
  );

  const exportCsv = () => {
    const lines = [
      "week,calls,applications,rate",
      ...rows.map(
        (entry) => `${entry.label},${entry.calls},${entry.applications},${entry.rate ?? ""}`,
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "devjobs.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div data-devjobs-dashboard="" class="not-prose space-y-4">
      <div class="flex flex-wrap gap-2">
        <label>
          Team
          <select
            value={team}
            onChange={(event) => setTeam((event.currentTarget as HTMLSelectElement).value)}
          >
            <option value="all">All</option>
            <option value="Platform">Platform</option>
            <option value="Design">Design</option>
          </select>
        </label>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setTeam("all");
            setSelected("kw50");
          }}
        >
          Reset
        </Button>
        <Button type="button" onClick={exportCsv}>
          Export CSV
        </Button>
      </div>
      <p data-devjobs-overall="">
        Overall rate {overall == null ? "undefined" : percent.format(overall)} from{" "}
        {count.format(totals.applications)} applications and {count.format(totals.calls)} calls.
      </p>
      <ComposedChart
        data={rows}
        xKey="label"
        width={720}
        height={320}
        format={{ locale: "de-DE" }}
        yAxes={[
          { id: "calls", orientation: "left", unit: "calls" },
          {
            id: "rate",
            orientation: "right",
            format: { locale: "de-DE", number: { style: "percent", maximumFractionDigits: 1 } },
          },
        ]}
        series={[
          { type: "bar", key: "calls", id: "calls", label: "Calls", yAxisId: "calls" },
          { type: "line", key: "rate", id: "rate", label: "Rate", yAxisId: "rate" },
        ]}
        tooltip={{
          render: (context) => {
            const row = rows[context.index];
            return (
              <div>
                {row?.label}: {count.format(row?.calls ?? 0)} calls,{" "}
                {count.format(row?.applications ?? 0)} applications,{" "}
                {row?.rate == null ? "–" : percent.format(row.rate)}
              </div>
            );
          },
        }}
        onActiveChange={(selection) => {
          const row = selection.activeIndex == null ? null : rows[selection.activeIndex];
          setSelected(row?.id ?? null);
        }}
        showLegend
        title="Weekly recruiting"
      />
      <div class="flex gap-2">
        {visible.map((entry) => (
          <Button
            key={entry.id}
            type="button"
            variant={selected === entry.id ? "default" : "outline"}
            onClick={() => setSelected(entry.id)}
          >
            {entry.label}
          </Button>
        ))}
      </div>
      {selectedWeek ? (
        <section>
          <h3 data-devjobs-days="">{selectedWeek.label} days</h3>
          <BarChart
            data={selectedWeek.days}
            xKey="day"
            series={[{ key: "calls", id: "calls", label: "Calls" }]}
            width={720}
            height={220}
            title={`${selectedWeek.label} days`}
          />
        </section>
      ) : null}
      <table data-devjobs-table="">
        <caption>Weekly calls and applications</caption>
        <thead>
          <tr>
            <th>Week</th>
            <th>Calls</th>
            <th>Applications</th>
            <th>Rate</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((entry) => (
            <tr key={entry.id} data-week={entry.id}>
              <td>{entry.label}</td>
              <td>{count.format(entry.calls)}</td>
              <td>{count.format(entry.applications)}</td>
              <td>{entry.rate == null ? "–" : percent.format(entry.rate)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
