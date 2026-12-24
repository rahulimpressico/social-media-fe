import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { Bell } from "lucide-react";
import { Link } from "react-router-dom";
import { Popover } from "../../components/ui";
import { api } from "../../services/api";
import { useCurrentWorkspace } from "../workspace/hooks";

type Data = { unread: number; items: { id: string; text: string; href: string; read: boolean; created_at: string }[] };

export function NotificationsBell({ btn }: { btn: string }) {
  const { ws } = useCurrentWorkspace();
  const qc = useQueryClient();
  const key = ["notifications", ws?.id];
  const q = useQuery({ queryKey: key, queryFn: () => api<Data>(`/workspaces/${ws!.id}/notifications`), enabled: !!ws, refetchInterval: 60_000 });
  const read = useMutation({ mutationFn: () => api(`/workspaces/${ws!.id}/notifications/read`, { method: "POST" }), onSuccess: () => qc.invalidateQueries({ queryKey: key }) });
  const n = q.data?.unread ?? 0;
  return (
    <Popover align="right" trigger={({ toggle }) => (
      <button onClick={toggle} aria-label={n ? `Notifications, ${n} unread` : "Notifications"} className={clsx(btn, "relative")}>
        <Bell className="size-[18px]" aria-hidden />{n > 0 && <span aria-hidden className="absolute right-1.5 top-1.5 grid min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] font-bold leading-4 text-white">{n > 9 ? "9+" : n}</span>}
      </button>)}>
      {(close) => (
        <div className="w-80 max-w-[85vw]">
          <div className="flex items-center justify-between px-3 py-2"><h2 className="text-sm font-semibold">Notifications</h2>{n > 0 && <button type="button" onClick={() => read.mutate()} className="text-xs font-medium text-accent-ink">Mark all read</button>}</div>
          {q.data?.items.length ? <ul className="max-h-80 overflow-y-auto">{q.data.items.map((i) => (
            <li key={i.id}><Link to={i.href || "#"} onClick={close} className={clsx("block px-3 py-2.5 text-sm hover:bg-surface-soft", !i.read && "font-medium")}>{!i.read && <span aria-hidden className="mr-2 inline-block size-2 rounded-full bg-accent" />}{i.text}
              <span className="block text-xs font-normal text-ink-2">{new Date(i.created_at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span></Link></li>))}</ul>
            : <p className="px-3 py-4 text-sm text-ink-2">No notifications yet.</p>}
        </div>)}
    </Popover>
  );
}
