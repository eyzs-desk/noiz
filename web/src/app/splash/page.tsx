import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

export default function SplashPage() {
  return (
    <main className="bg-grid-cream flex min-h-screen flex-col items-center justify-center px-6 py-6 text-center">
      {/* Speech bubble from frog mascot */}
      <div className="animate-float-slow relative mb-2 rounded-full border-2 border-[#0A0A0A]/10 bg-white px-5 py-2 shadow-clay">
        <p className="font-display text-sm font-bold text-[#0A0A0A] sm:text-base">
          “Noiz sek, ngrungokne...”
        </p>
        <div className="absolute -bottom-2 left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 border-b-2 border-r-2 border-[#0A0A0A]/10 bg-white" />
      </div>

      {/* Headphones Frog Mascot */}
      <img
        src="/assets/frog-listening.png"
        alt="Maskot Kodok NOIZ mendengarkan rapat"
        className="sticker-drop h-40 w-40 object-contain sm:h-44 sm:w-44"
      />

      {/* Big Chunky Black NOIZ Wordmark */}
      <h1 className="mt-2 font-display text-[72px] font-bold leading-none tracking-[-0.04em] text-[#0A0A0A] sm:text-[88px]">
        NOIZ
      </h1>
      <p className="mt-2 max-w-md text-sm font-semibold text-black/65">
        Notulensi rapat offline-first 3 bahasa: Indonesia, Jawa Ngoko, &amp; Jawa Kromo Alus —
        untuk kerja, kuliah, komunitas, UMKM, maupun instansi.
      </p>

      {/* 1024x1024 Clay 3D App Icon Preview */}
      <div className="mt-5 flex items-center gap-4 rounded-3xl border border-black/10 bg-white/90 p-2.5 pr-5 shadow-clay">
        <img
          src="/assets/icon.png"
          alt="Ikon Aplikasi NOIZ"
          className="h-14 w-14 rounded-2xl object-cover shadow-sm"
        />
        <div className="text-left">
          <p className="font-display text-sm font-bold text-[#0A0A0A]">Ikon 3D Clay NOIZ</p>
          <p className="text-[11px] font-medium text-black/55">1024×1024 • Folder + 3 Bubble + Kodok</p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/today"
          className="inline-flex items-center gap-2 rounded-full bg-[#0A0A0A] px-6 py-3 text-sm font-extrabold text-white shadow-clay transition hover:scale-105"
        >
          Masuk Today <ArrowRight className="h-4 w-4 text-[#FFE66D]" />
        </Link>
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-white px-6 py-3 text-sm font-extrabold text-[#0A0A0A] shadow-sm transition hover:scale-105"
        >
          Buka Saved
        </Link>
      </div>
    </main>
  );
}
