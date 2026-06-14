require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const { pool } = require('../../config/database');

const migrations = `
-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users / Staff table
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) UNIQUE NOT NULL,
  phone VARCHAR(20),
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'collector' CHECK (role IN ('admin','manager','collector','support')),
  is_active BOOLEAN DEFAULT TRUE,
  last_login TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Zones
CREATE TABLE IF NOT EXISTS zones (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(100) NOT NULL,
  description TEXT,
  nas_ip VARCHAR(45),
  nas_port INTEGER DEFAULT 1812,
  nas_secret VARCHAR(100),
  mikrotik_ip VARCHAR(45),
  mikrotik_user VARCHAR(100),
  mikrotik_pass VARCHAR(100),
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Packages / Plans
CREATE TABLE IF NOT EXISTS packages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(100) NOT NULL,
  description TEXT,
  bandwidth_down INTEGER NOT NULL,
  bandwidth_up INTEGER NOT NULL,
  bandwidth_unit VARCHAR(10) DEFAULT 'Mbps',
  price NUMERIC(10,2) NOT NULL,
  billing_cycle VARCHAR(20) DEFAULT 'monthly' CHECK (billing_cycle IN ('daily','weekly','monthly','yearly')),
  grace_days INTEGER DEFAULT 3,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Customers
CREATE TABLE IF NOT EXISTS customers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  customer_code VARCHAR(30) UNIQUE NOT NULL,
  name VARCHAR(150) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  phone_alt VARCHAR(20),
  email VARCHAR(150),
  address TEXT,
  nid VARCHAR(30),
  zone_id UUID REFERENCES zones(id),
  package_id UUID REFERENCES packages(id),
  username VARCHAR(100) UNIQUE,
  password_hash VARCHAR(255),
  mac_address VARCHAR(50),
  ip_address VARCHAR(45),
  balance NUMERIC(10,2) DEFAULT 0,
  status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active','suspended','expired','inactive','terminated')),
  auto_renew BOOLEAN DEFAULT TRUE,
  sms_enabled BOOLEAN DEFAULT TRUE,
  joined_at DATE DEFAULT CURRENT_DATE,
  expires_at DATE,
  last_payment_at TIMESTAMPTZ,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Invoices
CREATE TABLE IF NOT EXISTS invoices (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  invoice_number VARCHAR(30) UNIQUE NOT NULL,
  customer_id UUID NOT NULL REFERENCES customers(id),
  package_id UUID REFERENCES packages(id),
  amount NUMERIC(10,2) NOT NULL,
  discount NUMERIC(10,2) DEFAULT 0,
  tax NUMERIC(10,2) DEFAULT 0,
  total NUMERIC(10,2) NOT NULL,
  status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending','paid','partial','overdue','cancelled','refunded')),
  due_date DATE NOT NULL,
  paid_at TIMESTAMPTZ,
  billing_period_start DATE,
  billing_period_end DATE,
  notes TEXT,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Payments
CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  invoice_id UUID REFERENCES invoices(id),
  customer_id UUID NOT NULL REFERENCES customers(id),
  amount NUMERIC(10,2) NOT NULL,
  method VARCHAR(30) NOT NULL CHECK (method IN ('bkash','nagad','cash','bank','card','other')),
  transaction_id VARCHAR(100),
  gateway_response JSONB,
  status VARCHAR(20) DEFAULT 'completed' CHECK (status IN ('pending','completed','failed','refunded')),
  collected_by UUID REFERENCES users(id),
  notes TEXT,
  paid_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tickets
CREATE TABLE IF NOT EXISTS tickets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  ticket_number VARCHAR(20) UNIQUE NOT NULL,
  customer_id UUID REFERENCES customers(id),
  subject VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  category VARCHAR(50) DEFAULT 'general' CHECK (category IN ('billing','technical','connection','complaint','general','other')),
  priority VARCHAR(20) DEFAULT 'medium' CHECK (priority IN ('low','medium','high','critical')),
  status VARCHAR(20) DEFAULT 'open' CHECK (status IN ('open','in_progress','waiting','resolved','closed')),
  assigned_to UUID REFERENCES users(id),
  ai_classified BOOLEAN DEFAULT FALSE,
  ai_suggested_reply TEXT,
  ai_confidence NUMERIC(4,2),
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Ticket replies
CREATE TABLE IF NOT EXISTS ticket_replies (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  author_id UUID REFERENCES users(id),
  author_type VARCHAR(20) DEFAULT 'staff' CHECK (author_type IN ('staff','customer','ai','system')),
  message TEXT NOT NULL,
  is_internal BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- SMS Log
CREATE TABLE IF NOT EXISTS sms_log (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  customer_id UUID REFERENCES customers(id),
  phone VARCHAR(20) NOT NULL,
  message TEXT NOT NULL,
  type VARCHAR(30) DEFAULT 'general' CHECK (type IN ('due_reminder','payment_confirm','expiry_warning','suspension','renewal','otp','custom','general')),
  status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending','sent','failed','delivered')),
  gateway_message_id VARCHAR(100),
  gateway_response JSONB,
  scheduled_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- SMS Templates
CREATE TABLE IF NOT EXISTS sms_templates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(100) NOT NULL,
  type VARCHAR(30) NOT NULL,
  message_en TEXT NOT NULL,
  message_bn TEXT NOT NULL,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Activity log
CREATE TABLE IF NOT EXISTS activity_log (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id),
  entity_type VARCHAR(50),
  entity_id UUID,
  action VARCHAR(100) NOT NULL,
  details JSONB,
  ip_address INET,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Chat sessions (AI chatbot)
CREATE TABLE IF NOT EXISTS chat_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id),
  customer_id UUID REFERENCES customers(id),
  language VARCHAR(5) DEFAULT 'en',
  messages JSONB DEFAULT '[]',
  context JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id),
  title VARCHAR(255) NOT NULL,
  body TEXT,
  type VARCHAR(50) DEFAULT 'info',
  is_read BOOLEAN DEFAULT FALSE,
  link VARCHAR(255),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Settings
CREATE TABLE IF NOT EXISTS settings (
  key VARCHAR(100) PRIMARY KEY,
  value TEXT,
  type VARCHAR(20) DEFAULT 'string',
  description TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_customers_zone ON customers(zone_id);
CREATE INDEX IF NOT EXISTS idx_customers_status ON customers(status);
CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone);
CREATE INDEX IF NOT EXISTS idx_invoices_customer ON invoices(customer_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);
CREATE INDEX IF NOT EXISTS idx_payments_customer ON payments(customer_id);
CREATE INDEX IF NOT EXISTS idx_tickets_customer ON tickets(customer_id);
CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);
CREATE INDEX IF NOT EXISTS idx_sms_log_customer ON sms_log(customer_id);
CREATE INDEX IF NOT EXISTS idx_sms_log_status ON sms_log(status);
CREATE INDEX IF NOT EXISTS idx_activity_log_entity ON activity_log(entity_type, entity_id);
`;

const seedData = `
-- Default admin user (password: Admin@1234)
INSERT INTO users (name, email, phone, password_hash, role) VALUES
  ('System Admin', 'admin@mynetisp.com', '01700000000',
   '$2a$10$rQnm.tD5Xm9HyFx4B3v.0.x.mO2xdXNBpMGfE7sLn7GlW3iV2xYfi', 'admin')
ON CONFLICT (email) DO NOTHING;

-- Default zones
INSERT INTO zones (name, description, nas_ip, mikrotik_ip) VALUES
  ('Mymensingh A', 'Main city area zone A', '192.168.1.1', '192.168.1.1'),
  ('Mymensingh B', 'Main city area zone B', '192.168.2.1', '192.168.2.1'),
  ('Muktagacha', 'Muktagacha upazila zone', '192.168.3.1', '192.168.3.1'),
  ('Char Ishwar', 'Char Ishwar area', '192.168.4.1', '192.168.4.1')
ON CONFLICT DO NOTHING;

-- Default packages
INSERT INTO packages (name, description, bandwidth_down, bandwidth_up, price, billing_cycle) VALUES
  ('Basic 5 Mbps', 'Home basic plan', 5, 2, 500.00, 'monthly'),
  ('Standard 10 Mbps', 'Home standard plan', 10, 5, 700.00, 'monthly'),
  ('Premium 20 Mbps', 'Home premium plan', 20, 10, 1000.00, 'monthly'),
  ('Business 50 Mbps', 'Business plan', 50, 25, 2500.00, 'monthly'),
  ('Enterprise 100 Mbps', 'Enterprise plan', 100, 50, 5000.00, 'monthly')
ON CONFLICT DO NOTHING;

-- SMS Templates
INSERT INTO sms_templates (name, type, message_en, message_bn) VALUES
  ('Due Reminder', 'due_reminder',
   'Dear {name}, your internet bill of BDT {amount} is due on {due_date}. Please pay to avoid suspension. MyNet ISP',
   'প্রিয় {name}, আপনার ইন্টারনেট বিল ৳{amount} তারিখ {due_date} এর মধ্যে পরিশোধ করুন। অন্যথায় সংযোগ বন্ধ হবে। MyNet ISP'),
  ('Payment Confirmation', 'payment_confirm',
   'Dear {name}, payment of BDT {amount} received. Invoice #{invoice}. Thank you! MyNet ISP',
   'প্রিয় {name}, ৳{amount} পরিশোধের জন্য ধন্যবাদ। ইনভয়েস #{invoice}। MyNet ISP'),
  ('Expiry Warning', 'expiry_warning',
   'Dear {name}, your internet connection expires on {date}. Renew now to stay connected. MyNet ISP',
   'প্রিয় {name}, আপনার ইন্টারনেট সংযোগ {date} তারিখে শেষ হবে। এখনই নবায়ন করুন। MyNet ISP'),
  ('Suspension Notice', 'suspension',
   'Dear {name}, your connection has been suspended due to non-payment. Pay BDT {amount} to restore. MyNet ISP',
   'প্রিয় {name}, অর্থ পরিশোধ না করায় আপনার সংযোগ স্থগিত করা হয়েছে। পুনরায় চালু করতে ৳{amount} দিন। MyNet ISP'),
  ('Welcome', 'general',
   'Welcome to MyNet ISP! Your connection is now active. Username: {username}. For support: 01700000000',
   'MyNet ISP তে স্বাগতম! আপনার সংযোগ চালু হয়েছে। Username: {username}। সাপোর্ট: 01700000000')
ON CONFLICT DO NOTHING;

-- Default settings
INSERT INTO settings (key, value, type, description) VALUES
  ('company_name', 'MyNet ISP', 'string', 'Company name'),
  ('company_phone', '01700000000', 'string', 'Support phone'),
  ('company_email', 'support@mynetisp.com', 'string', 'Support email'),
  ('company_address', 'Mymensingh, Bangladesh', 'string', 'Company address'),
  ('invoice_prefix', 'INV', 'string', 'Invoice number prefix'),
  ('ticket_prefix', 'TKT', 'string', 'Ticket number prefix'),
  ('customer_prefix', 'MNT', 'string', 'Customer code prefix'),
  ('auto_sms_due_reminder', 'true', 'boolean', 'Auto send due reminders'),
  ('due_reminder_days', '3', 'number', 'Days before due to send reminder'),
  ('auto_suspend_overdue_days', '7', 'number', 'Days after due to auto-suspend'),
  ('ai_auto_reply_tickets', 'true', 'boolean', 'AI auto-reply to low priority tickets'),
  ('default_language', 'en', 'string', 'Default SMS language'),
  ('vat_percent', '0', 'number', 'VAT percentage')
ON CONFLICT (key) DO NOTHING;
`;

async function runMigrations() {
  console.log('🔄 Running database migrations...');
  try {
    await pool.query(migrations);
    console.log('✅ Tables created successfully');
    await pool.query(seedData);
    console.log('✅ Seed data inserted');
    console.log('\n🎉 Database setup complete!');
    console.log('📧 Default admin: admin@mynetisp.com');
    console.log('🔑 Default password: Admin@1234');
  } catch (err) {
    console.error('❌ Migration failed:', err.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

runMigrations();
