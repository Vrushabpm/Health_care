-- Insert sample medicines for testing
INSERT INTO medicines (name, generic_name, form, strength, manufacturer, price) VALUES
('Paracetamol 500mg', 'Paracetamol', 'Tablet', '500mg', 'Cipla Ltd', 15.50),
('Aspirin 75mg', 'Acetylsalicylic Acid', 'Tablet', '75mg', 'Bayer', 25.00),
('Amoxicillin 250mg', 'Amoxicillin', 'Capsule', '250mg', 'Sun Pharma', 85.00),
('Cetirizine 10mg', 'Cetirizine', 'Tablet', '10mg', 'Dr Reddys', 12.50),
('Omeprazole 20mg', 'Omeprazole', 'Capsule', '20mg', 'Lupin Ltd', 45.00);

-- Insert sample pharmacy inventory
INSERT INTO pharmacy_inventory (pharmacy_name, pharmacy_address, pharmacy_phone, medicine_id, quantity, status) 
SELECT 
    pharmacy_name,
    pharmacy_address,
    pharmacy_phone,
    m.id,
    quantity,
    status::medicine_status
FROM (
    VALUES 
        ('Sharma Medical Store', 'Main Market, Nabha', '+91-9876543210', 25, 'available'),
        ('City Pharmacy', 'Clock Tower, Nabha', '+91-9876543211', 15, 'available'),
        ('Health Plus', 'Bus Stand Road, Nabha', '+91-9876543212', 8, 'available'),
        ('Medical Plaza', 'Patiala Road, Nabha', '+91-9876543213', 30, 'available'),
        ('Care Pharmacy', 'Railway Station Road, Nabha', '+91-9876543214', 12, 'available')
) AS v(pharmacy_name, pharmacy_address, pharmacy_phone, quantity, status)
CROSS JOIN (SELECT id FROM medicines LIMIT 3) m;