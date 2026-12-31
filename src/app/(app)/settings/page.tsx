import { Shell } from "@/components/shell";
import { SettingsView } from "./settings-view";
import { tabFrom } from "./tabs";

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const { tab } = await searchParams;
  return <Shell width="wide"><SettingsView start={tabFrom(tab)} /></Shell>;
}
