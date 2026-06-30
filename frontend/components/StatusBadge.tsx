"use client";
import { useI18n } from "@/lib/i18n";

import { IconCheck, IconCheckCircle, IconClock, IconEye, IconSignature } from "./icons";

// Monochrome — progression conveyed by shade (light = early, solid dark = completed).
const MAP: Record<string, { cls: string; Icon: any }> = {
  draft: { cls: "bg-slate-100 text-slate-500", Icon: IconClock },
  sent: { cls: "bg-slate-100 text-slate-700", Icon: IconLinkDot },
  viewed: { cls: "bg-slate-200 text-slate-700", Icon: IconEye },
  client_signed: { cls: "bg-slate-300 text-slate-800", Icon: IconSignature },
  owner_confirmed: { cls: "bg-slate-700 text-white", Icon: IconCheck },
  completed: { cls: "bg-slate-900 text-white", Icon: IconCheckCircle },
  revoked: { cls: "bg-slate-100 text-slate-400 line-through", Icon: IconClock },
};

function IconLinkDot(p: any) {
  return <span {...p} className="block h-2 w-2 rounded-full bg-current" />;
}

export default function StatusBadge({ status }: { status: string }) {
  const { t } = useI18n();
  const s = MAP[status] || { cls: "bg-slate-100 text-slate-600", Icon: IconClock };
  const { Icon } = s;
  const label = MAP[status] ? t(`client.status.${status}`) : status;
  return (
    <span className={`badge ${s.cls}`}>
      <Icon width={13} height={13} />
      {label}
    </span>
  );
}
