import { permanentRedirect } from "next/navigation";

/** Keep the established Collection index URL while supporting the plural
 * namespace used by the individual category landings. */
export default function CollectionsIndex() {
  permanentRedirect("/collection");
}
