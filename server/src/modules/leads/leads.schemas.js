import { z } from 'zod';

// Must match the "Service" options in the client's contact form.
export const SERVICE_OPTIONS = [
  'Artificial Intelligence',
  'Machine Learning',
  'Software Development',
  'Web Development',
  'App Development',
  'Cyber Security',
  'Digital Marketing',
];

const singleLine = (max, label) =>
  z
    .string({ error: `${label} is required.` })
    .trim()
    .min(1, `${label} is required.`)
    .max(max, `${label} must be at most ${max} characters.`)
    .regex(/^[^\r\n]*$/, `${label} must be a single line.`);

const email = z.string({ error: 'Email is required.' }).trim().max(254).pipe(z.email('Please enter a valid email.'));

export const enquiryBody = z.object({
  name: singleLine(120, 'Name'),
  email,
  phone: z
    .string()
    .trim()
    .max(40)
    .regex(/^[+\d\s().-]*$/, 'Phone number contains invalid characters.')
    .optional()
    .transform((v) => v || null),
  service: z.enum(SERVICE_OPTIONS, { error: 'Please choose a service from the list.' }),
  message: z.string({ error: 'Message is required.' }).trim().min(1, 'Message is required.').max(5000, 'Message is too long (5,000 characters max).'),
  // Honeypot: real visitors never see or fill this field.
  website: z.string().max(500).optional(),
});

export const newsletterBody = z.object({
  email: email.transform((v) => v.toLowerCase()),
});
