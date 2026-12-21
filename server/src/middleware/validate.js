export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source]);

  if (!result.success) {
    return next(result.error);
  }

  // Express 5 makes req.query a read-only getter, so store validated values safely
  req.validated = req.validated ?? {};
  req.validated[source] = result.data;

  if (source === 'body') {
    req.body = result.data;
  }

  return next();
};
