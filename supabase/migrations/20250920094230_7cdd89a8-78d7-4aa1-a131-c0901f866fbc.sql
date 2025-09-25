-- Insert test doctor data
INSERT INTO profiles (user_id, full_name, role, phone, gender, address) VALUES 
('550e8400-e29b-41d4-a716-446655440000', 'Dr. Sarah Johnson', 'doctor', '+1234567890', 'Female', '123 Medical Center Drive');

INSERT INTO doctors (user_id, specialization, qualification, license_number, experience_years, consultation_fee, is_available, working_hours) VALUES 
('550e8400-e29b-41d4-a716-446655440000', 'General Medicine', 'MD, Internal Medicine', 'MD12345', 8, 150.00, true, '{"start": "09:00", "end": "17:00", "days": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]}');

-- Insert test medicines data
INSERT INTO medicines (name, generic_name, description, form, strength, manufacturer, price) VALUES
('Paracetamol', 'Acetaminophen', 'Pain reliever and fever reducer', 'Tablet', '500mg', 'MedCorp', 5.99),
('Ibuprofen', 'Ibuprofen', 'Anti-inflammatory pain reliever', 'Tablet', '400mg', 'PharmaCorp', 8.50),
('Amoxicillin', 'Amoxicillin', 'Antibiotic for bacterial infections', 'Capsule', '250mg', 'AntiBio Ltd', 12.75),
('Vitamin D3', 'Cholecalciferol', 'Vitamin D supplement', 'Tablet', '1000 IU', 'VitaHealth', 15.99);

-- Insert pharmacy inventory data
INSERT INTO pharmacy_inventory (medicine_id, pharmacy_name, pharmacy_address, pharmacy_phone, quantity, status) 
SELECT 
  m.id,
  'Central Pharmacy',
  '456 Main Street, Downtown',
  '+1234567891',
  FLOOR(RANDOM() * 100) + 10,
  'available'
FROM medicines m
UNION ALL
SELECT 
  m.id,
  'Health Plus Pharmacy',
  '789 Oak Avenue, Uptown', 
  '+1234567892',
  FLOOR(RANDOM() * 80) + 5,
  'available'
FROM medicines m;