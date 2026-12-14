"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck, Inbox } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { qk } from "@/lib/query-keys";
import { docId } from "@/lib/utils";
import { timeAgo } from "@/lib/format";
import { notificationSeverityTone } from "@/lib/labels";
import type { Notification } from "@/lib/types";
import { cn } from "@/lib/utils";

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const queryClient = useQueryClient();

  const unreadQuery = useQuery({
    queryKey: qk.unread,
    queryFn: () => api.get<{ unread: number }>("/notifications/unread-count"),
    refetchInterval: 60_000,
  });

  const listQuery = useQuery({
    queryKey: qk.notifications({ limit: 6, scope: "bell" }),
    queryFn: () => api.getWithMeta<Notification[]>("/notifications?limit=6&page=1"),
    enabled: open,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: qk.notificationsAll });
    queryClient.invalidateQueries({ queryKey: qk.unread });
  };

  const markRead = useMutation({
    mutationFn: (id: string) => api.post<Notification>(`/notifications/${id}/read`),
    onSuccess: invalidate,
  });

  const markAll = useMutation({
    mutationFn: () => api.post<{ updated: number }>("/notifications/read-all"),
    onSuccess: () => {
      toast.success("All notifications marked as read");
      invalidate();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const unread = unreadQuery.data?.unread ?? 0;
  const items = listQuery.data?.data ?? [];

  const handleClick = (notification: Notification) => {
    if (!notification.readAt) markRead.mutate(docId(notification));
    setOpen(false);
    router.push(notification.link ?? "/notifications");
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="relative rounded-lg p-2 text-slate-500 transition-colors hover:bg-ink-100 hover:text-ink-800"
        aria-label="Notifications"
      >
        <Bell className="h-5 w-5" />
        {unread > 0 ? (
          <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-semibold text-white ring-2 ring-white">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} aria-hidden />
          <div className="absolute right-0 z-50 mt-2 w-[22rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-ink-200 bg-white shadow-float">
            <div className="flex items-center justify-between border-b border-ink-100 px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-ink-900">Notifications</p>
                <p className="text-[11px] text-slate-400">{unread} unread</p>
              </div>
              <button
                type="button"
                onClick={() => markAll.mutate()}
                disabled={markAll.isPending || unread === 0}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-brand-700 transition-colors hover:bg-brand-50 disabled:opacity-40"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto">
              {listQuery.isLoading ? (
                <div className="space-y-3 p-4">
                  {Array.from({ length: 3 }).map((_, index) => (
                    <div key={index} className="h-12 animate-pulse rounded-lg bg-ink-100" />
                  ))}
                </div>
              ) : items.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
                  <Inbox className="h-6 w-6 text-slate-300" />
                  <p className="text-sm font-medium text-ink-800">You&apos;re all caught up</p>
                  <p className="text-xs text-slate-400">New alerts and updates will appear here.</p>
                </div>
              ) : (
                <ul className="divide-y divide-ink-100">
                  {items.map((notification) => {
                    const isUnread = !notification.readAt;
                    return (
                      <li key={docId(notification)}>
                        <button
                          type="button"
                          onClick={() => handleClick(notification)}
                          className={cn(
                            "flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-ink-50",
                            isUnread && "bg-brand-50/40",
                          )}
                        >
                          <span
                            className={cn(
                              "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                              notificationSeverityTone(notification.severity) === "danger"
                                ? "bg-rose-500"
                                : notificationSeverityTone(notification.severity) === "warning"
                                  ? "bg-amber-500"
                                  : notificationSeverityTone(notification.severity) === "success"
                                    ? "bg-brand-500"
                                    : "bg-sky-500",
                            )}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-ink-900">
                              {notification.title}
                            </span>
                            <span className="mt-0.5 block line-clamp-2 text-xs text-slate-500">
                              {notification.message}
                            </span>
                            <span className="mt-1 block text-[10px] uppercase tracking-wide text-slate-400">
                              {timeAgo(notification.createdAt)}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                router.push("/notifications");
              }}
              className="block w-full border-t border-ink-100 px-4 py-2.5 text-center text-xs font-semibold text-brand-700 transition-colors hover:bg-brand-50"
            >
              View all notifications
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}
