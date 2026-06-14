const axios = require('axios');
const { query } = require('../../config/database');
const logger = require('../utils/logger');

const sendSMS = async ({ phone, type, customer, variables = {}, message_key, language }) => {
  try {
    // Get language preference
    const lang = language || customer?.sms_language || 'bn'; // Default Bangla for BD customers

    // Get template
    const templateResult = await query(
      'SELECT * FROM sms_templates WHERE type=$1 AND is_active=true LIMIT 1',
      [type]
    );
    const template = templateResult.rows[0];
    if (!template) {
      logger.warn(`SMS template not found for type: ${type}`);
      return { success: false, error: 'Template not found' };
    }

    // Build message from template
    const templateText = lang === 'bn' ? template.message_bn : template.message_en;
    let message = templateText;
    const vars = { name: customer?.name || '', ...variables };
    Object.entries(vars).forEach(([key, val]) => {
      message = message.replace(new RegExp(`\\{${key}\\}`, 'g'), String(val));
    });

    // Normalize phone number
    let normalizedPhone = phone.replace(/[^0-9]/g, '');
    if (normalizedPhone.startsWith('0')) normalizedPhone = '88' + normalizedPhone;
    if (!normalizedPhone.startsWith('88')) normalizedPhone = '88' + normalizedPhone;

    // Log in DB first
    const logResult = await query(
      `INSERT INTO sms_log (customer_id,phone,message,type,status,scheduled_at)
       VALUES ($1,$2,$3,$4,'pending',NOW()) RETURNING id`,
      [customer?.id, normalizedPhone, message, type]
    );
    const logId = logResult.rows[0].id;

    // Send via SSL Wireless (Bangladesh)
    if (process.env.SMS_API_TOKEN && process.env.NODE_ENV !== 'development') {
      try {
        const response = await axios.post(process.env.SMS_API_URL, {
          api_token: process.env.SMS_API_TOKEN,
          sid: process.env.SMS_SID,
          msisdn: normalizedPhone,
          sms: message,
          csms_id: logId,
        }, { timeout: 10000 });

        const gatewayMsgId = response.data?.data?.csms_id || response.data?.csms_id;
        await query(
          `UPDATE sms_log SET status='sent', gateway_message_id=$1, gateway_response=$2, sent_at=NOW() WHERE id=$3`,
          [gatewayMsgId, JSON.stringify(response.data), logId]
        );

        logger.info(`SMS sent to ${normalizedPhone} (type: ${type})`);
        return { success: true, message_id: logId, gateway_response: response.data };
      } catch (smsErr) {
        await query(
          `UPDATE sms_log SET status='failed', gateway_response=$1 WHERE id=$2`,
          [JSON.stringify({ error: smsErr.message }), logId]
        );
        logger.error(`SMS send failed to ${normalizedPhone}:`, smsErr.message);
        return { success: false, error: smsErr.message };
      }
    } else {
      // Development mode - just log
      await query(
        `UPDATE sms_log SET status='sent', sent_at=NOW() WHERE id=$1`,
        [logId]
      );
      logger.info(`[DEV] SMS would send to ${normalizedPhone}: ${message}`);
      return { success: true, message_id: logId, dev_message: message };
    }
  } catch (err) {
    logger.error('SMS service error:', err);
    return { success: false, error: err.message };
  }
};

const sendBulkSMS = async (recipients) => {
  const results = [];
  for (const recipient of recipients) {
    const result = await sendSMS(recipient);
    results.push({ phone: recipient.phone, ...result });
    await new Promise(r => setTimeout(r, 100)); // Rate limiting
  }
  return results;
};

const sendCustomSMS = async ({ phones, message, customer_id, type = 'custom' }) => {
  const results = [];
  for (const phone of phones) {
    let normalizedPhone = phone.replace(/[^0-9]/g, '');
    if (normalizedPhone.startsWith('0')) normalizedPhone = '88' + normalizedPhone;

    const logResult = await query(
      `INSERT INTO sms_log (customer_id,phone,message,type,status) VALUES ($1,$2,$3,$4,'pending') RETURNING id`,
      [customer_id, normalizedPhone, message, type]
    );
    const logId = logResult.rows[0].id;

    if (process.env.SMS_API_TOKEN && process.env.NODE_ENV !== 'development') {
      try {
        const response = await axios.post(process.env.SMS_API_URL, {
          api_token: process.env.SMS_API_TOKEN,
          sid: process.env.SMS_SID,
          msisdn: normalizedPhone,
          sms: message,
          csms_id: logId,
        }, { timeout: 10000 });
        await query(`UPDATE sms_log SET status='sent', sent_at=NOW() WHERE id=$1`, [logId]);
        results.push({ phone, success: true });
      } catch (err) {
        await query(`UPDATE sms_log SET status='failed' WHERE id=$1`, [logId]);
        results.push({ phone, success: false, error: err.message });
      }
    } else {
      await query(`UPDATE sms_log SET status='sent', sent_at=NOW() WHERE id=$1`, [logId]);
      logger.info(`[DEV] Custom SMS to ${normalizedPhone}: ${message}`);
      results.push({ phone, success: true });
    }
    await new Promise(r => setTimeout(r, 100));
  }
  return results;
};

module.exports = { sendSMS, sendBulkSMS, sendCustomSMS };
