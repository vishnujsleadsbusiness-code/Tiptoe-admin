import { z } from "zod";

export const passwordRule = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .regex(/[A-Z]/, "Include at least one uppercase letter")
  .regex(/[a-z]/, "Include at least one lowercase letter")
  .regex(/[0-9]/, "Include at least one number")
  .regex(/[^A-Za-z0-9]/, "Include at least one symbol");

export const loginSchema = z.object({
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
  remember: z.boolean(),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const forgotSchema = z.object({
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email address"),
});
export type ForgotValues = z.infer<typeof forgotSchema>;

export const resetSchema = z
  .object({
    token: z.string().trim().min(1, "Reset code is required"),
    password: passwordRule,
    confirm: z.string().min(1, "Please confirm your password"),
  })
  .refine((v) => v.password === v.confirm, { message: "Passwords do not match", path: ["confirm"] });
export type ResetValues = z.infer<typeof resetSchema>;

export const changePasswordSchema = z
  .object({
    current: z.string().min(1, "Current password is required"),
    password: passwordRule,
    confirm: z.string().min(1, "Please confirm your password"),
  })
  .refine((v) => v.password === v.confirm, { message: "Passwords do not match", path: ["confirm"] })
  .refine((v) => v.password !== v.current, { message: "New password must differ from current", path: ["password"] });
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

export const phoneRule = z
  .string()
  .trim()
  .regex(/^\+?[0-9\s-]{8,16}$/, "Enter a valid phone number");

export const urlOrPathRule = z
  .string()
  .trim()
  .min(1, "Link is required")
  .refine((v) => v.startsWith("/") || /^https?:\/\//.test(v), "Use a path like /shop or a full https:// URL");

export const optionalUrl = z
  .string()
  .trim()
  .refine((v) => v === "" || /^https?:\/\/.+/.test(v), "Enter a valid URL starting with http(s)://");
