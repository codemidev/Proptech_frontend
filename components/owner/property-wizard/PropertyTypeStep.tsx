"use client";

import { useState } from "react";
import { Building2, Check } from "lucide-react";
import type {
  PropertyType,
  PropertyWizardData,
} from "./types";

type Props = {
  value: PropertyWizardData;
  propertyTypes: PropertyType[];
  onChange: (patch: Partial<PropertyWizardData>) => void;
};

export function PropertyTypeStep({
  value,
  propertyTypes,
  onChange,
}: Props) {
  const [activeCategory, setActiveCategory] = useState("ALL");

  /**
   * Land listings use the dedicated LandVaultX workflow.
   *
   * Keep LAND property types in the backend/schema for LandVaultX and
   * existing records, but do not expose them in the normal Property
   * Upload wizard.
   */
  const uploadPropertyTypes = propertyTypes.filter(
    (item) =>
      item.category?.toUpperCase() !== "LAND" &&
      item.name?.toUpperCase() !== "LAND",
  );

  const categories = Array.from(
    new Set(uploadPropertyTypes.map((item) => item.category).filter(Boolean)),
  );

  const visiblePropertyTypes =
    activeCategory === "ALL"
      ? uploadPropertyTypes
      : uploadPropertyTypes.filter(
          (item) => item.category === activeCategory,
        );

  return (
    <div>
      <div className="mb-7">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          What type of property are you listing?
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Choose the property type that best describes this listing.
        </p>
      </div>

      <div
        className="mb-6 flex gap-2 overflow-x-auto border-b border-slate-200 pb-3"
        role="tablist"
        aria-label="Property categories"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeCategory === "ALL"}
          onClick={() => setActiveCategory("ALL")}
          className={[
            "shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition",
            activeCategory === "ALL"
              ? "bg-yellow-400 text-slate-950"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200",
          ].join(" ")}
        >
          All
        </button>

        {categories.map((category) => (
          <button
            key={category}
            type="button"
            role="tab"
            aria-selected={activeCategory === category}
            onClick={() => setActiveCategory(category)}
            className={[
              "shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition",
              activeCategory === category
                ? "bg-yellow-400 text-slate-950"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200",
            ].join(" ")}
          >
            {category.replaceAll("_", " ")}
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visiblePropertyTypes.map((propertyType) => {
          const selected = value.propertyTypeId === propertyType.id;

          return (
            <button
              key={propertyType.id}
              type="button"
              onClick={() =>
                onChange({
                  propertyTypeId: propertyType.id,
                  propertyTypeName: propertyType.name,
                  propertyTypeCategory: propertyType.category,
                })
              }
              className={[
                "group relative rounded-2xl border p-5 text-left transition",
                selected
                  ? "border-yellow-400 bg-yellow-50 shadow-sm"
                  : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm",
              ].join(" ")}
            >
              {selected && (
                <span className="absolute right-4 top-4 flex h-6 w-6 items-center justify-center rounded-full bg-yellow-400 text-slate-900">
                  <Check size={14} strokeWidth={3} />
                </span>
              )}

              <div
                className={[
                  "mb-4 flex h-11 w-11 items-center justify-center rounded-xl",
                  selected
                    ? "bg-yellow-400"
                    : "bg-slate-100 group-hover:bg-slate-200",
                ].join(" ")}
              >
                <Building2 size={21} />
              </div>

              <h3 className="font-semibold text-slate-900">
                {propertyType.name}
              </h3>

              {propertyType.description && (
                <p className="mt-1 text-sm leading-5 text-slate-500">
                  {propertyType.description}
                </p>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
