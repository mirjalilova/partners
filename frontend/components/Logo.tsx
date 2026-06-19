import { IconScale } from "./icons";

export default function Logo({ light = false }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span
        className={`flex h-9 w-9 items-center justify-center rounded-xl ${
          light ? "bg-white/10 text-white" : "bg-brand text-white"
        }`}
      >
        <IconScale width={20} height={20} />
      </span>
      <span className={`text-lg font-extrabold tracking-tight ${light ? "text-white" : "text-brand-900"}`}>
        Contract<span className="text-accent">Flow</span>
      </span>
    </div>
  );
}
