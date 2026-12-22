"use client";

import * as React from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  SettingsBackButton,
  SettingsScreen,
  SettingsWordmark,
} from "./settings-chrome";

type PermState = PermissionState | "unsupported" | "unknown";

function labelFor(state: PermState) {
  if (state === "granted") return "Đã cấp";
  if (state === "denied") return "Đã từ chối";
  if (state === "prompt") return "Chưa xin";
  if (state === "unsupported") return "Không hỗ trợ";
  return "Chưa rõ";
}

export function PrivacyPermissionsView() {
  const [location, setLocation] = React.useState<PermState>("unknown");
  const [camera, setCamera] = React.useState<PermState>("unknown");

  React.useEffect(() => {
    async function read() {
      if (!navigator.permissions?.query) {
        setLocation("unsupported");
        setCamera("unsupported");
        return;
      }
      try {
        const geo = await navigator.permissions.query({ name: "geolocation" });
        setLocation(geo.state);
        geo.onchange = () => setLocation(geo.state);
      } catch {
        setLocation("unknown");
      }
      try {
        const cam = await navigator.permissions.query({
          name: "camera" as PermissionName,
        });
        setCamera(cam.state);
        cam.onchange = () => setCamera(cam.state);
      } catch {
        setCamera("unknown");
      }
    }
    void read();
  }, []);

  async function requestLocation() {
    if (!navigator.geolocation) {
      toast.error("Trình duyệt không hỗ trợ vị trí");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      () => {
        setLocation("granted");
        toast.success("Đã cấp quyền vị trí");
      },
      () => {
        setLocation("denied");
        toast.error("Không lấy được quyền vị trí");
      },
    );
  }

  async function requestCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      toast.error("Trình duyệt không hỗ trợ camera");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach((track) => track.stop());
      setCamera("granted");
      toast.success("Đã cấp quyền camera");
    } catch {
      setCamera("denied");
      toast.error("Không lấy được quyền camera");
    }
  }

  return (
    <SettingsScreen>
      <SettingsBackButton href="/settings/privacy" />
      <div className="mt-4">
        <SettingsWordmark />
      </div>
      <h1 className="mt-4 text-[34px] font-black leading-tight">Quản lý quyền</h1>

      <div className="mt-8 flex flex-col gap-6">
        <div className="flex flex-col gap-3 rounded-2xl bg-[#122033] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[17px] font-medium">Vị trí</span>
            <span className="text-[15px] text-[#94A3B8]">{labelFor(location)}</span>
          </div>
          <Button
            type="button"
            onClick={() => void requestLocation()}
            className="h-12 rounded-2xl bg-[#2DD4EE] text-[16px] font-bold text-black hover:bg-[#2DD4EE]/90"
          >
            Xin quyền vị trí
          </Button>
        </div>
        <div className="flex flex-col gap-3 rounded-2xl bg-[#122033] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[17px] font-medium">Camera</span>
            <span className="text-[15px] text-[#94A3B8]">{labelFor(camera)}</span>
          </div>
          <Button
            type="button"
            onClick={() => void requestCamera()}
            className="h-12 rounded-2xl bg-[#2DD4EE] text-[16px] font-bold text-black hover:bg-[#2DD4EE]/90"
          >
            Xin quyền camera
          </Button>
        </div>
      </div>
    </SettingsScreen>
  );
}
