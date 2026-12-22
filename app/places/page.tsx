import { places } from "@/lib/data";
import { PlaceBrowser } from "./PlaceBrowser";

export const metadata = { title: "지명·나라" };

export default function PlacesPage() {
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-bold">
        지명·나라
      </h1>
      <PlaceBrowser groups={places} />
    </div>
  );
}
