import { Shell } from "@/components/shell";
import { SettingsView } from "./settings-view";
import { TABS } from "./tabs";

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const { tab } = await searchParams;
  return <Shell active="/settings" width="wide"><SettingsView start={TABS.find((t) => t === tab) ?? TABS[0]} /></Shell>;
}
