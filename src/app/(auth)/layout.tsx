import Link from "next/link";
import { MolarLogo } from "@/components/landing/MolarLogo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-full flex flex-col bg-page">
      <header className="py-6 px-4 sm:px-6 lg:px-8">
        <div className="max-w-md mx-auto flex justify-center">
          <Link href="/" className="flex items-center gap-2 group">
            <MolarLogo className="w-8 h-8" />
            <span className="font-heading text-xl font-bold text-txt group-hover:text-brand-soft-text transition-colors">
              Molar
            </span>
          </Link>
        </div>
      </header>
      <div className="flex-1 flex flex-col justify-center pb-16 px-4 sm:px-6 lg:px-8">
        {children}
      </div>
    </div>
  );
}
