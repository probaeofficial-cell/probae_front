import Link from "next/link";
import { AlertOctagon, ArrowLeft } from "lucide-react";

export default function AdminNotFoundPage() {
  return (
    <div className="flex flex-col flex-1 h-full bg-[#E6E6E6]">
      <div className="h-full rounded-tl-3xl shadow-[0_0_15px_rgba(0,0,0,0.05)] flex flex-col bg-white p-6 sm:p-8 overflow-hidden">
        <div className="flex-1 flex flex-col items-center justify-center max-w-md mx-auto text-center py-12">
          <div className="w-20 h-20 rounded-3xl bg-violet-50 border border-violet-100 flex items-center justify-center text-[#6A0FAD] mb-6 shadow-sm">
            <AlertOctagon className="w-10 h-10" />
          </div>
          <h1 className="text-3xl font-extrabold text-neutral-800 tracking-tight">
            404 - Page Not Found
          </h1>
          <p className="text-neutral-500 text-sm mt-3 leading-relaxed">
            The admin page you are looking for does not exist. Please check the URL or return to the dashboard.
          </p>
          <Link
            href="/admin/dashboard"
            className="mt-8 inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#6A0FAD] hover:bg-[#580B8E] text-white font-semibold text-sm transition-colors shadow-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
