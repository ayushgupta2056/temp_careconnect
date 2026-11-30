import { describe, expect, it } from "vitest";
import {
  attendeeValidator,
  contactValidator,
  DEFAULT_FORM_FIELDS,
  INSTAGRAM_RE,
  normaliseInstagram,
  normalisePhone,
  PHONE_RE,
  type FormField,
} from "@/lib/form-schema";

const CATEGORY_IDS = ["cat_5k", "cat_10k"];

const PACE_GROUP: FormField = {
  key: "pace_group",
  label: "Pace group",
  type: "dropdown",
  builtin: false,
  required: true,
  hidden: false,
  options: ["Easy", "Steady", "Fast"],
};
const TSHIRT: FormField = {
  key: "tshirt",
  label: "T-shirt size",
  type: "tshirt",
  builtin: false,
  required: false,
  hidden: false,
};
const HIDDEN_REQUIRED: FormField = {
  key: "emergency_contact",
  label: "Emergency contact",
  type: "short_text",
  builtin: false,
  required: true,
  hidden: true,
};

const FIELDS: FormField[] = [...DEFAULT_FORM_FIELDS, PACE_GROUP, TSHIRT, HIDDEN_REQUIRED];

const VALID = {
  full_name: "Asha Rao",
  age: "29",
  instagram: "@Run.Club",
  run_category: "cat_5k",
  pace_group: "Steady",
  tshirt: "M",
};

function omit<T extends Record<string, unknown>>(o: T, ...keys: string[]) {
  return Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));
}

function issues(input: Record<string, unknown>, fields = FIELDS) {
  const r = attendeeValidator(fields, CATEGORY_IDS).safeParse(input);
  return r.success ? [] : r.error.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
}

function messagesFor(input: Record<string, unknown>, key: string, fields = FIELDS) {
  return issues(input, fields)
    .filter((i) => i.path === key)
    .map((i) => i.message);
}

describe("normaliseInstagram", () => {
  it.each([
    ["@Run.Club", "run.club"],
    ["https://instagram.com/chal.dod/", "chal.dod"],
    ["https://www.instagram.com/Chal.Dod", "chal.dod"],
    ["http://instagram.com/chal_dod/?hl=en", "chal_dod"],
    ["  @@chaldod  ", "chaldod"],
    ["chaldod", "chaldod"],
    ["", ""],
    ["   ", ""],
  ])("%j -> %j", (input, expected) => {
    expect(normaliseInstagram(input)).toBe(expected);
  });
});

describe("INSTAGRAM_RE", () => {
  it("accepts valid handles", () => {
    for (const ok of ["run.club", "chal_dod", "a", "a".repeat(30), "run.club_2024"]) expect(INSTAGRAM_RE.test(ok), ok).toBe(true);
  });
  it("rejects invalid handles", () => {
    for (const bad of ["..bad", "a..b", ".lead", "trail.", "a b", "a".repeat(31), "bad!", "hé"]) {
      expect(INSTAGRAM_RE.test(bad), bad).toBe(false);
    }
  });
});

describe("normalisePhone", () => {
  it.each([
    ["9876543210", "+919876543210"],
    ["98765 43210", "+919876543210"],
    ["+91 98765 43210", "+919876543210"],
    ["+91-9876543210", "+919876543210"],
    ["919876543210", "+919876543210"],
    ["6123456789", "+916123456789"],
  ])("%j -> %s", (input, expected) => {
    expect(normalisePhone(input)).toBe(expected);
  });

  it("leaves numbers that are not Indian mobiles untouched (trimmed)", () => {
    expect(normalisePhone(" 5876543210 ")).toBe("5876543210");
    expect(normalisePhone("12345")).toBe("12345");
  });

  it("PHONE_RE rejects numbers starting with 0-5 and wrong lengths", () => {
    for (const bad of ["5876543210", "0876543210", "1876543210", "987654321", "98765432101", "+92 9876543210"]) {
      expect(PHONE_RE.test(bad.replace(/\s/g, "")), bad).toBe(false);
    }
  });
});

describe("contactValidator", () => {
  it("normalises email and phone", () => {
    expect(contactValidator.parse({ email: "Asha@Example.COM", phone: "98765 43210" })).toEqual({
      email: "asha@example.com",
      phone: "+919876543210",
    });
  });

  it("trims surrounding whitespace from email before validating", () => {
    expect(contactValidator.parse({ email: "  asha@example.com ", phone: "+91-9876543210" })).toEqual({
      email: "asha@example.com",
      phone: "+919876543210",
    });
  });

  it("rejects a 5xxxxxxxxx phone", () => {
    const r = contactValidator.safeParse({ email: "asha@example.com", phone: "5876543210" });
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => i.message)).toContain("Enter a valid 10-digit Indian mobile number");
  });

  it("rejects an invalid email", () => {
    const r = contactValidator.safeParse({ email: "not-an-email", phone: "9876543210" });
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => i.message)).toContain("Enter a valid email");
  });
});

describe("attendeeValidator", () => {
  it("accepts valid input and normalises it", () => {
    const r = attendeeValidator(FIELDS, CATEGORY_IDS).safeParse(VALID);
    expect(r.success).toBe(true);
    expect(r.data).toEqual({
      full_name: "Asha Rao",
      age: 29, // coerced to a number
      instagram: "run.club", // "@Run.Club" normalised
      run_category: "cat_5k",
      pace_group: "Steady",
      tshirt: "M",
    });
  });

  it("allows optional fields to be blank or absent", () => {
    expect(issues({ ...VALID, instagram: "", tshirt: "" })).toEqual([]);
    expect(issues(omit(VALID, "instagram", "tshirt"))).toEqual([]);
  });

  it("trims text answers", () => {
    const r = attendeeValidator(FIELDS, CATEGORY_IDS).parse({ ...VALID, full_name: "  Asha Rao  " });
    expect(r.full_name).toBe("Asha Rao");
  });

  it("missing required text fails with the field's message", () => {
    expect(messagesFor({ ...VALID, full_name: "" }, "full_name")).toContain("Full name is required");
    expect(messagesFor({ ...VALID, full_name: "   " }, "full_name")).toContain("Full name is required");
  });

  it("missing required custom dropdown fails with the field's message", () => {
    expect(messagesFor({ ...VALID, pace_group: "" }, "pace_group")).toContain("Pace group is required");
  });

  it("an absent required key still fails on that field", () => {
    expect(messagesFor(omit(VALID, "pace_group"), "pace_group").length).toBeGreaterThan(0);
  });

  it("custom dropdown rejects an option that is not in the list", () => {
    expect(messagesFor({ ...VALID, pace_group: "Sprint" }, "pace_group")).toEqual(["Pick a valid pace group"]);
  });

  it("tshirt field uses the default sizes", () => {
    expect(issues({ ...VALID, tshirt: "XXL" })).toEqual([]);
    expect(messagesFor({ ...VALID, tshirt: "XXXL" }, "tshirt")).toEqual(["Pick a valid t-shirt size"]);
  });

  it("full name enforces min/max length", () => {
    expect(messagesFor({ ...VALID, full_name: "A" }, "full_name")).toEqual(["Full name is too short"]);
    expect(messagesFor({ ...VALID, full_name: "A".repeat(81) }, "full_name")).toEqual(["Full name is too long"]);
    expect(issues({ ...VALID, full_name: "A".repeat(80) })).toEqual([]);
  });

  it("age out of range fails", () => {
    expect(messagesFor({ ...VALID, age: "4" }, "age")).toEqual(["Age must be at least 5"]);
    expect(messagesFor({ ...VALID, age: "101" }, "age")).toEqual(["Age must be at most 100"]);
    expect(issues({ ...VALID, age: "5" })).toEqual([]);
    expect(issues({ ...VALID, age: 100 })).toEqual([]);
  });

  it("age must be a whole number", () => {
    expect(messagesFor({ ...VALID, age: "29.5" }, "age")).toEqual(["Age must be a whole number"]);
    expect(messagesFor({ ...VALID, age: "abc" }, "age")).toEqual(["Age must be a number"]);
  });

  it("unknown run_category fails", () => {
    expect(messagesFor({ ...VALID, run_category: "cat_marathon" }, "run_category")).toEqual(["Pick a run type"]);
  });

  it("rejects invalid instagram handles", () => {
    for (const bad of ["..bad", "a b"]) {
      expect(messagesFor({ ...VALID, instagram: bad }, "instagram"), bad).toEqual([
        "That doesn't look like an Instagram handle",
      ]);
    }
  });

  it("normalises an instagram URL", () => {
    const r = attendeeValidator(FIELDS, CATEGORY_IDS).parse({ ...VALID, instagram: "https://instagram.com/chal.dod/" });
    expect(r.instagram).toBe("chal.dod");
  });

  it("supports making the built-in instagram field required", () => {
    const fields = FIELDS.map((f) => (f.key === "instagram" ? { ...f, required: true } : f));
    expect(messagesFor({ ...VALID, instagram: "" }, "instagram", fields)).toContain("Instagram ID is required");
    expect(issues({ ...VALID, instagram: "@chal.dod" }, fields)).toEqual([]);
  });

  it("ignores hidden fields, even when required, and strips their values", () => {
    expect(issues(VALID)).toEqual([]); // emergency_contact (hidden + required) is absent
    const r = attendeeValidator(FIELDS, CATEGORY_IDS).parse({ ...VALID, emergency_contact: "x" });
    expect(r).not.toHaveProperty("emergency_contact");
  });

  it("hiding a built-in field removes its requirement", () => {
    const fields = FIELDS.map((f) => (f.key === "age" ? { ...f, hidden: true } : f));
    expect(issues(omit(VALID, "age"), fields)).toEqual([]);
  });
});
