const getPaging = ({ page, limit }) => ({ limit, offset: (page - 1) * limit });

function sendPage(res, { rows, count }, { page, limit }) {
  res.json({
    success: true,
    data: rows,
    pagination: { page, limit, total: count, totalPages: Math.max(1, Math.ceil(count / limit)) },
  });
}

module.exports = { getPaging, sendPage };
