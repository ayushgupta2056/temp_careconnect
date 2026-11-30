import { z } from "zod";

/**
 * Per-event booking form. Stored as JSONB in event_form_schemas (versioned).
 * Each booking stores the form version it was submitted with, so old bookings
 * always render against the schema they were collected with.
 */

export const FIELD_TYPES = [
  "short_text",
  "long_text",
  "number",
  "email",
  "phone",
  "dropdown",
  "radio",
  "checkbox",
  "date",
  "tshirt",
] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

export const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  short_text: "Short text",
  long_text: "Long text",
  number: "Number",
  email: "Email",
  phone: "Phone",
  dropdown: "Dropdown",
  radio: "Radio buttons",
  checkbox: "Checkbox",
  date: "Date",
  tshirt: "T-shirt size",
};

export const TSHIRT_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];

/** Built-in fields. They can be reordered, made optional or hidden, but not deleted. */
export const BUILTIN_KEYS = ["full_name", "age", "instagram", "run_category"] as const;
export type BuiltinKey = (typeof BUILTIN_KEYS)[number];

export const formFieldSchema = z.object({
  key: z.string().regex(/^[a-z][a-z0-9_]{1,40}$/),
  label: z.string().min(1).max(80),
  type: z.enum(FIELD_TYPES),
  builtin: z.boolean().default(false),
  required: z.boolean().default(false),
  hidden: z.boolean().default(false),
  placeholder: z.string().max(120).optional(),
  help: z.string().max(200).optional(),
  options: z.array(z.string().min(1).max(60)).max(40).optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  pattern: z.string().max(200).optional(),
  patternMessage: z.string().max(120).optional(),
});
export type FormField = z.infer<typeof formFieldSchema>;

export const formSchemaSchema = z.array(formFieldSchema).max(40);

export const DEFAULT_FORM_FIELDS: FormField[] = [
  { key: "full_name", label: "Full name", type: "short_text", builtin: true, required: true, hidden: false, placeholder: "As on your ID", min: 2, max: 80 },
  { key: "age", label: "Age", type: "number", builtin: true, required: true, hidden: false, min: 5, max: 100 },
  { key: "instagram", label: "Instagram ID", type: "short_text", builtin: true, required: false, hidden: false, placeholder: "yourhandle", help: "So we can tag you in the run photos" },
  { key: "run_category", label: "Run type", type: "dropdown", builtin: true, required: true, hidden: false },
];

export const INSTAGRAM_RE = /^(?!.*\.\.)(?!\.)(?!.*\.$)[a-zA-Z0-9._]{1,30}$/;

/** Strips a leading @, spaces and instagram.com URLs. Returns "" for empty. */
export function normaliseInstagram(input: string): string {
  let s = input.trim();
  s = s.replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/\/.*$/, "");
  s = s.replace(/^@+/, "");
  return s.toLowerCase();
}

export const PHONE_RE = /^(\+91[\s-]?)?[6-9]\d{9}$/;

export function normalisePhone(input: string): string {
  const digits = input.replace(/[^\d+]/g, "");
  const m = digits.match(/^(?:\+?91)?([6-9]\d{9})$/);
  return m ? `+91${m[1]}` : input.trim();
}

/** Build a Zod validator for ONE attendee's answers from the form schema. */
export function attendeeValidator(fields: FormField[], categoryIds: string[]) {
  const shape: Record<string, z.ZodType> = {};
  for (const f of fields) {
    if (f.hidden) continue;
    let v: z.ZodType;
    const req = f.required;
    switch (f.type) {
      case "number": {
        let n = z.coerce.number({ message: `${f.label} must be a number` }).int(`${f.label} must be a whole number`);
        if (f.min !== undefined) n = n.min(f.min, `${f.label} must be at least ${f.min}`);
        if (f.max !== undefined) n = n.max(f.max, `${f.label} must be at most ${f.max}`);
        v = req ? n : z.union([z.literal("").transform(() => undefined), n]).optional();
        break;
      }
      case "checkbox":
        v = req ? z.literal(true, { message: `Please tick "${f.label}"` }) : z.boolean().optional();
        break;
      default: {
        let s = z.string().trim();
        if (f.key === "instagram") {
          s = z.string().transform(normaliseInstagram) as unknown as z.ZodString;
        }
        // refine (not .min) so this also works on the instagram transform pipe, which has no .min
        if (req) s = s.refine((x) => x.length >= 1, `${f.label} is required`) as unknown as z.ZodString;
        if (f.type === "email") s = s.refine((x) => x === "" || z.email().safeParse(x).success, "Enter a valid email") as unknown as z.ZodString;
        if (f.type === "phone") s = s.refine((x) => x === "" || PHONE_RE.test(x.replace(/\s/g, "")), "Enter a valid 10-digit Indian mobile number") as unknown as z.ZodString;
        if (f.type === "short_text" || f.type === "long_text") {
          if (f.min !== undefined) s = s.refine((x) => x === "" || x.length >= f.min!, `${f.label} is too short`) as unknown as z.ZodString;
          s = s.refine((x) => x.length <= (f.max ?? (f.type === "long_text" ? 1000 : 120)), `${f.label} is too long`) as unknown as z.ZodString;
        }
        if (f.pattern) {
          let re: RegExp | null = null;
          try { re = new RegExp(f.pattern); } catch { re = null; }
          if (re) s = s.refine((x) => x === "" || re!.test(x), f.patternMessage ?? `${f.label} is not in the right format`) as unknown as z.ZodString;
        }
        if (f.key === "instagram") {
          s = s.refine((x) => x === "" || INSTAGRAM_RE.test(x), "That doesn't look like an Instagram handle") as unknown as z.ZodString;
        }
        if (f.key === "run_category") {
          s = s.refine((x) => categoryIds.includes(x), "Pick a run type") as unknown as z.ZodString;
        } else if ((f.type === "dropdown" || f.type === "radio" || f.type === "tshirt") && (f.options?.length || f.type === "tshirt")) {
          const opts = f.type === "tshirt" ? (f.options?.length ? f.options : TSHIRT_SIZES) : f.options!;
          s = s.refine((x) => x === "" || opts.includes(x), `Pick a valid ${f.label.toLowerCase()}`) as unknown as z.ZodString;
        }
        if (f.type === "date") s = s.refine((x) => x === "" || /^\d{4}-\d{2}-\d{2}$/.test(x), "Enter a valid date") as unknown as z.ZodString;
        v = req ? s : s.optional();
      }
    }
    shape[f.key] = v;
  }
  return z.object(shape);
}

/** Lead attendee also needs contact details. */
export const contactValidator = z.object({
  email: z.string({ message: "Enter a valid email" }).trim().toLowerCase().pipe(z.email("Enter a valid email")),
  phone: z
    .string()
    .trim()
    .refine((x) => PHONE_RE.test(x.replace(/\s/g, "")), "Enter a valid 10-digit Indian mobile number")
    .transform(normalisePhone),
});

export function optionsFor(f: FormField): string[] {
  if (f.type === "tshirt") return f.options?.length ? f.options : TSHIRT_SIZES;
  return f.options ?? [];
}
