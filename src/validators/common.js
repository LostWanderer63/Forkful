const { z } = require('zod');

const text = (min, max) => z.string().trim().min(min).max(max);

const optionalText = (max) => z.string().trim().max(max).optional().nullable();

const csvList = z
  .union([z.string(), z.array(z.string())])
  .transform((v) => (Array.isArray(v) ? v : v.split(',')).map((s) => s.trim().toLowerCase()).filter(Boolean));

const paginationFields = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
};
const paginationQuery = z.object(paginationFields);

module.exports = { z, text, optionalText, csvList, paginationFields, paginationQuery };
