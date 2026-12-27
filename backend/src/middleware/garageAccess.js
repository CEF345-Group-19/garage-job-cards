export function requireGarageRoles(...allowedRoles) {
  return (req, res, next) => {
    const user = req.user;
    if (!user || !user.garageId) {
      return res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Sign in is required.' } });
    }
    if (!allowedRoles.includes(user.role)) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'You do not have permission to perform this action.' } });
    }
    return next();
  };
}

export function parseId(value) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

export function parsePagination(query) {
  const limit = query.limit === undefined ? 25 : Number(query.limit);
  const offset = query.offset === undefined ? 0 : Number(query.offset);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isInteger(offset) || offset < 0) return null;
  return { limit, offset };
}

export function badRequest(res, message) {
  return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message } });
}

export function handleDatabaseError(error, res) {
  if (error.code === '23505') {
    return res.status(409).json({ error: { code: 'DUPLICATE_RECORD', message: 'A record with one of those unique values already exists in this garage.' } });
  }
  console.error(error);
  return res.status(500).json({ error: { code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred.' } });
}
