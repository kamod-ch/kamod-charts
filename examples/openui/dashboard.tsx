// Host application example. Install @kamod-ch/openui, @openuidev/react-lang and zod
// in the host, and follow that package's Preact compatibility setup.
import { OpenUIChartHost } from "@kamod-ch/charts/openui";
import type { DashboardDatasets } from "@kamod-ch/charts/dashboard";
import { createKamodOpenUILibrary, KamodOpenUIRenderer } from "@kamod-ch/openui";
import { defineComponent } from "@openuidev/react-lang";
import { z } from "zod";

export function createChartLibrary(
  datasets: DashboardDatasets,
  allowedDatasetIds: readonly string[],
) {
  const ChartDashboard = defineComponent({
    name: "ChartDashboard",
    description:
      "Render one validated Kamod Chart Spec or Dashboard Spec JSON document. Only host-approved dataset IDs.",
    props: z.object({ document: z.string().max(65_536) }),
    component: ({ props }: { props: { document: string } }) => (
      <OpenUIChartHost
        document={props.document}
        datasets={datasets}
        allowedDatasetIds={allowedDatasetIds}
      />
    ),
  });
  return createKamodOpenUILibrary({ extend: [ChartDashboard], root: "ChartDashboard" });
}

export function DashboardFromOpenUI({
  content,
  library,
}: {
  content: string;
  library: ReturnType<typeof createChartLibrary>;
}) {
  return <KamodOpenUIRenderer content={content} library={library} />;
}
