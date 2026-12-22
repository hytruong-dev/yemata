import { redirect } from "next/navigation";

export default function RadarPage() {
  redirect("/discover?view=map");
}
