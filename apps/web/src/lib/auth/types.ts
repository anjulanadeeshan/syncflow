export type User = {
  id: string;
  email: string;
  name: string;
  timezone: string;
  createdAt: string;
  updatedAt: string;
};

export type AuthResponse = { user: User };

export type ValidationDetail = {
  field: string;
  messages: string[];
};
