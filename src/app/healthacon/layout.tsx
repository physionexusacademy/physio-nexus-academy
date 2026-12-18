import { RvLangProvider } from "@/components/rehabverse/useLang";
import "../rehabverse/rehabverse.css";
import "./healthacon.css";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <RvLangProvider><div className="rv-root hc-root">{children}</div></RvLangProvider>;
}
