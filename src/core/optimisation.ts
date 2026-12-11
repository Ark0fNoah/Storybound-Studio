export interface OptimisationOptions {
  format: "image/webp" | "image/png" | "image/jpeg";
  quality: number;
  edge: number;
}
export interface Candidate {
  blob: Blob;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
}

//───────────────────────────────────────
// Function/feature: Measure source savings and preserve aspect ratio
//───────────────────────────────────────
export function savings(before: number, after: number) {
  return {
    bytes: before - after,
    percent: before > 0 ? ((before - after) / before) * 100 : 0,
  };
}
//───────────────────────────────────────
// Function/feature: Constrain the longest edge without upsampling
//───────────────────────────────────────
export function dimensions(width: number, height: number, edge: number) {
  const scale = edge > 0 ? Math.min(1, edge / Math.max(width, height)) : 1;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}
