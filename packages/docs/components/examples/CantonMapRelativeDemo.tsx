import { CantonMap } from "@kamod-ch/charts/map";
import fixture from "../../data/canton-map.json";

export const CantonMapRelativeDemo = () => (
  <div data-canton-map-relative-demo="">
    <p>Fiktive Quoten. Der Landeswert ist 160 / 350, nicht das Mittel der drei Kantonsquoten.</p>
    <CantonMap
      data={fixture.relative}
      valueKind="relative"
      referenceLabel="Ladepunkte je dokumentierte Basis"
      title="Fiktive Quoten"
    />
  </div>
);
