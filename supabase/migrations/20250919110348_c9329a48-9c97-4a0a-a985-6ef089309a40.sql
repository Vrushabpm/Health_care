-- Insert sample doctors (using existing user IDs would be better, but we'll create placeholder IDs)
INSERT INTO doctors (user_id, qualification, specialization, license_number, is_available, consultation_fee, experience_years, working_hours) VALUES
(gen_random_uuid(), 'MBBS, MD (General Medicine)', 'General Medicine', 'DMC-12345', true, 500, 8, '{"monday": {"start": "09:00", "end": "17:00"}, "tuesday": {"start": "09:00", "end": "17:00"}, "wednesday": {"start": "09:00", "end": "17:00"}, "thursday": {"start": "09:00", "end": "17:00"}, "friday": {"start": "09:00", "end": "17:00"}, "saturday": {"start": "09:00", "end": "13:00"}}'),
(gen_random_uuid(), 'MBBS, MD (Pediatrics)', 'Pediatrics', 'DMC-12346', true, 600, 12, '{"monday": {"start": "10:00", "end": "18:00"}, "tuesday": {"start": "10:00", "end": "18:00"}, "wednesday": {"start": "10:00", "end": "18:00"}, "thursday": {"start": "10:00", "end": "18:00"}, "friday": {"start": "10:00", "end": "18:00"}}'),
(gen_random_uuid(), 'MBBS, MS (Gynecology)', 'Gynecology', 'DMC-12347', true, 700, 15, '{"monday": {"start": "09:00", "end": "16:00"}, "tuesday": {"start": "09:00", "end": "16:00"}, "wednesday": {"start": "09:00", "end": "16:00"}, "thursday": {"start": "09:00", "end": "16:00"}, "friday": {"start": "09:00", "end": "16:00"}}'),
(gen_random_uuid(), 'MBBS, MD (Cardiology)', 'Cardiology', 'DMC-12348', false, 1000, 20, '{"monday": {"start": "11:00", "end": "15:00"}, "wednesday": {"start": "11:00", "end": "15:00"}, "friday": {"start": "11:00", "end": "15:00"}}');

-- Add corresponding profiles for these doctors
INSERT INTO profiles (user_id, full_name, role) 
SELECT 
    user_id,
    CASE 
        WHEN specialization = 'General Medicine' THEN 'Dr. Rajesh Kumar'
        WHEN specialization = 'Pediatrics' THEN 'Dr. Priya Sharma'
        WHEN specialization = 'Gynecology' THEN 'Dr. Sunita Patel'
        WHEN specialization = 'Cardiology' THEN 'Dr. Amit Singh'
    END,
    'doctor'::user_role
FROM doctors;