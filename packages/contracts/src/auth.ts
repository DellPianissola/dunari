export type SessionMode = 'body' | 'cookie';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
  session?: SessionMode;
}

export interface RefreshPayload {
  refreshToken?: string;
}

export interface RefreshedTokens {
  accessToken: string;
  refreshToken?: string;
}

export interface SessionTokens extends RefreshedTokens {
  user: PublicUser;
}
