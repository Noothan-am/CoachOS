"use client";

import React from "react";
import { Paperclip, ExternalLink } from "lucide-react";
import { API_ORIGIN } from "@/lib/api";

function resolveUrl(url?: string): string | undefined {
  if (!url) return undefined;
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("blob:")) {
    return url;
  }
  return `${API_ORIGIN}${url.startsWith("/") ? "" : "/"}${url}`;
}

function getMediaKind(nameOrUrl: string): "image" | "video" | "file" {
  const clean = nameOrUrl.split("?")[0].toLowerCase();
  if (/\.(png|jpe?g|gif|webp|avif|svg)$/.test(clean)) return "image";
  if (/\.(mp4|mov|webm|m4v|ogg)$/.test(clean)) return "video";
  return "file";
}

export function AttachmentPreview({
  label,
  url,
  darkBubble = false,
}: {
  label?: string;
  url?: string;
  darkBubble?: boolean;
}) {
  if (!label && !url) return null;

  const fullUrl = resolveUrl(url);
  const displayName = label || fullUrl?.split("/").pop() || "Attachment";
  const kind = getMediaKind(fullUrl || displayName);

  const pillClass = darkBubble
    ? "bg-white/15 text-white hover:bg-white/25"
    : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50";

  if (fullUrl && kind === "image") {
    return (
      <div className="mt-2 space-y-1.5">
        <a
          href={fullUrl}
          target="_blank"
          rel="noreferrer"
          className="block overflow-hidden rounded-xl border border-black/10 bg-black/5"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={fullUrl}
            alt={displayName}
            className="max-h-56 w-full object-cover hover:opacity-95 transition"
          />
        </a>
        <a
          href={fullUrl}
          target="_blank"
          rel="noreferrer"
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium max-w-full transition ${pillClass}`}
        >
          <Paperclip className="h-3 w-3 shrink-0" />
          <span className="truncate">{displayName}</span>
          <ExternalLink className="h-3 w-3 shrink-0 opacity-70" />
        </a>
      </div>
    );
  }

  if (fullUrl && kind === "video") {
    return (
      <div className="mt-2 space-y-1.5">
        <video
          src={fullUrl}
          controls
          playsInline
          className="max-h-56 w-full rounded-xl bg-black"
        />
        <a
          href={fullUrl}
          target="_blank"
          rel="noreferrer"
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium max-w-full transition ${pillClass}`}
        >
          <Paperclip className="h-3 w-3 shrink-0" />
          <span className="truncate">{displayName}</span>
          <ExternalLink className="h-3 w-3 shrink-0 opacity-70" />
        </a>
      </div>
    );
  }

  if (fullUrl) {
    return (
      <a
        href={fullUrl}
        target="_blank"
        rel="noreferrer"
        className={`mt-2 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium max-w-full transition ${pillClass}`}
      >
        <Paperclip className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{displayName}</span>
        <ExternalLink className="h-3 w-3 shrink-0 opacity-70" />
      </a>
    );
  }

  return (
    <span
      className={`mt-2 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium max-w-full ${pillClass}`}
    >
      <Paperclip className="h-3 w-3 shrink-0" />
      <span className="truncate">{displayName}</span>
    </span>
  );
}
