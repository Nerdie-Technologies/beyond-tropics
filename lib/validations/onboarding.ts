import { z } from 'zod'

export const BADGE_LANGUAGES = [
  'English',
  'Bahasa Malaysia',
  'Mandarin',
  'Cantonese',
  'Tamil',
  'Japanese',
  'Korean',
  'Arabic',
] as const

export const TARGET_MARKETS = ['International', 'Domestic', 'Corporate'] as const

export const tourGuideSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name.'),
  icNumber: z
    .string()
    .trim()
    .regex(/^\d{6}-\d{2}-\d{4}$/, 'Use the format YYMMDD-PB-####.'),
  age: z.coerce.number().int().min(18, 'You must be at least 18.').max(100),
  phone: z.string().trim().min(8, 'Enter a valid phone number.'),
  tgLicenseNumber: z.string().trim().min(3, 'Enter your TG license number.'),
  badgeLanguages: z.array(z.enum(BADGE_LANGUAGES)).min(1, 'Select at least one language.'),
  employmentType: z.enum(['part_time', 'full_time'], {
    error: 'Select your employment type.',
  }),
  targetMarkets: z.array(z.enum(TARGET_MARKETS)).min(1, 'Select at least one target market.'),
  bio: z.string().trim().max(1000).optional().or(z.literal('')),
})

export const explorerSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name.'),
  phone: z.string().trim().min(8, 'Enter a valid phone number.'),
  age: z.coerce.number().int().min(0).max(120),
  country: z.string().trim().min(2, 'Enter your country.'),
  travelStyle: z.enum(['solo', 'group', 'family', 'couple'], {
    error: 'Select a travel style.',
  }),
  plannedVisitDate: z.string().min(1, 'Select a planned visit date.'),
  searchDestinations: z.string().trim().max(350).optional().or(z.literal('')),
  groupAgeRange: z.string().trim().max(80).optional().or(z.literal('')),
  groupType: z.enum(['individual', 'group']),
  dietaryRequirements: z.string().trim().max(300).optional().or(z.literal('')),
  specialRequirements: z.string().trim().max(500).optional().or(z.literal('')),
  budgetPerPerson: z.preprocess(
    (value) => value === '' || value === null ? null : Number(value),
    z.number().finite().min(0).max(100000).nullable(),
  ),
  numPax: z.coerce.number().int().min(1).max(100),
})

export type TourGuideInput = z.infer<typeof tourGuideSchema>
export type ExplorerInput = z.infer<typeof explorerSchema>
