"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Camera } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ApiError, mediaApi, profileApi } from "@/lib/api";
import { DEMO_MEDIA } from "@/lib/demo-media";
import {
  foodsForEdit,
  PROFILE_FOOD_CHIPS,
  type ProfileFoodChipValue,
} from "@/lib/profile-foods";
import { useAuth } from "@/providers/auth-provider";
import {
  SettingsBackButton,
  SettingsScreen,
  SettingsWordmark,
} from "./settings-chrome";

export function ProfileEditView() {
  const router = useRouter();
  const { profile, refreshProfile } = useAuth();
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [displayName, setDisplayName] = React.useState(profile?.displayName ?? "");
  const [favFoods, setFavFoods] = React.useState<ProfileFoodChipValue[]>(
    foodsForEdit(profile?.favFoods ?? []),
  );
  const [avatarPreview, setAvatarPreview] = React.useState(
    profile?.avatarUrl || DEMO_MEDIA.avatars.minhAnh,
  );
  const [avatarUrl, setAvatarUrl] = React.useState<string | null>(
    profile?.avatarUrl ?? null,
  );
  const [uploading, setUploading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName ?? "");
    setFavFoods(foodsForEdit(profile.favFoods ?? []));
    setAvatarPreview(profile.avatarUrl || DEMO_MEDIA.avatars.minhAnh);
    setAvatarUrl(profile.avatarUrl ?? null);
  }, [profile]);

  async function onPickFile(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await mediaApi.upload(file, "avatars");
      setAvatarUrl(uploaded.url);
      setAvatarPreview(uploaded.url);
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : "Không tải được ảnh đại diện",
      );
    } finally {
      setUploading(false);
    }
  }

  async function onSave() {
    const name = displayName.trim();
    if (name.length < 2 || name.length > 80) {
      toast.error("Tên hiển thị cần từ 2 đến 80 ký tự");
      return;
    }
    setSaving(true);
    try {
      await profileApi.update({
        displayName: name,
        favFoods,
        ...(avatarUrl && avatarUrl !== profile?.avatarUrl
          ? { avatarUrl }
          : {}),
      });
      await refreshProfile();
      toast.success("Đã lưu hồ sơ");
      router.replace("/settings");
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : "Không lưu được hồ sơ",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <SettingsScreen>
      <div className="flex items-center gap-2">
        <SettingsBackButton href="/settings" />
        <SettingsWordmark />
      </div>
      <h1 className="mt-6 text-[34px] font-black leading-tight">Sửa hồ sơ</h1>

      <div className="mt-8">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="relative"
          aria-label="Đổi ảnh đại diện"
          disabled={uploading}
        >
          <Avatar className="size-[120px] after:border-0">
            <AvatarImage src={avatarPreview} alt={displayName || "Ảnh đại diện"} />
            <AvatarFallback className="bg-[#122033] text-2xl text-white">
              {(displayName || "B").slice(0, 1)}
            </AvatarFallback>
          </Avatar>
          <span className="absolute right-0 bottom-0 flex size-10 items-center justify-center rounded-full bg-[#1D4ED8] text-white">
            <Camera className="size-5" />
          </span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            void onPickFile(file);
          }}
        />
      </div>

      <div className="mt-8 flex flex-col gap-2">
        <Label htmlFor="display-name" className="text-[15px] text-[#94A3B8]">
          Tên hiển thị
        </Label>
        <Input
          id="display-name"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          maxLength={80}
          className="h-14 rounded-2xl border-0 bg-[#122033] px-4 text-[18px] text-white"
        />
      </div>

      <div className="mt-8 flex flex-col gap-3">
        <Label className="text-[15px] text-[#94A3B8]">Món yêu thích</Label>
        <ToggleGroup
          multiple
          value={favFoods}
          onValueChange={(next) => {
            if (next.length > 5) return;
            setFavFoods(next as ProfileFoodChipValue[]);
          }}
          className="flex flex-wrap justify-start gap-2"
        >
          {PROFILE_FOOD_CHIPS.map((chip) => {
            const active = favFoods.includes(chip.value);
            return (
              <ToggleGroupItem
                key={chip.value}
                value={chip.value}
                className={
                  active
                    ? "h-11 rounded-full border-0 bg-[#2DD4EE] px-5 text-[16px] font-semibold text-black aria-pressed:bg-[#2DD4EE] aria-pressed:text-black"
                    : "h-11 rounded-full border-0 bg-[#122033] px-5 text-[16px] font-semibold text-white hover:bg-[#122033] hover:text-white"
                }
              >
                {chip.label}
              </ToggleGroupItem>
            );
          })}
        </ToggleGroup>
      </div>

      <div className="mt-auto pt-12">
        <Button
          type="button"
          disabled={saving || uploading}
          onClick={() => void onSave()}
          className="h-14 w-full rounded-2xl bg-[#2DD4EE] text-[18px] font-extrabold text-black hover:bg-[#2DD4EE]/90"
        >
          {saving ? "Đang lưu..." : "Lưu"}
        </Button>
      </div>
    </SettingsScreen>
  );
}
