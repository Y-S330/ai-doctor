"use client";

// Body-area filter for the symptom picker. Tap an area to filter, tap it again (or "All") to clear.
import {
  Activity,
  Baby,
  Bone,
  Brain,
  Circle,
  Droplet,
  Ear,
  Eye,
  Hand,
  HeartPulse,
  Mars,
  Moon,
  Smile,
  Utensils,
  Venus,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLang } from "@/components/AppHeader";
import type { SymptomList } from "@/lib/types";

// LINKED: category ids from ml-api/knowledge/categories.json. An unknown id gets a plain circle.
const ICONS: Record<string, LucideIcon> = {
  general: Activity,
  head_nerves: Brain,
  mind: Moon,
  eyes: Eye,
  ear_nose_throat: Ear,
  mouth_teeth: Smile,
  chest_heart_lungs: HeartPulse,
  belly_digestion: Utensils,
  urinary: Droplet,
  women: Venus,
  men: Mars,
  skin_hair_nails: Hand,
  muscles_bones: Bone,
  children: Baby,
};

export default function CategoryChips({
  categories,
  active,
  onChange,
}: {
  categories: SymptomList["categories"];
  active: string;
  onChange: (id: string) => void;
}) {
  const { t } = useTranslation();
  const lang = useLang();

  const chip = (id: string, label: string, Icon: LucideIcon | null) => {
    const on = active === id;
    return (
      <button
        key={id}
        onClick={() => onChange(on ? "all" : id)}
        aria-pressed={on}
        className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-3.5 py-2 text-sm font-medium transition ${
          on
            ? "border-blue-500 bg-blue-500 text-white shadow-sm"
            : "border-gray-200 bg-white text-gray-700 hover:border-blue-300 hover:bg-blue-50"
        }`}
      >
        {Icon && <Icon size={16} className={on ? "text-white" : "text-gray-400"} />}
        {label}
      </button>
    );
  };

  return (
    // Phones: one row you swipe sideways, so the areas never push the symptom list off the screen.
    // Wider screens: the areas wrap onto a few lines.
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
      {chip("all", t("allAreas"), null)}
      {categories.map((c) => chip(c.id, c[lang], ICONS[c.id] ?? Circle))}
    </div>
  );
}
