"use client";

import * as React from "react";
import { Check, Martini } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { DrinkingCapacity, FavDrink, StyleTag } from "@/lib/api/types";

const DRINK_OPTIONS: { label: string; value: FavDrink }[] = [
  { label: "Craft Beer", value: "craft_beer" },
  { label: "Cocktail", value: "cocktail" },
  { label: "Whisky", value: "whiskey" },
  { label: "Soju", value: "soju" },
];

const TOLERANCE_OPTIONS: { label: string; value: DrinkingCapacity }[] = [
  { label: "1-2 ly", value: "light_taster" },
  { label: "3-5 ly", value: "moderate" },
  { label: "6+ ly", value: "veteran" },
];

const VIBE_OPTIONS: { label: string; value: StyleTag }[] = [
  { label: "Chill nhẹ", value: "no_pressure" },
  { label: "Deep Talk", value: "good_listener" },
  { label: "Kết bạn mới", value: "storyteller" },
];

export type DrinkerProfileValues = {
  displayName: string;
  birthDate: string;
  favDrinks: FavDrink[];
  drinkingCapacity: DrinkingCapacity;
  styleTags: StyleTag[];
};

export function DrinkerProfileCard({
  initialDisplayName = "",
  initialBirthDate = "1998-01-01",
  onChange,
}: {
  initialDisplayName?: string;
  initialBirthDate?: string;
  onChange?: (values: DrinkerProfileValues) => void;
}) {
  const [displayName, setDisplayName] = React.useState(initialDisplayName);
  const [birthDate, setBirthDate] = React.useState(initialBirthDate);
  const [drinks, setDrinks] = React.useState<string[]>(["craft_beer", "cocktail"]);
  const [tolerance, setTolerance] = React.useState<string>("moderate");
  const [vibes, setVibes] = React.useState<string[]>(["no_pressure", "storyteller"]);
  const [budget, setBudget] = React.useState<number[]>([200, 500]);

  React.useEffect(() => {
    onChange?.({
      displayName: displayName.trim() || "ZoMate Member",
      birthDate,
      favDrinks: drinks as FavDrink[],
      drinkingCapacity: tolerance as DrinkingCapacity,
      styleTags: vibes as StyleTag[],
    });
  }, [displayName, birthDate, drinks, tolerance, vibes, onChange]);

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

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-xs font-bold text-[#F8FAFC]">
            Tên hiển thị
            <Input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Ví dụ: Minh Tuấn"
              className="h-10 border-[#1E3A6E] bg-[#071124]/80 text-sm text-[#F8FAFC]"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-bold text-[#F8FAFC]">
            Ngày sinh (xác nhận 18+)
            <Input
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className="h-10 border-[#1E3A6E] bg-[#071124]/80 text-sm text-[#F8FAFC]"
            />
          </label>
        </div>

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
            {DRINK_OPTIONS.map((drink) => {
              const active = drinks.includes(drink.value);
              return (
                <ToggleGroupItem
                  key={drink.value}
                  value={drink.value}
                  className="h-9 rounded-full border border-[#1E3A6E] bg-[#071124]/80 px-3.5 text-xs font-semibold text-[#CBD5E1] data-[state=on]:border-[#38BDF8] data-[state=on]:bg-gradient-to-r data-[state=on]:from-[#2563EB] data-[state=on]:to-[#38BDF8] data-[state=on]:text-[#F8FAFC]"
                >
                  <span>{drink.label}</span>
                  {active ? (
                    <span className="ml-1 flex size-4 items-center justify-center rounded-full bg-white text-[#2563EB]">
                      <Check className="size-2.5 stroke-[3]" />
                    </span>
                  ) : null}
                </ToggleGroupItem>
              );
            })}
          </ToggleGroup>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-bold text-[#F8FAFC]">
            📶 Độ chịu cồn
          </span>
          <ToggleGroup
            value={[tolerance]}
            onValueChange={(v) => v[0] && setTolerance(v[0])}
            className="grid w-full grid-cols-3 gap-2"
          >
            {TOLERANCE_OPTIONS.map((item) => {
              const active = tolerance === item.value;
              return (
                <ToggleGroupItem
                  key={item.value}
                  value={item.value}
                  className="h-9 rounded-full border border-[#1E3A6E] bg-[#071124]/80 text-xs font-semibold text-[#CBD5E1] data-[state=on]:border-[#38BDF8] data-[state=on]:bg-gradient-to-r data-[state=on]:from-[#2563EB] data-[state=on]:to-[#38BDF8] data-[state=on]:text-[#F8FAFC]"
                >
                  <span>{item.label}</span>
                  {active ? (
                    <span className="ml-1 flex size-4 items-center justify-center rounded-full bg-white text-[#2563EB]">
                      <Check className="size-2.5 stroke-[3]" />
                    </span>
                  ) : null}
                </ToggleGroupItem>
              );
            })}
          </ToggleGroup>
        </div>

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
            {VIBE_OPTIONS.map((vibe) => {
              const active = vibes.includes(vibe.value);
              return (
                <ToggleGroupItem
                  key={vibe.value}
                  value={vibe.value}
                  className="h-9 rounded-full border border-[#1E3A6E] bg-[#071124]/80 px-3.5 text-xs font-semibold text-[#CBD5E1] data-[state=on]:border-[#38BDF8] data-[state=on]:bg-gradient-to-r data-[state=on]:from-[#2563EB] data-[state=on]:to-[#38BDF8] data-[state=on]:text-[#F8FAFC]"
                >
                  <span>{vibe.label}</span>
                  {active ? (
                    <span className="ml-1 flex size-4 items-center justify-center rounded-full bg-white text-[#2563EB]">
                      <Check className="size-2.5 stroke-[3]" />
                    </span>
                  ) : null}
                </ToggleGroupItem>
              );
            })}
          </ToggleGroup>
        </div>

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
