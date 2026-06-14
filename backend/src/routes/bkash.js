const router = require('express').Router();
const { auth } = require('../middleware/auth');
const axios = require('axios');
const { query } = require('../../config/database');

const getBkashToken = async () => {
  const r = await axios.post(
    `${process.env.BKASH_BASE_URL}/tokenized/checkout/token/grant`,
    { app_key: process.env.BKASH_APP_KEY, app_secret: process.env.BKASH_APP_SECRET },
    { headers: { username: process.env.BKASH_USERNAME, password: process.env.BKASH_PASSWORD, 'Content-Type': 'application/json' } }
  );
  return r.data.id_token;
};

router.post('/create-payment', auth, async (req, res) => {
  try {
    const { amount, invoice_id, customer_id } = req.body;
    const token = await getBkashToken();
    const r = await axios.post(
      `${process.env.BKASH_BASE_URL}/tokenized/checkout/create`,
      { mode:'0011', payerReference:customer_id, callbackURL:`${process.env.FRONTEND_URL}/payment/bkash/callback`, amount:String(amount), currency:'BDT', intent:'sale', merchantInvoiceNumber:invoice_id },
      { headers: { Authorization:token, 'X-APP-Key':process.env.BKASH_APP_KEY, 'Content-Type':'application/json' } }
    );
    res.json(r.data);
  } catch(e) { res.status(500).json({ error: 'bKash payment initiation failed' }); }
});

router.post('/execute-payment', auth, async (req, res) => {
  try {
    const { paymentID } = req.body;
    const token = await getBkashToken();
    const r = await axios.post(
      `${process.env.BKASH_BASE_URL}/tokenized/checkout/execute`,
      { paymentID },
      { headers: { Authorization:token, 'X-APP-Key':process.env.BKASH_APP_KEY, 'Content-Type':'application/json' } }
    );
    if (r.data.statusCode === '0000') {
      await query(
        `INSERT INTO payments (customer_id,amount,method,transaction_id,gateway_response,status) VALUES ($1,$2,'bkash',$3,$4,'completed')`,
        [r.data.payerReference, r.data.amount, r.data.trxID, JSON.stringify(r.data)]
      );
    }
    res.json(r.data);
  } catch(e) { res.status(500).json({ error: 'bKash execution failed' }); }
});
module.exports = router;
