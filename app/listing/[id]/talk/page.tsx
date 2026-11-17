import type { Metadata, ResolvingMetadata } from "next";
import { WorkSection } from "../WorkSections";
import { sectionTitle } from "../sections";

export function generateMetadata(_: unknown, parent: ResolvingMetadata): Promise<Metadata> {
  return sectionTitle("talk", parent);
}

export default function TalkPage() {
  return <WorkSection kind="talk" />;
}
