

export type DemoResult =
  | { data: unknown }
  | { error: { status: number; data: unknown } };

export interface ParsedRequest {
  method: string;
  path: string;
  query: URLSearchParams;
  body: Record<string, unknown>;
  formData: FormData | null;
}
