"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Bell, CheckCheck, Inbox } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { qk } from "@/lib/query-keys";
import { timeAgo, titleCase } from "@/lib/format";
import { NOTIFICATION_CATEGORY_LABELS, notificationSeverityTone } from "@/lib/labels";
import { docId } from "@/lib/utils";
import type { Notification, NotificationCategory } from "@/lib/types";
import { PageHeader } from "@/components/page-header";
import { ErrorPanel, SectionCard } from "@/components/query-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/field";
import { EmptyState, Skeleton, Switch } from "@/components/ui/misc";
import { Pagination } from "@/components/pagination";

const CATEGORIES = Object.keys(NOTIFICATION_CATEGORY_LABELS) as NotificationCategory[];

export default function NotificationsPage() {
  const queryClient = useQueryClient();
  const [category, setCategory] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);

  const filters = useMemo(
    () => ({
      page,
      limit: 15,
      category: category || undefined,
      unread: unreadOnly ? "true" : undefined,
    }),
    [page, category, unreadOnly],
  );

  const list = useQuery({
    queryKey: qk.notifications(filters),
    queryFn: () => api.getWithMeta<Notification[]>("/notifications", filters),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: qk.notificationsAll });
    queryClient.invalidateQueries({ queryKey: qk.unread });
  };

  const markRead = useMutation({
    mutationFn: (id: string) => api.post<Notification>(`/notifications/${id}/read`),
    onSuccess: invalidate,
    onError: (error: Error) => toast.error(error.message),
  });

  const markAll = useMutation({
    mutationFn: () => api.post<{ updated: number }>("/notifications/read-all"),
    onSuccess: () => {
      toast.success("All notifications marked as read");
      invalidate();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const items = list.data?.data ?? [];
  const unread = Number(list.data?.meta?.unread ?? 0);
  const hasFilters = Boolean(category || unreadOnly);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notifications"
        description="Alerts, maintenance updates, assignments and financing events for your account."
        meta={
          <span className="text-[11px] text-slate-400">
            {unread} unread · {list.data?.meta?.total ?? 0} total
          </span>
        }
        actions={
          <Button
            variant="secondary"
            onClick={() => markAll.mutate()}
            isLoading={markAll.isPending}
            disabled={unread === 0}
            leftIcon={<CheckCheck className="h-4 w-4" />}
          >
            Mark all read
          </Button>
        }
      />

      <div className="flex flex-col gap-3 rounded-xl border border-ink-200 bg-surface p-3 shadow-card sm:flex-row sm:items-end sm:justify-between">
        <Field label="Category" className="w-full sm:w-56" htmlFor="notificationCategory">
          <Select
            id="notificationCategory"
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All categories</option>
            {CATEGORIES.map((value) => (
              <option key={value} value={value}>
                {NOTIFICATION_CATEGORY_LABELS[value]}
              </option>
            ))}
          </Select>
        </Field>
        <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-start">
          <span className="text-xs font-medium text-ink-700">Unread only</span>
          <Switch
            checked={unreadOnly}
            onCheckedChange={(checked) => {
              setUnreadOnly(checked);
              setPage(1);
            }}
            label="Show unread notifications only"
          />
        </div>
      </div>

      <SectionCard title="Inbox" description="Newest notifications first">
        {list.isPending ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-20 w-full" />
            ))}
          </div>
        ) : list.isError ? (
          <ErrorPanel error={list.error} onRetry={() => list.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Inbox className="h-5 w-5" />}
            title={hasFilters ? "No matching notifications" : "You're all caught up"}
            description={
              hasFilters
                ? "Try clearing the category filter or turning off unread-only."
                : "New alerts, maintenance updates and finance events will appear here."
            }
            action={
              hasFilters ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setCategory("");
                    setUnreadOnly(false);
                    setPage(1);
                  }}
                >
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <ul className="divide-y divide-ink-100">
            {items.map((notification) => {
              const id = docId(notification);
              const isUnread = !notification.readAt;
              return (
                <li
                  key={id}
                  className={`flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-start ${
                    isUnread ? "relative" : ""
                  }`}
                >
                  <span
                    className={`mt-1.5 hidden h-2 w-2 shrink-0 rounded-full sm:block ${
                      isUnread ? "bg-brand-500" : "bg-transparent"
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className={`text-sm ${isUnread ? "font-semibold text-ink-900" : "font-medium text-ink-800"}`}>
                        {notification.title}
                      </p>
                      <Badge tone={notificationSeverityTone(notification.severity)} dot>
                        {titleCase(notification.severity)}
                      </Badge>
                      <Badge tone="neutral">{NOTIFICATION_CATEGORY_LABELS[notification.category]}</Badge>
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{notification.message}</p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {timeAgo(notification.createdAt)}
                      {notification.readAt ? " · Read" : " · Unread"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 sm:pt-0.5">
                    {isUnread ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => markRead.mutate(id)}
                        isLoading={markRead.isPending && markRead.variables === id}
                      >
                        Mark read
                      </Button>
                    ) : null}
                    {notification.link ? (
                      <Link
                        href={notification.link}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-brand-700 transition-colors hover:bg-brand-50"
                      >
                        Open
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <div className="mt-3">
          <Pagination meta={list.data?.meta} onPageChange={setPage} />
        </div>
      </SectionCard>

      <div className="flex items-center gap-2 text-[11px] text-slate-400">
        <Bell className="h-3.5 w-3.5" />
        Notifications are delivered in real time over the live connection and also listed here.
      </div>
    </div>
  );
}
