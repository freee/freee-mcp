import { z } from 'zod';

export type Credentials = {
  clientId: string;
  clientSecret: string;
  callbackPort: number;
};

export type OAuthResult = {
  accessToken: string;
  refreshToken: string;
};

export type SelectedCompany = {
  id: number;
  name: string | null;
  displayName: string;
  role?: string;
};

const CompanySchema = z.object({
  id: z.number(),
  name: z.string().nullable(),
  name_kana: z.string().nullable().optional(),
  display_name: z.string(),
  // freee account API does not return the role
  role: z.string().optional(),
});

export type Company = z.infer<typeof CompanySchema>;
