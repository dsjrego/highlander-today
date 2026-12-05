export const campaignTags = [
  ["utm_source", "utmSource"],
  ["utm_medium", "utmMedium"],
  ["utm_campaign", "utmCampaign"],
  ["utm_content", "utmContent"],
  ["utm_id", "utmId"],
] as const;

export function sanitizeCampaignTag(value: unknown) {
  if (typeof value !== "string") return null;
  const tag = value.trim();
  return /^[\p{L}\p{N}][\p{L}\p{N}\p{M} ._~-]{0,99}$/u.test(tag) ? tag : null;
}
