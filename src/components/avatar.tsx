type AvatarProps = {
  url: string | null;
  name: string;
  size?: number;
};

/** Round profile photo, or the first letter of the name when there is none. */
export function Avatar({ url, name, size = 40 }: AvatarProps) {
  const style = { width: size, height: size };
  if (url) {
    return (
      // Avatars come from Supabase Storage at any project URL; a plain img
      // avoids configuring image domains per deployment.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt=""
        style={style}
        className="shrink-0 rounded-full border border-line object-cover"
      />
    );
  }
  return (
    <span
      aria-hidden
      style={{ ...style, fontSize: size * 0.42 }}
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-brand-soft font-display font-semibold text-brand-dark"
    >
      {(name.trim()[0] ?? "?").toUpperCase()}
    </span>
  );
}
