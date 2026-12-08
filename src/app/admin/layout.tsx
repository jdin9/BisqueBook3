import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isAdmin } from "@/lib/site";
import { pendingReviewCount } from "@/lib/catalog-server";
import { openFeedbackCount, openReportCount } from "@/lib/moderation-server";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  // Non-admins get a plain "not found", so the admin area stays invisible.
  if (!(await isAdmin())) notFound();
  const [pending, reports, feedback] = await Promise.all([pendingReviewCount(), openReportCount(), openFeedbackCount()]);

  return (
    <div className="space-y-6">
      <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line pb-3 text-sm">
        <span className="font-display font-bold text-brand-dark">Admin</span>
        <Link href="/admin" className="text-muted hover:text-foreground">Overview</Link>
        <Link href="/admin/review" className="text-muted hover:text-foreground">
          Review{pending > 0 && <span className="ml-1.5 rounded-full bg-gold px-1.5 py-px text-xs font-semibold text-brand-dark">{pending}</span>}
        </Link>
        <Link href="/admin/reports" className="text-muted hover:text-foreground">
          Reports{reports > 0 && <span className="ml-1.5 rounded-full bg-red-100 px-1.5 py-px text-xs font-semibold text-red-800">{reports}</span>}
        </Link>
        <Link href="/admin/feedback" className="text-muted hover:text-foreground">
          Feedback{feedback > 0 && <span className="ml-1.5 rounded-full bg-gold px-1.5 py-px text-xs font-semibold text-brand-dark">{feedback}</span>}
        </Link>
        <Link href="/admin/socials" className="text-muted hover:text-foreground">Socials</Link>
        <Link href="/admin/wishlist" className="text-muted hover:text-foreground">Most wanted</Link>
        <Link href="/admin/glazes" className="text-muted hover:text-foreground">Glazes</Link>
        <Link href="/admin/clays" className="text-muted hover:text-foreground">Clay bodies</Link>
        <Link href="/admin/clay-colours" className="text-muted hover:text-foreground">Clay colours</Link>
      </nav>
      {children}
    </div>
  );
}
