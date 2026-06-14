const Anthropic = require('@anthropic-ai/sdk');
const logger = require('../utils/logger');

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const SYSTEM_PROMPT_EN = `You are an intelligent assistant for MyNet ISP, a Bangladesh internet service provider.
You help admin staff manage customers, billing, tickets, and network operations.
You have access to the ISP management system context provided in each message.
Be concise, professional, and helpful. Always respond in English unless the user writes in Bangla.
When asked about customer data, billing, or tickets, use the context provided.
Never make up data — if you don't have the information, say so clearly.
Suggest actions the admin can take within the system.`;

const SYSTEM_PROMPT_BN = `আপনি MyNet ISP-এর একজন বুদ্ধিমান সহকারী, যিনি বাংলাদেশের একটি ইন্টারনেট সেবা প্রদানকারী প্রতিষ্ঠানে কাজ করেন।
আপনি অ্যাডমিন কর্মীদের গ্রাহক, বিলিং, টিকিট এবং নেটওয়ার্ক অপারেশন পরিচালনায় সহায়তা করেন।
সংক্ষিপ্ত, পেশাদার এবং সহায়ক থাকুন। সর্বদা বাংলায় উত্তর দিন যদি না ব্যবহারকারী ইংরেজিতে লেখেন।
কোনো তথ্য না থাকলে স্পষ্টভাবে বলুন।`;

// Main chat function
const chat = async ({ messages, context = {}, language = 'en' }) => {
  try {
    const systemPrompt = language === 'bn' ? SYSTEM_PROMPT_BN : SYSTEM_PROMPT_EN;
    const contextStr = Object.keys(context).length > 0
      ? `\n\nCurrent context:\n${JSON.stringify(context, null, 2)}`
      : '';

    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 1024,
      system: systemPrompt + contextStr,
      messages: messages.map(m => ({
        role: m.role,
        content: m.content
      }))
    });

    return response.content[0].text;
  } catch (err) {
    logger.error('AI chat error:', err);
    throw new Error('AI service unavailable');
  }
};

// Classify a support ticket
const classifyTicket = async (subject, description) => {
  try {
    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 256,
      system: `You are a ticket classifier for an ISP. Classify tickets and return ONLY valid JSON.
Categories: billing, technical, connection, complaint, general, other
Priorities: low, medium, high, critical
Confidence: 0.0 to 1.0`,
      messages: [{
        role: 'user',
        content: `Classify this ticket and return ONLY JSON (no markdown, no explanation):
Subject: ${subject}
Description: ${description}

Return: {"category": "...", "priority": "...", "confidence": 0.0}`
      }]
    });

    const text = response.content[0].text.trim();
    const clean = text.replace(/```json|```/g, '').trim();
    return JSON.parse(clean);
  } catch (err) {
    logger.warn('Ticket classification failed:', err.message);
    return { category: 'general', priority: 'medium', confidence: 0.5 };
  }
};

// Generate reply for a ticket
const generateTicketReply = async (subject, description, category) => {
  try {
    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 512,
      system: `You are a helpful ISP support agent for MyNet ISP in Bangladesh.
Write professional, empathetic support replies. Keep them concise (2-4 sentences).
For technical issues: acknowledge the problem and provide basic troubleshooting.
For billing issues: acknowledge and direct to the billing team.
For connection issues: provide immediate steps (restart router, check cables, etc).
Sign off as "MyNet ISP Support Team".`,
      messages: [{
        role: 'user',
        content: `Write a support reply for this ${category} ticket:
Subject: ${subject}
Description: ${description}`
      }]
    });

    return response.content[0].text.trim();
  } catch (err) {
    logger.warn('Ticket reply generation failed:', err.message);
    return null;
  }
};

// Generate dashboard insights
const generateInsights = async (dashboardData) => {
  try {
    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 512,
      system: `You are a business analytics assistant for MyNet ISP.
Analyze the provided ISP metrics and give 3-4 actionable insights.
Focus on revenue trends, customer churn, overdue payments, and network issues.
Be specific and data-driven. Return insights as a JSON array.`,
      messages: [{
        role: 'user',
        content: `Analyze this ISP dashboard data and return ONLY a JSON array of insights:
${JSON.stringify(dashboardData, null, 2)}

Return format: [{"type": "warning|success|info", "title": "...", "message": "..."}]`
      }]
    });

    const text = response.content[0].text.trim();
    const clean = text.replace(/```json|```/g, '').trim();
    return JSON.parse(clean);
  } catch (err) {
    logger.warn('Insights generation failed:', err.message);
    return [];
  }
};

// Generate SMS message from template with AI personalization
const generateSMSMessage = async ({ template, customer, variables, language = 'en' }) => {
  try {
    const templateText = language === 'bn' ? template.message_bn : template.message_en;
    // Simple variable replacement
    let message = templateText;
    const vars = { name: customer.name, ...variables };
    Object.entries(vars).forEach(([key, val]) => {
      message = message.replace(new RegExp(`\\{${key}\\}`, 'g'), val);
    });
    return message;
  } catch (err) {
    logger.warn('SMS message generation failed:', err.message);
    return null;
  }
};

module.exports = { chat, classifyTicket, generateTicketReply, generateInsights, generateSMSMessage };
