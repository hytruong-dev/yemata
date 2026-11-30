import { Car } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export function RideHomeCard() {
  return (
    <Card className="border-[#1E3A5F] bg-[#0F1D36]">
      <CardContent className="flex flex-col gap-3 p-4">
        <div className="flex items-center gap-2.5">
          <Car className="size-5 text-[#38BDF8]" />
          <div className="flex flex-col">
            <span className="text-sm font-bold text-[#F8FAFC]">
              Đặt xe về nhà
            </span>
            <span className="text-[11px] text-[#94A3B8]">
              Chọn ứng dụng gọi xe phù hợp
            </span>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          <Button
            type="button"
            className="h-11 rounded-xl bg-[#00B14F] font-extrabold text-white hover:bg-[#009944]"
          >
            Grab
          </Button>
          <Button
            type="button"
            className="h-11 rounded-xl bg-[#0057FF] font-extrabold text-white hover:bg-[#0046CC]"
          >
            Xanh SM
          </Button>
          <Button
            type="button"
            className="h-11 rounded-xl bg-[#FFC400] font-extrabold text-[#071124] hover:bg-[#E5B000]"
          >
            be
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
