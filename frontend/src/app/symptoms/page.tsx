"use client";

import { useMemo, useState } from "react";
import {
  Search,
  Brain,
  Wind,
  Flower2,
  Stethoscope,
  Droplet,
  Hand,
  Activity,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import AIDoctorHeader from "../symptoms/AIDoctorHeader";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";

const categoriesEN = [
  "Head / Nerves",
  "Chest / Respiratory",
  "Allergies / Nasal",
  "Digestive System / Abdomen",
  "Urinary System",
  "Skin",
  "General / Metabolic",
] as const;

const categoryLabelsAR: Record<(typeof categoriesEN)[number], string> = {
  "Head / Nerves": "الرأس / الأعصاب",
  "Chest / Respiratory": "الصدر / الجهاز التنفسي",
  "Allergies / Nasal": "الحساسية / الأنف",
  "Digestive System / Abdomen": "الجهاز الهضمي / البطن",
  "Urinary System": "الجهاز البولي",
  Skin: "الجلد",
  "General / Metabolic": "عام / استقلابي",
};

const categoryIcons: Record<(typeof categoriesEN)[number], LucideIcon> = {
  "Head / Nerves": Brain,
  "Chest / Respiratory": Wind,
  "Allergies / Nasal": Flower2,
  "Digestive System / Abdomen": Stethoscope,
  "Urinary System": Droplet,
  Skin: Hand,
  "General / Metabolic": Activity,
};

const symptomsData: Record<(typeof categoriesEN)[number], string[]> = {
  "Head / Nerves": [
    "Headache",
    "Migraine",
    "Dizziness",
    "Blurred Vision",
    "Memory Problems",
    "Numbness",
    "Stiff Neck",
    "Irritability",
    "Anxiety",
    "Depression",
    "Loss of Balance",
    "Visual Disturbances",
  ],

  "Chest / Respiratory": [
    "Cough",
    "Shortness of Breath",
    "Chest Pain",
    "Wheezing",
    "Sneezing",
    "Runny Nose",
    "Palpitations",
    "Mucoid Sputum",
  ],

  "Allergies / Nasal": [
    "Sneezing",
    "Runny Nose",
    "Nasal Congestion",
    "Itchy Eyes",
  ],

  "Digestive System / Abdomen": [
    "Abdominal Pain",
    "Nausea",
    "Vomiting",
    "Diarrhea",
    "Bloating",
  ],

  "Urinary System": [
    "Painful Urination",
    "Frequent Urination",
    "Blood in Urine",
    "Urinary Urgency",
    "Difficulty Urinating",
  ],

  Skin: [
    "Rash",
    "Itching",
    "Dry Skin",
    "Redness",
    "Acne",
    "Nodal Skin Eruptions",
    "Scurring",
    "Discolored Skin Patches",
    "Pus-Filled Pimples",
  ],

  "General / Metabolic": [
    "Fatigue",
    "Fever",
    "Weakness",
    "Night Sweats",
    "Shivering",
    "Chills",
    "Sunken Eyes",
    "Drying & Tingling Lips",
    "Dehydration",
    "Excessive Hunger",
    "Family History",
  ],
};

const symptomsAR: Record<string, string> = {
  Headache: "صداع",
  Migraine: "صداع نصفي",
  Dizziness: "دوخة",
  "Blurred Vision": "تشوش الرؤية",
  "Memory Problems": "مشاكل في الذاكرة",
  Numbness: "تنميل",
  "Stiff Neck": "تصلب الرقبة",
  Irritability: "تهيج / سرعة الانفعال",
  Anxiety: "قلق",
  Depression: "اكتئاب",
  "Loss of Balance": "فقدان التوازن",
  "Visual Disturbances": "اضطرابات بصرية",
  Cough: "سعال",
  "Shortness of Breath": "ضيق تنفس",
  "Chest Pain": "ألم في الصدر",
  Wheezing: "أزيز",
  Sneezing: "عطس",
  "Runny Nose": "سيلان الأنف",
  Palpitations: "خفقان القلب",
  "Mucoid Sputum": "بلغم مخاطي",
  "Nasal Congestion": "احتقان الأنف",
  "Itchy Eyes": "حكة العين",
  "Abdominal Pain": "ألم في البطن",
  Nausea: "غثيان",
  Vomiting: "قيء",
  Diarrhea: "إسهال",
  Bloating: "انتفاخ",
  "Painful Urination": "ألم عند التبول",
  "Frequent Urination": "تبول متكرر",
  "Blood in Urine": "دم في البول",
  "Urinary Urgency": "إلحاح بولي",
  "Difficulty Urinating": "صعوبة التبول",
  Rash: "طفح جلدي",
  Itching: "حكة",
  "Dry Skin": "جفاف الجلد",
  Redness: "احمرار",
  Acne: "حب الشباب",
  "Nodal Skin Eruptions": "طفح جلدي عقدي",
  Scurring: "تقشر الجلد",
  "Discolored Skin Patches": "بقع جلدية متغيرة اللون",
  "Pus-Filled Pimples": "بثور مليئة بالصديد",
  Fatigue: "إرهاق",
  Fever: "حمى",
  Weakness: "ضعف",
  "Night Sweats": "تعرق ليلي",
  Shivering: "ارتعاش",
  Chills: "قشعريرة",
  "Sunken Eyes": "عيون غائرة",
  "Drying & Tingling Lips": "جفاف ووخز الشفاه",
  Dehydration: "جفاف",
  "Excessive Hunger": "جوع مفرط",
  "Family History": "تاريخ عائلي",
};

export default function SymptomsPage() {
  const router = useRouter();
  const { t, i18n } = useTranslation();

  const isAR = i18n.language?.toLowerCase().startsWith("ar") ?? false;

  const [selectedCategory, setSelectedCategory] = useState<
    (typeof categoriesEN)[number] | "All"
  >("All");

  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [search, setSearch] = useState("");

  const [loading] = useState(false);
  const [aiResponse] = useState("");

  // flat de-duplicated list of every symptom across all categories
  const allSymptoms = useMemo(() => {
    const set = new Set<string>();
    (Object.keys(symptomsData) as (typeof categoriesEN)[number][]).forEach(
      (cat) => symptomsData[cat].forEach((sym) => set.add(sym)),
    );
    return Array.from(set);
  }, []);

  // symptoms shown: category filter (or All) + search across name (EN + AR)
  const filteredSymptoms = useMemo(() => {
    const base =
      selectedCategory === "All"
        ? allSymptoms
        : symptomsData[selectedCategory];

    const q = search.trim().toLowerCase();
    if (!q) return base;

    return base.filter((sym) => {
      const en = sym.toLowerCase();
      const ar = (symptomsAR[sym] ?? "").toLowerCase();
      return en.includes(q) || ar.includes(q);
    });
  }, [selectedCategory, search, allSymptoms]);

  const handleSymptomSelect = (symptom: string) => {
    setSelectedSymptoms((prev) =>
      prev.includes(symptom)
        ? prev.filter((s) => s !== symptom)
        : [...prev, symptom],
    );
  };

  const clearAll = () => {
    setSelectedSymptoms([]);
    setSearch("");
  };

  const handleAnalyze = () => {
    router.push(
      `/analyzing?symptoms=${encodeURIComponent(
        JSON.stringify(selectedSymptoms),
      )}`,
    );
  };

  const tr = (s: string) => (isAR ? (symptomsAR[s] ?? s) : s);

  const trCat = (c: (typeof categoriesEN)[number]) =>
    isAR ? categoryLabelsAR[c] : c;

  return (
    <div
      dir={isAR ? "rtl" : "ltr"}
      className="min-h-screen pt-0 pl-0 pr-0 bg-[#f8fbff] px-4 py-6"
    >
      <AIDoctorHeader />

      <div className="mx-auto max-w-4xl">
        <div className="mb-6 text-center">
          <h1 className="text-2xl pt-10 font-bold text-[#111827] md:text-3xl">
            {t("describeSymptoms")}
          </h1>
          <p className="text-sm text-gray-500 mt-2">{t("chooseSystem")}</p>
        </div>

        {/* CATEGORY CARDS (tap to filter, tap active card to clear back to All) */}
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#111827]">
            {isAR ? "اختر فئة العرض" : "Select Disease Category"}
          </h2>
          {selectedCategory !== "All" && (
            <button
              onClick={() => setSelectedCategory("All")}
              className="text-xs font-medium text-blue-600 hover:underline"
            >
              {isAR ? "عرض الكل" : "Show all"}
            </button>
          )}
        </div>
        <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {categoriesEN.map((c) => {
            const Icon = categoryIcons[c];
            const active = selectedCategory === c;
            return (
              <button
                key={c}
                onClick={() =>
                  setSelectedCategory((prev) => (prev === c ? "All" : c))
                }
                className={
                  "flex flex-col items-center gap-2 rounded-2xl border px-3 py-4 text-center transition-all duration-200 " +
                  (active
                    ? "border-blue-500 bg-blue-500 text-white shadow-md"
                    : "border-gray-200 bg-white text-[#111827] hover:border-blue-300 hover:bg-blue-50 hover:-translate-y-0.5")
                }
              >
                <span
                  className={
                    "flex size-10 items-center justify-center rounded-xl " +
                    (active ? "bg-white/20" : "bg-gray-100")
                  }
                >
                  <Icon
                    className={
                      "size-5 " + (active ? "text-white" : "text-gray-500")
                    }
                  />
                </span>
                <span className="text-xs font-semibold leading-tight">
                  {trCat(c)}
                </span>
              </button>
            );
          })}
        </div>

        {/* SEARCH (searches ALL symptoms, EN + AR, substring match) */}
        <div className="mb-4">
          <div className="relative">
            <Search
              className={
                "absolute top-1/2 size-4 -translate-y-1/2 text-gray-400 " +
                (isAR ? "right-4" : "left-4")
              }
            />
            <input
              type="text"
              placeholder={t("searchSymptoms")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={
                "h-[50px] w-full rounded-2xl border border-gray-200 bg-white text-sm shadow-sm focus:outline-none focus:ring-4 focus:ring-blue-100 " +
                (isAR ? "pl-4 pr-12" : "pl-12 pr-4")
              }
            />
          </div>
        </div>

        {/* SELECTED COUNT + CLEAR */}
        <div className="mb-3 flex items-center justify-between">
          <p className="text-xs text-gray-500">
            {filteredSymptoms.length} {isAR ? "عرض متاح" : "symptoms"}
            {selectedSymptoms.length > 0 &&
              ` • ${selectedSymptoms.length} ${isAR ? "مختار" : "selected"}`}
          </p>
          {selectedSymptoms.length > 0 && (
            <button
              onClick={clearAll}
              className="text-xs font-medium text-blue-600 hover:underline"
            >
              {t("clearAll")}
            </button>
          )}
        </div>

        {/* SELECTED SYMPTOMS CHIPS (click to remove) */}
        {selectedSymptoms.length > 0 && (
          <div className="mb-5 flex flex-wrap gap-2">
            {selectedSymptoms.map((sym) => (
              <button
                key={sym}
                onClick={() => handleSymptomSelect(sym)}
                className="flex items-center gap-2 rounded-full bg-blue-500 px-4 py-2 text-sm font-medium text-white hover:bg-blue-600"
              >
                {tr(sym)}
                <span className="text-white/80">✕</span>
              </button>
            ))}
          </div>
        )}

        {/* SYMPTOM GRID (always visible, no category required) */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredSymptoms.map((symptom) => {
            const active = selectedSymptoms.includes(symptom);
            return (
              <button
                key={symptom}
                onClick={() => handleSymptomSelect(symptom)}
                className={
                  "rounded-2xl border px-4 py-3 text-start text-base font-medium transition-all duration-200 " +
                  (active
                    ? "border-blue-500 bg-blue-50 text-blue-700 shadow-sm"
                    : "border-gray-200 bg-white text-[#111827] hover:border-blue-300 hover:bg-blue-50 hover:-translate-y-1")
                }
              >
                {tr(symptom)}
              </button>
            );
          })}
        </div>

        {filteredSymptoms.length === 0 && (
          <p className="mt-8 text-center text-sm text-gray-400">
            {isAR ? "لا توجد أعراض مطابقة" : "No matching symptoms"}
          </p>
        )}

        {/* ANALYZE BUTTON */}
        <button
          onClick={handleAnalyze}
          disabled={selectedSymptoms.length === 0 || loading}
          className={
            "mt-7 h-[56px] w-full rounded-2xl text-base font-semibold text-white transition-all duration-300 " +
            (selectedSymptoms.length > 0
              ? "bg-gradient-to-r from-blue-500 to-cyan-400 hover:shadow-lg hover:scale-[1.01]"
              : "cursor-not-allowed bg-gray-300")
          }
        >
          {loading
            ? t("analyzing")
            : `${t("analyzeSymptoms")} (${selectedSymptoms.length})`}
        </button>

        {aiResponse && (
          <div className="mt-5 rounded-2xl border border-green-200 bg-green-50 p-4">
            <h3 className="mb-2 text-lg font-bold text-green-700">
              {t("aiAnalysis")}
            </h3>
            <p className="text-sm leading-7 text-gray-700">{aiResponse}</p>
          </div>
        )}

        <div className="mt-5 mb-10 rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3">
          <p className="text-[13px] leading-6 text-[#334155]">
            <span className="font-bold text-blue-700">{t("note")}</span>{" "}
            {t("noteText")}
          </p>
        </div>
      </div>
    </div>
  );
}

export const symptomMap: Record<string, string> = {
  Headache: "headache",
  Migraine: "headache",
  Dizziness: "dizziness",
  "Blurred Vision": "blurred_and_distorted_vision",
  "Memory Problems": "lack_of_concentration",
  Numbness: "slurred_speech",
  "Stiff Neck": "stiff_neck",
  Irritability: "irritability",
  Anxiety: "anxiety",
  Depression: "depression",
  "Loss of Balance": "loss_of_balance",
  "Visual Disturbances": "visual_disturbances",
  Cough: "cough",
  "Shortness of Breath": "breathlessness",
  "Chest Pain": "chest_pain",
  Wheezing: "breathlessness",
  Sneezing: "continuous_sneezing",
  "Runny Nose": "watering_from_eyes",
  Palpitations: "palpitations",
  "Mucoid Sputum": "mucoid_sputum",
  "Nasal Congestion": "continuous_sneezing",
  "Itchy Eyes": "watering_from_eyes",
  "Abdominal Pain": "acidity",
  Nausea: "nausea",
  Vomiting: "vomiting",
  Diarrhea: "diarrhoea",
  Bloating: "indigestion",
  "Painful Urination": "burning_micturition",
  "Frequent Urination": "continuous_feel_of_urine",
  "Blood in Urine": "foul_smell_of_urine",
  "Urinary Urgency": "continuous_feel_of_urine",
  "Difficulty Urinating": "bladder_discomfort",
  Rash: "skin_rash",
  Itching: "itching",
  "Dry Skin": "itching",
  Redness: "skin_rash",
  Acne: "blackheads",
  "Nodal Skin Eruptions": "nodal_skin_eruptions",
  Scurring: "scurring",
  "Discolored Skin Patches": "dischromic__patches",
  "Pus-Filled Pimples": "pus_filled_pimples",
  Fatigue: "fatigue",
  Fever: "high_fever",
  Weakness: "fatigue",
  "Night Sweats": "sweating",
  Shivering: "shivering",
  Chills: "chills",
  "Sunken Eyes": "sunken_eyes",
  "Drying & Tingling Lips": "drying_and_tingling_lips",
  Dehydration: "dehydration",
  "Excessive Hunger": "excessive_hunger",
  "Family History": "family_history",
};
