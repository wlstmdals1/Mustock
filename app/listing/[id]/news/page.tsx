import type { Metadata, ResolvingMetadata } from "next";
import { WorkSection } from "../WorkSections";
import { sectionTitle } from "../sections";

export function generateMetadata(_: unknown, parent: ResolvingMetadata): Promise<Metadata> {
  return sectionTitle("news", parent);
}

export default function NewsPage() {
  return <WorkSection kind="news" />;
}
