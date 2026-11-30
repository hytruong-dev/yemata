"use client";

import * as React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

const DRINKS = ["Craft Beer", "Cocktail", "Whisky", "Soju"];
const TOLERANCES = ["1-2 ly", "3-5 ly", "6+ ly"];
const VIBES = ["Chill nhẹ", "Deep Talk", "Kết bạn mới"];

export function DrinkerProfileCard() {
  const [drinks, setDrinks] = React.useState<string[]>(["Craft Beer", "Cocktail"]);
  const [tolerance, setTolerance] = React.useState("3-5 ly");
  const [vibes, setVibes] = React.useState<string[]>(["Chill nhẹ", "Kết bạn mới"]);
  const [budget, setBudget] = React.useState([350]);

  return (
    <Card className="border-[#1E3A5F] bg-[#0F1D36]">
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-bold text-[#F8FAFC]">
          Hồ sơ Thần Cồn
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-[#94A3B8]">
            Đồ uống yêu thích
          </span>
          <ToggleGroup
            multiple
            value={drinks}
            onValueChange={setDrinks}
            className="flex flex-wrap justify-start gap-2"
          >
            {DRINKS.map((drink) => (
              <ToggleGroupItem
                key={drink}
                value={drink}
                className="rounded-full border border-[#1E3A5F] bg-[#071124]/80 px-3.5 py-1.5 text-xs font-medium text-[#CBD5E1] data-[state=on]:border-[#38BDF8]/50 data-[state=on]:bg-[#2563EB] data-[state=on]:text-[#F8FAFC]"
              >
                {drink}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-[#94A3B8]">
            Tửu lượng (Đô)
          </span>
          <ToggleGroup
            value={[tolerance]}
            onValueChange={(v) => v[0] && setTolerance(v[0])}
            className="grid w-full grid-cols-3 gap-2 rounded-xl border border-[#1E3A5F] bg-[#071124]/80 p-1"
          >
            {TOLERANCES.map((item) => (
              <ToggleGroupItem
                key={item}
                value={item}
                className="rounded-lg text-xs font-medium text-[#94A3B8] data-[state=on]:bg-[#2563EB] data-[state=on]:text-[#F8FAFC]"
              >
                {item}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-[#94A3B8]">Vibe</span>
          <ToggleGroup
            multiple
            value={vibes}
            onValueChange={setVibes}
            className="flex flex-wrap justify-start gap-2"
          >
            {VIBES.map((vibe) => (
              <ToggleGroupItem
                key={vibe}
                value={vibe}
                className="rounded-full border border-[#1E3A5F] bg-[#071124]/80 px-3.5 py-1.5 text-xs font-medium text-[#CBD5E1] data-[state=on]:border-[#38BDF8]/50 data-[state=on]:bg-[#2563EB] data-[state=on]:text-[#F8FAFC]"
              >
                {vibe}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>

        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#94A3B8]">Ngân sách</span>
            <span className="font-semibold text-[#38BDF8]">
              200k – {budget[0]}k VNĐ
            </span>
          </div>
          <Slider
            value={budget}
            onValueChange={(v) => setBudget(Array.isArray(v) ? [...v] : [v])}
            min={200}
            max={1000}
            step={50}
            className="py-1"
          />
        </div>
      </CardContent>
    </Card>
  );
}

