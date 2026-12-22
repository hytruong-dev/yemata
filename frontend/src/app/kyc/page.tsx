"use client";

import { useRouter } from "next/navigation";
import { KycFaceFlow } from "@/components/organisms/kyc-face-flow";

export default function KycPage() {
  const router = useRouter();

  function leave() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    router.replace("/discover");
  }

  return <KycFaceFlow onLater={leave} onSuccess={leave} />;
}
