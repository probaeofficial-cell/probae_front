import { BowlLoader } from "@/components/admin/BowlLoader";

export default function AdminLoading() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-white/95 rounded-tl-3xl">
      <div className="flex flex-col items-center gap-3">
        <BowlLoader className="h-9 w-9 text-[#6A0FAD]" />
        <span className="text-xs font-semibold text-neutral-400 tracking-wide">
          Loading...
        </span>
      </div>
    </div>
  );
}
