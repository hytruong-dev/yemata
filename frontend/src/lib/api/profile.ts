import { apiFetch } from "@/lib/api/client";
import type { Gender, UserProfile } from "@/lib/api/types";

export const profileApi = {
  me() {
    return apiFetch<UserProfile>("/profile/me");
  },

  update(body: {
    displayName?: string;
    gender?: Gender;
    jobTitle?: string;
    avatarUrl?: string;
    photos?: string[];
    drinkingCapacity?: string;
    favDrinks?: string[];
    favFoods?: string[];
    styleTags?: string[];
  }) {
    return apiFetch<UserProfile>("/profile/me", {
      method: "PATCH",
      body,
    });
  },

  deleteAccount() {
    return apiFetch<{ message: string }>("/profile/me", {
      method: "DELETE",
    });
  },
};
