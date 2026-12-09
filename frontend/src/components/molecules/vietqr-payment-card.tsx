import { Copy, Users, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { VietQrMatrixSvg } from "@/components/atoms";

export function VietQrPaymentCard({
  totalBill = "1.600.000 VNĐ",
  perPerson = "400.000 VNĐ (4 người)",
  bankInfo = "MB Bank • 0901234567",
  transferNote = "ND: ZOMATE KEO84",
  qrImageUrl,
  onCreateBill,
  creating = false,
}: {
  totalBill?: string;
  perPerson?: string;
  bankInfo?: string;
  transferNote?: string;
  qrImageUrl?: string;
  onCreateBill?: () => void;
  creating?: boolean;
}) {
  return (
    <div className="flex flex-col gap-4">
      {/* Total Bill Card matching 06-mobile-vietqr-split.png */}
      <Card className="yemata-neon-card rounded-2xl border-0">
        <CardContent className="flex items-center gap-4 p-4">
          <div className="flex size-13 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#38BDF8] to-[#2563EB] text-white shadow-[0_0_18px_rgba(56,189,248,0.45)]">
            <Wallet className="size-7" />
          </div>
          <div className="h-10 w-px bg-[#38BDF8]/30" />
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-[#CBD5E1]">Tổng bill:</span>
            <span className="text-2xl font-black tracking-tight text-[#F8FAFC]">
              {totalBill}
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#38BDF8]">
              <Users className="size-3.5" />
              Mỗi người: {perPerson}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* VietQR Card */}
      <Card className="yemata-neon-card rounded-2xl border-0">
        <CardContent className="flex flex-col items-center gap-3.5 p-5">
          <div className="text-base font-black tracking-widest text-[#F8FAFC]">
            <span className="text-red-500">V</span>IETQR
          </div>
          <div className="rounded-2xl shadow-[0_0_30px_rgba(56,189,248,0.3)]">
            {qrImageUrl ? (
              <img
                src={qrImageUrl}
                alt="VietQR"
                className="size-44 rounded-xl bg-white object-contain p-2"
              />
            ) : (
              <VietQrMatrixSvg className="size-44" />
            )}
          </div>
          <div className="w-full rounded-xl border border-[#1E3A6E] bg-[#071124]/80 px-3 py-2.5 text-center">
            <div className="text-xs font-extrabold text-[#F8FAFC]">
              ★ {bankInfo}
            </div>
            <div className="text-[11px] font-medium text-[#CBD5E1]">
              {transferNote}
            </div>
          </div>
          <Button
            type="button"
            disabled={creating}
            onClick={onCreateBill}
            className="yemata-cta h-11 w-full rounded-full text-sm font-bold text-[#F8FAFC]"
          >
            <Copy className="size-4" />
            <span>
              {creating
                ? "Đang tạo..."
                : qrImageUrl
                  ? "Tạo lại mã QR"
                  : "Tạo mã QR chia bill"}
            </span>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
