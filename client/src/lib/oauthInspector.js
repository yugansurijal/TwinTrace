/**
 * Pure, in-memory Google OAuth authorization URL parser.
 * Never opens, fetches, logs, or stores the pasted URL.
 */

const STANDARD_SCOPES = {
  openid: "Verify your identity (OpenID)",
  email: "View your email address",
  profile: "View your basic profile info (name and photo)"
};

const REVIEW_SCOPES = {
  offline_access: "Keep access when you are offline (refresh token)",
  "https://www.googleapis.com/auth/userinfo.email": "View your email address",
  "https://www.googleapis.com/auth/userinfo.profile": "View your basic profile info",
  "https://www.googleapis.com/auth/gmail.readonly": "Read your Gmail messages",
  "https://www.googleapis.com/auth/gmail.send": "Send emails as you",
  "https://www.googleapis.com/auth/gmail.modify": "Read, compose, and modify your Gmail",
  "https://www.googleapis.com/auth/drive": "See, edit, create, and delete all Google Drive files",
  "https://www.googleapis.com/auth/drive.readonly": "View all your Google Drive files",
  "https://www.googleapis.com/auth/drive.file": "Access Google Drive files opened with this app",
  "https://www.googleapis.com/auth/calendar": "See, edit, and delete your Google Calendar events",
  "https://www.googleapis.com/auth/calendar.readonly": "View your Google Calendar events",
  "https://www.googleapis.com/auth/contacts.readonly": "View your Google Contacts",
  "https://www.googleapis.com/auth/youtube.readonly": "View your YouTube account"
};

export function classifyScope(scope) {
  if (Object.prototype.hasOwnProperty.call(STANDARD_SCOPES, scope)) {
    return {
      scope,
      description: STANDARD_SCOPES[scope],
      status: "Standard"
    };
  }
  if (Object.prototype.hasOwnProperty.call(REVIEW_SCOPES, scope)) {
    return {
      scope,
      description: REVIEW_SCOPES[scope],
      status: "Review needed"
    };
  }
  return {
    scope,
    description: "Unknown",
    status: "Unknown"
  };
}

export function parseGoogleAuthUrl(rawUrl) {
  const trimmed = typeof rawUrl === "string" ? rawUrl.trim() : "";
  if (!trimmed) return { error: null, result: null };

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { error: "Enter a valid URL starting with https:// or http://.", result: null };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { error: "Only http:// or https:// authorization URLs can be inspected.", result: null };
  }

  const rawScopes = (parsed.searchParams.get("scope") || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const uniqueScopes = [...new Set(rawScopes)];
  const scopes = uniqueScopes.map(classifyScope);

  return {
    error: null,
    result: {
      host: parsed.hostname,
      redirectUri: parsed.searchParams.get("redirect_uri") || "Not specified",
      clientId: parsed.searchParams.get("client_id") || "Not specified",
      responseType: parsed.searchParams.get("response_type") || "Not specified",
      scopes,
      hasReviewNeeded: scopes.some((s) => s.status === "Review needed"),
      hasUnknown: scopes.some((s) => s.status === "Unknown")
    }
  };
}
