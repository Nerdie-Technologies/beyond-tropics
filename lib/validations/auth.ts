import { z } from 'zod'

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
})

export const signupSchema = z
  .object({
    email: z.string().trim().email('Enter a valid email address.'),
    password: z.string().min(8, 'Password must be at least 8 characters.'),
    confirmPassword: z.string().min(1, 'Confirm your password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  })

export type LoginInput = z.infer<typeof loginSchema>
export type SignupInput = z.infer<typeof signupSchema>

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.'),
    newPassword: z.string().min(8, 'Password must be at least 8 characters.'),
    confirmPassword: z.string().min(1, 'Confirm your new password.'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: 'Choose a password you are not using now.',
    path: ['newPassword'],
  })

export const changeEmailSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.').max(254, 'That email address is too long.'),
})

/** A phone number written any common way: digits, spaces, brackets, dashes and a leading +. */
export const phoneSchema = z.object({
  phone: z
    .string()
    .trim()
    .max(24, 'That phone number is too long.')
    .regex(/^\+?[0-9][0-9 ()-]{6,22}$/, 'Enter a phone number, such as +60 12-345 6789.')
    .refine((value) => value.replace(/\D/g, '').length >= 8, 'Enter a phone number with at least 8 digits.'),
})
