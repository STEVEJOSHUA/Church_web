import { z } from "zod";

export function firstZodMessage(err: z.ZodError): string {
  const e = err.errors[0];
  const prefix = e.path.length ? `${e.path.join(".")}: ` : "";
  return `${prefix}${e.message}`;
}

/** First error message per dotted path (e.g. `address.street`, `0.name`). */
export function zodErrorToFieldErrors(error: z.ZodError): Record<string, string> {
  const map: Record<string, string> = {};
  for (const iss of error.issues) {
    const key = iss.path.length ? iss.path.map(String).join(".") : "_root";
    if (map[key] === undefined) {
      map[key] = iss.message;
    }
  }
  return map;
}

export type FieldValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; fieldErrors: Record<string, string> };

export function validateWithFields<T>(schema: z.ZodType<T>, data: unknown): FieldValidationResult<T> {
  const r = schema.safeParse(data);
  if (r.success) return { ok: true as const, data: r.data };
  return { ok: false as const, fieldErrors: zodErrorToFieldErrors(r.error) };
}

export function withoutFieldErrors(prev: Record<string, string>, ...paths: string[]): Record<string, string> {
  const n = { ...prev };
  for (const p of paths) delete n[p];
  return n;
}

export type ValidationResult<T> = { ok: true; data: T } | { ok: false; message: string };

export function validateForm<T>(schema: z.ZodType<T>, data: unknown): ValidationResult<T> {
  const r = schema.safeParse(data);
  if (!r.success) return { ok: false as const, message: firstZodMessage(r.error) };
  return { ok: true as const, data: r.data };
}

export const addressSchema = z.object({
  street: z.string().trim().min(1, "Street is required"),
  city: z.string().trim().min(1, "City is required"),
  state: z.string().trim().min(1, "State is required"),
  zip: z.string().trim().min(1, "ZIP is required"),
});

export const householdPayloadSchema = z.object({
  name: z.string().trim().min(1, "Household name is required"),
  address: addressSchema,
  phone: z.string().trim().min(1, "Phone is required"),
  email: z.string().trim().email("Valid email is required"),
  headOfHousehold: z.string().trim().min(1, "Head of household is required"),
});

export const personPayloadSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required"),
  lastName: z.string().trim().min(1, "Last name is required"),
  email: z.string().trim().email("Valid email is required"),
  phone: z.string().trim().min(1, "Phone is required"),
  mobilePhone: z.string().optional(),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Birth date must be YYYY-MM-DD"),
  gender: z.enum(["male", "female"]),
  maritalStatus: z.enum(["single", "married", "widowed", "divorced"]),
  householdId: z.string().optional(),
  role: z.enum(["head", "spouse", "child", "parent", "relative"]),
  groups: z.array(z.string()),
  address: addressSchema,
  joinDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Join date must be YYYY-MM-DD"),
  isActive: z.boolean(),
  notes: z.string().optional(),
});

export const portalPasswordSchema = z.string().trim().min(8, "Portal password must be at least 8 characters");

export const groupFormPayloadSchema = z.object({
  name: z.string().trim().min(1, "Group name is required"),
  description: z.string().trim().min(1, "Description is required"),
  category: z.string().trim().min(1, "Category is required"),
  leaderId: z.string().optional(),
  trackAttendance: z.boolean(),
  tags: z.array(z.string()),
});

export const eventPayloadSchema = z
  .object({
    title: z.string().trim().min(1, "Title is required"),
    description: z.string().trim().min(1, "Description is required"),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Start date must be YYYY-MM-DD"),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "End date must be YYYY-MM-DD"),
    startTime: z.string().trim().min(1, "Start time is required"),
    endTime: z.string().trim().min(1, "End time is required"),
    location: z.object({
      name: z.string().trim().min(1, "Location name is required"),
      address: z.string().trim().min(1, "Location address is required"),
      city: z.string().trim().min(1, "City is required"),
      state: z.string().trim().min(1, "State is required"),
    }),
    category: z.string().trim().min(1, "Category is required"),
    capacity: z.number().int().positive().optional(),
    isPublic: z.boolean(),
    requiresRSVP: z.boolean(),
    groupId: z.string().optional(),
    status: z.enum(["upcoming", "ongoing", "completed", "cancelled"]),
  })
  .superRefine((val, ctx) => {
    if (val.endDate < val.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "End date must be on or after start date",
        path: ["endDate"],
      });
    }
  });

export const taskPayloadSchema = z.object({
  title: z.string().trim().min(1, "Title is required"),
  description: z.string().trim().min(1, "Description is required"),
  status: z.enum(["open", "in-progress", "completed", "cancelled"]),
  priority: z.enum(["low", "medium", "high"]),
  assignedToType: z.enum(["person", "group"]),
  assignedToId: z.string().trim().min(1, "Assignee is required"),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Due date must be YYYY-MM-DD"),
});

export const announcementBodySchema = z.object({
  title: z.string().trim().min(1, "Title is required"),
  message: z.string().trim().min(1, "Message is required"),
  priority: z.enum(["normal", "important", "urgent"]),
  imageUrl: z.string().optional(),
});

export const settingsGeneralSchema = z.object({
  churchName: z.string().trim().min(1, "Church name is required"),
  contactEmail: z.string().trim().email("Valid contact email is required"),
  phone: z.string().trim().min(1, "Phone is required"),
  website: z.string().trim(),
  address: z.string().trim().min(1, "Address is required"),
});

export const serviceTimeRowSchema = z.object({
  name: z.string().trim().min(1, "Service name is required"),
  day: z.string().trim().min(1, "Day is required"),
  startTime: z.string().trim().min(1, "Start time is required"),
  endTime: z.string().trim().min(1, "End time is required"),
});

export const serviceTimesArraySchema = z.array(serviceTimeRowSchema);

export const adminUserCreateSchema = z.object({
  email: z.string().trim().email("Valid email is required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  firstName: z.string().trim().min(1, "First name is required"),
  lastName: z.string().trim().min(1, "Last name is required"),
  admin: z.boolean(),
  personId: z.string().optional(),
  isActive: z.boolean(),
});

export const adminUserUpdateSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required"),
  lastName: z.string().trim().min(1, "Last name is required"),
  admin: z.boolean(),
  personId: z.string(),
  isActive: z.boolean(),
  password: z.string(),
}).superRefine((val, ctx) => {
  if (val.password.trim() !== "" && val.password.length < 8) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "New password must be at least 8 characters",
      path: ["password"],
    });
  }
});

export const userProfileUpdateSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required"),
  lastName: z.string().trim().min(1, "Last name is required"),
  email: z.string().trim().email("Valid email is required"),
  phone: z.string().trim().min(1, "Phone is required"),
  mobilePhone: z.string().optional(),
});

export const blessingRequestSchema = z.object({
  requestMessage: z.string().trim().min(1, "Please enter your prayer request"),
  requestImageUrl: z.string().optional(),
});

export const blessingReplySchema = z.object({
  adminReply: z.string().trim().min(1, "Response message is required"),
  adminReplyImageUrl: z.string().optional(),
});

export const loginFormSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});
