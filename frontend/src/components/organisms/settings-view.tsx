"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiError, profileApi } from "@/lib/api";
import { useAuth } from "@/providers/auth-provider";

export function SettingsView() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [confirmOpen, setConfirmOpen] = React.useState(false);

  const deleteMutation = useMutation({
    mutationFn: () => profileApi.deleteAccount(),
    onSuccess: async () => {
      toast.success("Tài khoản đã được xóa");
      setConfirmOpen(false);
      await logout();
      router.replace("/login");
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Không xóa được tài khoản",
      );
    },
  });

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-4 px-4 py-5 lg:px-8">
      <h1 className="text-2xl font-black tracking-tight text-[#F8FAFC]">
        Cài đặt
      </h1>

      <Card className="yemata-glass rounded-2xl border-0">
        <CardHeader>
          <CardTitle className="text-base font-bold text-[#F8FAFC]">
            Tài khoản
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm text-[#94A3B8]">
          <p>
            Đang đăng nhập:{" "}
            <span className="font-semibold text-[#F8FAFC]">
              {user?.displayName || "Bạn"}
            </span>
          </p>
          <Button
            type="button"
            variant="destructive"
            onClick={() => setConfirmOpen(true)}
            className="w-full sm:w-auto"
          >
            Xóa tài khoản
          </Button>
        </CardContent>
      </Card>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="border-[#1E3A6E] bg-[#0C1A36] text-[#F8FAFC]">
          <DialogHeader>
            <DialogTitle>Xóa tài khoản?</DialogTitle>
            <DialogDescription className="text-[#94A3B8]">
              Thao tác này không hoàn tác. Toàn bộ hồ sơ và dữ liệu liên quan sẽ
              bị xóa theo chính sách quyền riêng tư của ZôMate.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmOpen(false)}
              className="border-[#1E3A6E] bg-transparent text-[#CBD5E1]"
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate()}
            >
              {deleteMutation.isPending ? "Đang xóa..." : "Xác nhận xóa"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
