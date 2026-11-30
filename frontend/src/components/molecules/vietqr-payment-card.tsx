import { Copy, QrCode, Users, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export function VietQrPaymentCard({
  totalBill = "1.600.000 VNĐ",
  perPerson = "400.000 VNĐ (4 người)",
  bankInfo = "MB Bank • 0901234567",
  transferNote = "ND: ZOMATE KEO84",
}: {
  totalBill?: string;
  perPerson?: string;
  bankInfo?: string;
  transferNote?: string;
}) {
  return (
    <div className="flex flex-col gap-4">
      {/* Total Bill Card matching 06-mobile-vietqr-split.png */}
      <Card className="border-[#2563EB]/50 bg-gradient-to-r from-[#0F1D36] to-[#13284D]">
        <CardContent className="flex items-center gap-4 p-4">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[#2563EB]/25 text-[#38BDF8]">
            <Wallet className="size-6" />
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-[#94A3B8]">Tổng bill:</span>
            <span className="text-xl font-extrabold text-[#F8FAFC]">
              {totalBill}
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#38BDF8]">
              <Users className="size-3.5" />
              Mỗi người: {perPerson}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* VietQR Card */}
      <Card className="border-[#2563EB]/50 bg-gradient-to-b from-[#0E2044] to-[#0A152B]">
        <CardContent className="flex flex-col items-center gap-3 p-5">
          <div className="text-sm font-extrabold tracking-wider text-[#F8FAFC]">
            <span className="text-red-500">V</span>IETQR
          </div>
          <div className="flex size-44 items-center justify-center rounded-2xl bg-white p-3 shadow-[0_0_24px_rgba(56,189,248,0.2)]">
            <QrCode className="size-36 text-[#071124]" strokeWidth={1.5} />
          </div>
          <div className="w-full rounded-xl border border-[#1E3A5F] bg-[#071124]/70 px-3 py-2 text-center">
            <div className="text-xs font-bold text-[#F8FAFC]">{bankInfo}</div>
            <div className="text-[11px] text-[#94A3B8]">{transferNote}</div>
          </div>
          <Button
            type="button"
            className="h-11 w-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#38BDF8] text-xs font-bold text-[#F8FAFC]"
          >
            <Copy className="size-4" />
            <span>Lưu mã QR</span>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
