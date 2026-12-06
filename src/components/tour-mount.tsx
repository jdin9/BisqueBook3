import { getCurrentProfile } from "@/lib/profile";
import { Tour } from "@/components/tour";

/** The guided tour, on every page (it shows only while someone is taking it). */
export async function TourMount() {
  const profile = await getCurrentProfile();
  return <Tour signedIn={!!profile} />;
}
