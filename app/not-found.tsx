import Link from "next/link";

export default function GlobalNotFound() {
  return (
    <div className="min-h-screen bg-[#F5F5F8] flex items-center justify-center p-4 font-sans">
      <div className="w-full max-w-md bg-white rounded-[32px] p-8 shadow-xl border border-gray-100 text-center">
        <div className="w-16 h-16 rounded-2xl bg-purple-50 text-[#6C0EAD] font-black text-2xl flex items-center justify-center mx-auto mb-4">
          404
        </div>
        <h1 className="text-2xl font-black text-neutral-900">Page Not Found</h1>
        <p className="text-xs text-neutral-500 mt-2 leading-relaxed">
          The page you&apos;re looking for doesn&apos;t exist or may have moved.
        </p>
        <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
          <Link
            href="/app"
            className="flex-1 py-3 px-4 rounded-2xl bg-[#6C0EAD] hover:bg-[#580B8E] text-white text-xs font-extrabold transition"
          >
            Go to App Home
          </Link>
          <Link
            href="/"
            className="flex-1 py-3 px-4 rounded-2xl bg-gray-100 hover:bg-gray-200 text-neutral-800 text-xs font-extrabold transition"
          >
            Landing Page
          </Link>
        </div>
      </div>
    </div>
  );
}
