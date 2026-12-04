import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isAdmin } from "@/lib/site";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  // Non-admins get a plain "not found", so the admin area stays invisible.
  if (!(await isAdmin())) notFound();

  return (
    <div className="space-y-6">
      <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line pb-3 text-sm">
        <span className="font-display font-bold text-brand-dark">Admin</span>
        <Link href="/admin" className="text-muted hover:text-foreground">Overview</Link>
        <Link href="/admin/glazes" className="text-muted hover:text-foreground">Glazes</Link>
        <Link href="/admin/clays" className="text-muted hover:text-foreground">Clay bodies</Link>
      </nav>
      {children}
    </div>
  );
}
