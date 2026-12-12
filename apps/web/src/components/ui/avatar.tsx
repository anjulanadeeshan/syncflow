import { cn } from "@/lib/ui/cn";

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function Avatar({
  name,
  title,
  className,
}: {
  name: string;
  title?: string;
  className?: string;
}) {
  return (
    <span
      title={title ?? name}
      aria-label={name}
      className={cn(
        "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line-strong bg-elevated text-[10px] font-semibold text-secondary",
        className,
      )}
    >
      {initials(name) || "?"}
    </span>
  );
}

export function AvatarGroup({ users }: { users: Array<{ id: string; name: string; email?: string }> }) {
  if (users.length === 0) return <span className="text-xs text-muted">Unassigned</span>;
  return (
    <span className="flex -space-x-1.5">
      {users.slice(0, 3).map((user) => (
        <Avatar key={user.id} name={user.name} title={user.email ?? user.name} />
      ))}
      {users.length > 3 ? (
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-line-strong bg-elevated text-[10px] text-secondary">
          +{users.length - 3}
        </span>
      ) : null}
    </span>
  );
}
