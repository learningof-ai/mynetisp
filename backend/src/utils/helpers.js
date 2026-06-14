const { query } = require('../../config/database');

const generateCustomerCode = async () => {
  const setting = await query("SELECT value FROM settings WHERE key='customer_prefix'");
  const prefix = setting.rows[0]?.value || 'MNT';
  const result = await query(
    "SELECT customer_code FROM customers ORDER BY created_at DESC LIMIT 1"
  );
  let nextNum = 1001;
  if (result.rows[0]) {
    const lastNum = parseInt(result.rows[0].customer_code.replace(prefix, ''));
    if (!isNaN(lastNum)) nextNum = lastNum + 1;
  }
  return `${prefix}${nextNum}`;
};

const generateInvoiceNumber = async () => {
  const setting = await query("SELECT value FROM settings WHERE key='invoice_prefix'");
  const prefix = setting.rows[0]?.value || 'INV';
  const year = new Date().getFullYear();
  const month = String(new Date().getMonth() + 1).padStart(2, '0');
  const result = await query(
    "SELECT invoice_number FROM invoices ORDER BY created_at DESC LIMIT 1"
  );
  let nextNum = 1;
  if (result.rows[0]) {
    const parts = result.rows[0].invoice_number.split('-');
    const lastNum = parseInt(parts[parts.length - 1]);
    if (!isNaN(lastNum)) nextNum = lastNum + 1;
  }
  return `${prefix}-${year}${month}-${String(nextNum).padStart(4, '0')}`;
};

const generateTicketNumber = async () => {
  const setting = await query("SELECT value FROM settings WHERE key='ticket_prefix'");
  const prefix = setting.rows[0]?.value || 'TKT';
  const result = await query(
    "SELECT ticket_number FROM tickets ORDER BY created_at DESC LIMIT 1"
  );
  let nextNum = 1001;
  if (result.rows[0]) {
    const lastNum = parseInt(result.rows[0].ticket_number.replace(prefix + '-', ''));
    if (!isNaN(lastNum)) nextNum = lastNum + 1;
  }
  return `${prefix}-${nextNum}`;
};

const formatCurrency = (amount) => `৳${parseFloat(amount || 0).toLocaleString('en-BD')}`;

const paginate = (page = 1, limit = 20) => {
  const p = Math.max(1, parseInt(page));
  const l = Math.min(100, Math.max(1, parseInt(limit)));
  return { limit: l, offset: (p - 1) * l };
};

module.exports = {
  generateCustomerCode,
  generateInvoiceNumber,
  generateTicketNumber,
  formatCurrency,
  paginate
};
