import type { Issue, Photo, PhotoStage } from "./types";

export const PHOTO_STAGES: Record<PhotoStage, string> = { before: "発見時", after: "直し後" };

export function getPhoto(issue: Issue, stage: PhotoStage): Photo | null {
  return issue.photos?.[stage] ?? null;
}

export function isPhoto(value: unknown): value is Photo {
  if (typeof value !== "object" || value === null) return false;
  if ("kind" in value && value.kind === "sample" && "variant" in value) {
    return (
      typeof value.variant === "number" &&
      Number.isInteger(value.variant) &&
      value.variant >= 1 &&
      value.variant <= 6
    );
  }
  return (
    "kind" in value &&
    value.kind === "local" &&
    "dataUrl" in value &&
    typeof value.dataUrl === "string" &&
    value.dataUrl.length <= 185_000 &&
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value.dataUrl)
  );
}

export function setPhoto(issue: Issue, stage: PhotoStage, photo: Photo | null): Issue {
  const photos = { ...issue.photos };
  if (photo) photos[stage] = photo;
  else delete photos[stage];
  return { ...issue, photos };
}
