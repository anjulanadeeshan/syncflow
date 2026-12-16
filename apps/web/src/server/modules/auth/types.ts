export type PublicUser = {
  id: string;
  email: string;
  name: string;
  timezone: string;
  createdAt: Date;
  updatedAt: Date;
};

export type Session = { user: PublicUser; sessionId: string };

export type SessionCredentials = { user: PublicUser; accessToken: string; refreshToken: string };
