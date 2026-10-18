export type Success<T> = { success: true; data: T; requestId: string };
export type Failure = {
  success: false;
  error: { code: string; message: string; fields?: Record<string, string[]> };
  requestId: string;
};
