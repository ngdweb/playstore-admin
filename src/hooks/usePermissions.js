import { useAuth } from "../context/AuthContext";

// Entities that were visible to everyone before they became permission-gated.
// If a user's stored profile predates the change (the key is absent entirely),
// fall back to allowing `view` rather than silently revoking their access.
// Once an admin saves that user, the explicit stored value takes over.
const LEGACY_VIEW_DEFAULT = { portfolio: true };

export function usePermissions() {
  const { profile } = useAuth();
  const isAdmin = profile?.role === "admin";

  const can = (entity, action) => {
    if (isAdmin) return true;
    const entityPerms = profile?.permissions?.[entity];
    if (!entityPerms && action === "view" && LEGACY_VIEW_DEFAULT[entity]) return true;
    return entityPerms?.[action] === true;
  };

  const isFieldVisible = (entity, fieldKey) =>
    isAdmin || !(profile?.permissions?.[entity]?.hiddenFields ?? []).includes(fieldKey);

  const visibleFields = (entity, fields) =>
    fields.filter((f) => isFieldVisible(entity, f.key));

  return { isAdmin, can, isFieldVisible, visibleFields };
}
