import { BUILTIN_KEYS, formSchemaSchema, type FormField } from "@/lib/form-schema";

/** Types the built-ins must keep (the booking engine maps them to columns). */
export const BUILTIN_TYPES: Record<(typeof BUILTIN_KEYS)[number], FormField["type"]> = {
  full_name: "short_text",
  age: "number",
  instagram: "short_text",
  run_category: "dropdown",
};
/** Built-ins that must always be shown + required. */
export const LOCKED_KEYS = ["full_name", "run_category"] as const;

export const NEEDS_OPTIONS: FormField["type"][] = ["dropdown", "radio"];
export const HAS_OPTIONS: FormField["type"][] = ["dropdown", "radio", "tshirt"];
export const HAS_MINMAX: FormField["type"][] = ["number", "short_text", "long_text"];
export const HAS_PATTERN: FormField["type"][] = ["short_text", "long_text", "phone", "email"];
export const HAS_PLACEHOLDER: FormField["type"][] = ["short_text", "long_text", "number", "email", "phone"];

/** Normalises then validates a whole form. Returns errors keyed by field key (or "_" for form-level). */
export function validateFormFields(input: FormField[]): { fields: FormField[]; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const fields: FormField[] = input.map((f) => {
    const clean: FormField = {
      key: f.key.trim(),
      label: f.label.trim(),
      type: f.type,
      builtin: !!f.builtin,
      required: !!f.required,
      hidden: !!f.hidden,
    };
    if (f.placeholder?.trim() && HAS_PLACEHOLDER.includes(f.type)) clean.placeholder = f.placeholder.trim();
    if (f.help?.trim()) clean.help = f.help.trim();
    if (HAS_OPTIONS.includes(f.type) && f.key !== "run_category") {
      const opts = (f.options ?? []).map((o) => o.trim()).filter(Boolean);
      if (opts.length) clean.options = opts;
    }
    if (HAS_MINMAX.includes(f.type)) {
      if (typeof f.min === "number" && Number.isFinite(f.min)) clean.min = f.min;
      if (typeof f.max === "number" && Number.isFinite(f.max)) clean.max = f.max;
    }
    if (HAS_PATTERN.includes(f.type) && f.pattern?.trim()) {
      clean.pattern = f.pattern.trim();
      if (f.patternMessage?.trim()) clean.patternMessage = f.patternMessage.trim();
    }
    return clean;
  });

  const seen = new Set<string>();
  for (const f of fields) {
    if (seen.has(f.key)) errors[f.key] = `Two fields use the key "${f.key}". Keys must be unique.`;
    seen.add(f.key);
    const isBuiltinKey = (BUILTIN_KEYS as readonly string[]).includes(f.key);
    if (f.builtin && !isBuiltinKey) errors[f.key] = "Unknown built-in field.";
    if (!f.builtin && isBuiltinKey) errors[f.key] = `"${f.key}" is reserved for a built-in field.`;
    if (f.builtin && isBuiltinKey && BUILTIN_TYPES[f.key as keyof typeof BUILTIN_TYPES] !== f.type) errors[f.key] = "Built-in field types can't change.";
    if ((LOCKED_KEYS as readonly string[]).includes(f.key) && (f.hidden || !f.required)) errors[f.key] = `${f.label} must stay visible and required.`;
    if (!/^[a-z][a-z0-9_]{1,40}$/.test(f.key)) errors[f.key] = "Key: lowercase letters, numbers and _ only, starting with a letter (2–41 chars).";
    if (!f.label) errors[f.key] = "Every field needs a label.";
    if (NEEDS_OPTIONS.includes(f.type) && f.key !== "run_category" && !(f.options?.length)) errors[f.key] = `${f.label || "This field"} needs at least one option.`;
    if (f.options && new Set(f.options).size !== f.options.length) errors[f.key] = "Options must be unique.";
    if (f.min !== undefined && f.max !== undefined && f.min > f.max) errors[f.key] = "Min can't be bigger than max.";
    if ((f.type === "short_text" || f.type === "long_text") && ((f.min ?? 0) < 0 || (f.max ?? 1) < 1)) errors[f.key] = "Text length limits must be positive.";
    if (f.pattern) {
      try {
        new RegExp(f.pattern);
      } catch {
        errors[f.key] = "That regex pattern isn't valid.";
      }
    }
  }
  for (const k of BUILTIN_KEYS) if (!fields.some((f) => f.key === k && f.builtin)) errors._ = `Built-in field "${k}" is missing.`;

  const parsed = formSchemaSchema.safeParse(fields);
  if (!parsed.success && !Object.keys(errors).length) {
    const issue = parsed.error.issues[0];
    const idx = typeof issue.path[0] === "number" ? issue.path[0] : -1;
    errors[fields[idx]?.key ?? "_"] = `${issue.path.slice(1).join(".") || "Field"}: ${issue.message}`;
  }
  return { fields: parsed.success ? parsed.data : fields, errors };
}
