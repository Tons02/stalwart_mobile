type ApiError = {
  detail: string;
  source?: {
    pointer?: string;
  };
};

type SetErrorFn = (field: any, error: { message: string }) => void;

export function mapApiErrorsToForm(
  errors: ApiError[],
  setError: SetErrorFn,
): void {
  errors.forEach((err) => {
    const raw = err.source?.pointer ?? "";
    const field = raw.replace(/^\//, "").replace(/\//g, ".");
    if (field) {
      setError(field, { message: err.detail });
    }
  });
}

// Helper to extract and map in one call — use this in your catch blocks
export function handleApiFormErrors(
  err: any,
  setError: SetErrorFn,
): string | null {
  const apiErrors: ApiError[] = err?.data?.errors;
  if (Array.isArray(apiErrors) && apiErrors.length > 0) {
    mapApiErrorsToForm(apiErrors, setError);
    return apiErrors[0]?.detail ?? "Validation failed.";
  }
  return err?.data?.message ?? null;
}
