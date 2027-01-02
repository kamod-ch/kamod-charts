import { ScrollyChargingStory } from "../../docs/components/examples/ScrollyChargingStory";

export const ScrollyFixture = ({ empty = false }: { empty?: boolean }) => (
  <main data-testid="scrolly-fixture">
    <ScrollyChargingStory instanceId="fixture-a" rows={empty ? [] : undefined} />
    <ScrollyChargingStory instanceId="fixture-b" rows={empty ? [] : undefined} />
  </main>
);
