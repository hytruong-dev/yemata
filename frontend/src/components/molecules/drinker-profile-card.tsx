"use client";

import * as React from "react";
import { Check, Martini } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { todayLocalDate } from "@/lib/age";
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

const MAX_FAV_DRINKS = 3;
const MAX_STYLE_TAGS = 3;

export type DrinkerProfileValues = {
  displayName: string;
  birthDate: string;
  favDrinks: FavDrink[];
  drinkingCapacity: DrinkingCapacity | null;
  styleTags: StyleTag[];
};

export function DrinkerProfileCard({
  initialDisplayName = "",
  initialBirthDate = "",
  initialFavDrinks = [],
  initialDrinkingCapacity = null,
  initialStyleTags = [],
  onChange,
}: {
  initialDisplayName?: string;
  initialBirthDate?: string;
  initialFavDrinks?: FavDrink[];
  initialDrinkingCapacity?: DrinkingCapacity | null;
  initialStyleTags?: StyleTag[];
  onChange?: (values: DrinkerProfileValues) => void;
}) {
  const [displayName, setDisplayName] = React.useState(initialDisplayName);
  const [birthDate, setBirthDate] = React.useState(initialBirthDate);
  const [drinks, setDrinks] = React.useState<string[]>(initialFavDrinks);
  const [tolerance, setTolerance] = React.useState<string>(
    initialDrinkingCapacity ?? "",
  );
  const [vibes, setVibes] = React.useState<string[]>(initialStyleTags);
  const [budget, setBudget] = React.useState<number[]>([200, 500]);
  const onChangeRef = React.useRef(onChange);
  onChangeRef.current = onChange;

  React.useEffect(() => {
    setDisplayName(initialDisplayName);
  }, [initialDisplayName]);

  React.useEffect(() => {
    setBirthDate(initialBirthDate);
  }, [initialBirthDate]);

  React.useEffect(() => {
    setDrinks(initialFavDrinks);
  }, [initialFavDrinks]);

  React.useEffect(() => {
    setTolerance(initialDrinkingCapacity ?? "");
  }, [initialDrinkingCapacity]);

  React.useEffect(() => {
    setVibes(initialStyleTags);
  }, [initialStyleTags]);

  React.useEffect(() => {
    onChangeRef.current?.({
      displayName: displayName.trim(),
      birthDate,
      favDrinks: drinks as FavDrink[],
      drinkingCapacity: (tolerance || null) as DrinkingCapacity | null,
      styleTags: vibes as StyleTag[],
    });
  }, [displayName, birthDate, drinks, tolerance, vibes]);

  function handleDrinksChange(next: string[]) {
    if (next.length > MAX_FAV_DRINKS) {
      setDrinks(next.slice(0, MAX_FAV_DRINKS));
      return;
    }
    setDrinks(next);
  }

  function handleVibesChange(next: string[]) {
    if (next.length > MAX_STYLE_TAGS) {
      setVibes(next.slice(0, MAX_STYLE_TAGS));
      return;
    }
    setVibes(next);
  }

  return (
    <Card className="yemata-glass rounded-2xl border-0">
      <CardContent className="flex flex-col gap-4 p-5">
        <div className="flex items-start gap-3">
          <Martini className="mt-0.5 size-6 shrink-0 text-[#38BDF8]" />
          <div className="flex flex-col">
            <h2 className="text-base font-extrabold text-[#F8FAFC]">
              Hồ sơ Thần Cồn
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Cho YÊMATA biết bạn là một tay nâng ly thế nào nhé!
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
              max={todayLocalDate()}
              onChange={(e) => setBirthDate(e.target.value)}
              className="date-input-light h-10 border-[#1E3A6E] bg-[#071124]/80 text-sm text-[#F8FAFC]"
            />
          </label>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-bold text-[#F8FAFC]">
            🍺 Loại đồ uống yêu thích{" "}
            <span className="font-medium text-[#94A3B8]">(chọn 1–3)</span>
          </span>
          <ToggleGroup
            multiple
            value={drinks}
            onValueChange={handleDrinksChange}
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
            value={tolerance ? [tolerance] : []}
            onValueChange={(v) => setTolerance(v[0] ?? "")}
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
            😊 Tâm trạng khi đi nhậu{" "}
            <span className="font-medium text-[#94A3B8]">(chọn 1–3)</span>
          </span>
          <ToggleGroup
            multiple
            value={vibes}
            onValueChange={handleVibesChange}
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
