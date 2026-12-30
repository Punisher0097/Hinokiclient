import { features } from "@/lib/features.ts";
import { CheckTabs } from "@/ui/CheckTabs.tsx";
import { Head } from "@/ui/Head.tsx";
export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className="page"><Head title="Check" stage={features.check}>Everything here runs in your browser. Nothing you check is sent anywhere, unless you choose to leave a receipt.</Head><CheckTabs />{children}</div>;
}
