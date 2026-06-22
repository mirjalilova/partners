"use client";
import { useI18n } from "@/lib/i18n";

import { IconCheck, IconCheckCircle, IconClock, IconEye, IconSignature } from "./icons";

const MAP: Record<string, { cls: string; Icon: any }> = {
  draft: { cls: "bg-slate-100 text-slate-600", Icon: IconClock },
  sent: { cls: "bg-blue-50 text-blue-700", Icon: IconLinkDot },
  viewed: { cls: "bg-amber-50 text-amber-700", Icon: IconEye },
  client_signed: { cls: "bg-violet-50 text-violet-700", Icon: IconSignature },
  owner_confirmed: { cls: "bg-teal-50 text-teal-700", Icon: IconCheck },
  completed: { cls: "bg-emerald-50 text-emerald-700", Icon: IconCheckCircle },
  revoked: { cls: "bg-red-50 text-red-600", Icon: IconClock },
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
