import { cn } from "@/lib/utils";

/** Brand mark: Y icon asset + wordmark text (assets have black plate → blend). */
export function LoginBrandMark({
  className,
  size = "md",
}: {
  className?: string;
  size?: "sm" | "md";
}) {
  const icon = size === "sm" ? "size-7" : "size-8";
  const text = size === "sm" ? "text-lg" : "text-xl";
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 select-none", className)}
    >
      <img
        src="/brand/yemata-y.webp"
        alt=""
        aria-hidden
        className={cn(
          icon,
          "object-contain mix-blend-screen drop-shadow-[0_0_12px_rgba(56,189,248,0.55)]",
        )}
      />
      <span
        className={cn(
          "font-extrabold tracking-wide text-white",
          text,
        )}
      >
        YÊMATA
      </span>
    </span>
  );
}

export function LoginPhoneIllustration({
  className,
}: {
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative mx-auto flex h-40 w-40 items-center justify-center",
        className,
      )}
    >
      <div className="absolute size-32 rounded-full bg-[#38BDF8]/25 blur-3xl" />
      <img
        src="/brand/login-phone.webp"
        alt=""
        aria-hidden
        className="relative h-full w-full object-contain mix-blend-screen drop-shadow-[0_0_36px_rgba(56,189,248,0.65)]"
      />
    </div>
  );
}

export function LoginOtpIllustration({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative mx-auto flex h-40 w-40 items-center justify-center",
        className,
      )}
    >
      <div className="absolute size-32 rounded-full bg-[#38BDF8]/25 blur-3xl" />
      <img
        src="/brand/login-otp.webp"
        alt=""
        aria-hidden
        className="relative h-full w-full object-contain mix-blend-screen drop-shadow-[0_0_36px_rgba(56,189,248,0.65)]"
      />
    </div>
  );
}

export function LoginAgeShield({ className }: { className?: string }) {
  return (
    <img
      src="/brand/login-18plus.webp"
      alt="18+"
      className={cn(
        "mx-auto size-14 object-contain mix-blend-screen drop-shadow-[0_0_28px_rgba(56,189,248,0.85)]",
        className,
      )}
    />
  );
}
