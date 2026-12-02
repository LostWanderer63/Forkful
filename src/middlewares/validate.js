const validate = ({ body, query }) => (req, res, next) => {
  if (body) req.body = body.parse(req.body ?? {});
  if (query) req.validQuery = query.parse(req.query ?? {});
  next();
};

module.exports = validate;
