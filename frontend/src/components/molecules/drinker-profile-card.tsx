"use client";

import * as React from "react";
import { Check, Martini } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

const DRINKS = ["Craft Beer", "Cocktail", "Whisky", "Soju"];
const TOLERANCES = ["1-2 ly", "3-5 ly", "6+ ly"];
const VIBES = ["Chill nhẹ", "Deep Talk", "Kết bạn mới"];

export function DrinkerProfileCard() {
  const [drinks, setDrinks] = React.useState<string[]>(["Craft Beer", "Cocktail"]);
  const [tolerance, setTolerance] = React.useState("3-5 ly");
  const [vibes, setVibes] = React.useState<string[]>(["Chill nhẹ", "Kết bạn mới"]);
  const [budget, setBudget] = React.useState<number[]>([200, 500]);

  return (
    <Card className="zomate-glass rounded-2xl border-0">
      <CardContent className="flex flex-col gap-4 p-5">
        <div className="flex items-start gap-3">
          <Martini className="mt-0.5 size-6 shrink-0 text-[#38BDF8]" />
          <div className="flex flex-col">
            <h2 className="text-base font-extrabold text-[#F8FAFC]">
              Hồ sơ Thần Cồn
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Cho ZÔMATE biết bạn là một tay nâng ly thế nào nhé!
            </p>
          </div>
        </div>

        {/* Drinks */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-bold text-[#F8FAFC]">
            🍺 Loại đồ uống yêu thích
          </span>
          <ToggleGroup
            multiple
            value={drinks}
            onValueChange={setDrinks}
            className="flex flex-wrap justify-start gap-2"
          >
            {DRINKS.map((drink) => {
              const active = drinks.includes(drink);
              return (
                <ToggleGroupItem
                  key={drink}
                  value={drink}
                  className="h-9 rounded-full border border-[#1E3A6E] bg-[#071124]/80 px-3.5 text-xs font-semibold text-[#CBD5E1] data-[state=on]:border-[#38BDF8] data-[state=on]:bg-gradient-to-r data-[state=on]:from-[#2563EB] data-[state=on]:to-[#38BDF8] data-[state=on]:text-[#F8FAFC]"
                >
                  <span>{drink}</span>
                  {active && (
                    <span className="ml-1 flex size-4 items-center justify-center rounded-full bg-white text-[#2563EB]">
                      <Check className="size-2.5 stroke-[3]" />
                    </span>
                  )}
                </ToggleGroupItem>
              );
            })}
          </ToggleGroup>
        </div>

        {/* Tolerance */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-bold text-[#F8FAFC]">
            📶 Độ chịu cồn
          </span>
          <ToggleGroup
            value={[tolerance]}
            onValueChange={(v) => v[0] && setTolerance(v[0])}
            className="grid w-full grid-cols-3 gap-2"
          >
            {TOLERANCES.map((item) => {
              const active = tolerance === item;
              return (
                <ToggleGroupItem
                  key={item}
                  value={item}
                  className="h-9 rounded-full border border-[#1E3A6E] bg-[#071124]/80 text-xs font-semibold text-[#CBD5E1] data-[state=on]:border-[#38BDF8] data-[state=on]:bg-gradient-to-r data-[state=on]:from-[#2563EB] data-[state=on]:to-[#38BDF8] data-[state=on]:text-[#F8FAFC]"
                >
                  <span>{item}</span>
                  {active && (
                    <span className="ml-1 flex size-4 items-center justify-center rounded-full bg-white text-[#2563EB]">
                      <Check className="size-2.5 stroke-[3]" />
                    </span>
                  )}
                </ToggleGroupItem>
              );
            })}
          </ToggleGroup>
        </div>

        {/* Vibes */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-bold text-[#F8FAFC]">
            😊 Tâm trạng khi đi nhậu
          </span>
          <ToggleGroup
            multiple
            value={vibes}
            onValueChange={setVibes}
            className="flex flex-wrap justify-start gap-2"
          >
            {VIBES.map((vibe) => {
              const active = vibes.includes(vibe);
              return (
                <ToggleGroupItem
                  key={vibe}
                  value={vibe}
                  className="h-9 rounded-full border border-[#1E3A6E] bg-[#071124]/80 px-3.5 text-xs font-semibold text-[#CBD5E1] data-[state=on]:border-[#38BDF8] data-[state=on]:bg-gradient-to-r data-[state=on]:from-[#2563EB] data-[state=on]:to-[#38BDF8] data-[state=on]:text-[#F8FAFC]"
                >
                  <span>{vibe}</span>
                  {active && (
                    <span className="ml-1 flex size-4 items-center justify-center rounded-full bg-white text-[#2563EB]">
                      <Check className="size-2.5 stroke-[3]" />
                    </span>
                  )}
                </ToggleGroupItem>
              );
            })}
          </ToggleGroup>
        </div>

        {/* Budget Dual Range Slider */}
        <div className="flex flex-col gap-2.5 pt-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[#F8FAFC]">💰 Ngân sách dự kiến</span>
            <span className="font-extrabold text-[#F8FAFC]">
              {budget[0]}k - {budget[1] ?? 500}k VNĐ
            </span>
          </div>
          <Slider
            value={budget}
            onValueChange={(v) => setBudget(Array.isArray(v) ? [...v] : [200, v])}
            min={100}
            max={1000}
            step={50}
            className="py-1"
          />
        </div>
      </CardContent>
    </Card>
  );
}
