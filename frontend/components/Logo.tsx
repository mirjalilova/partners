/* Brand lockup is white/silver on a dark field. On light surfaces we set it on a dark
   badge for contrast; on already-dark surfaces (light=true) we show it directly.
   imgClassName overrides the image height (default h-6 in a badge, h-7 bare). */
export default function Logo({ light = false, imgClassName }: { light?: boolean; imgClassName?: string }) {
  const cls = `${imgClassName || (light ? "h-7" : "h-6")} w-auto select-none`;
  if (light) {
    return <img src="/partners-logo.png" alt="Partners" className={cls} />;
  }
  return (
    <span className="inline-flex items-center rounded-xl bg-[#0a0a0a] px-3 py-1.5 shadow-sm ring-1 ring-black/5">
      <img src="/partners-logo.png" alt="Partners" className={cls} />
    </span>
  );
}
