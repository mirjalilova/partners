import { IconCheck, IconCheckCircle, IconClock, IconEye, IconSignature } from "./icons";

const MAP: Record<string, { label: string; cls: string; Icon: any }> = {
  draft: { label: "Qoralama", cls: "bg-slate-100 text-slate-600", Icon: IconClock },
  sent: { label: "Yuborilgan", cls: "bg-blue-50 text-blue-700", Icon: IconLinkDot },
  viewed: { label: "Ochilgan", cls: "bg-amber-50 text-amber-700", Icon: IconEye },
  client_signed: { label: "Mijoz imzoladi", cls: "bg-violet-50 text-violet-700", Icon: IconSignature },
  owner_confirmed: { label: "Tasdiqlandi", cls: "bg-teal-50 text-teal-700", Icon: IconCheck },
  completed: { label: "Tasdiqlandi (ACTIVE)", cls: "bg-emerald-50 text-emerald-700", Icon: IconCheckCircle },
  revoked: { label: "Bekor qilingan", cls: "bg-red-50 text-red-600", Icon: IconClock },
};

function IconLinkDot(p: any) {
  return <span {...p} className="block h-2 w-2 rounded-full bg-current" />;
}

export default function StatusBadge({ status }: { status: string }) {
  const s = MAP[status] || { label: status, cls: "bg-slate-100 text-slate-600", Icon: IconClock };
  const { Icon } = s;
  return (
    <span className={`badge ${s.cls}`}>
      <Icon width={13} height={13} />
      {s.label}
    </span>
  );
}
