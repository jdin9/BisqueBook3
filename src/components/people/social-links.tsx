import { PLATFORMS, type Socials } from "@/lib/socials";

/** A member's social handles as links: "Instagram @name · TikTok @name". */
export function SocialLinks({ socials, className = "" }: { socials: Socials; className?: string }) {
  const list = PLATFORMS.filter((p) => socials[p.key]);
  if (!list.length) return null;
  return (
    <ul className={`flex flex-wrap gap-x-4 gap-y-1 text-sm ${className}`} data-socials>
      {list.map((p) => {
        const h = socials[p.key]!;
        return (
          <li key={p.key}>
            <a href={p.url(h)} target="_blank" rel="noopener noreferrer nofollow" className="hover:underline" data-social={p.key}>
              <span className="text-muted">{p.label}</span>{" "}
              <span className="font-medium text-brand">{p.key === "facebook" ? h : `@${h}`}</span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
