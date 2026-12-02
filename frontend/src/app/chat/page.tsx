"use client";

import { Suspense } from "react";
import { ChatVietQrView } from "@/components/organisms";
import { AppShell } from "@/components/templates";

export default function ChatPage() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <div className="p-6 text-sm text-[#94A3B8]">Đang tải chat...</div>
        }
      >
        <ChatVietQrView />
      </Suspense>
    </AppShell>
  );
}
