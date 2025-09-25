-- Create enum types for the telemedicine platform
CREATE TYPE public.user_role AS ENUM ('patient', 'doctor', 'admin', 'pharmacist');
CREATE TYPE public.appointment_status AS ENUM ('scheduled', 'in_progress', 'completed', 'cancelled', 'no_show');
CREATE TYPE public.consultation_type AS ENUM ('video', 'audio', 'chat');
CREATE TYPE public.medicine_status AS ENUM ('available', 'low_stock', 'out_of_stock');

-- Create profiles table for all users
CREATE TABLE public.profiles (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    phone TEXT,
    date_of_birth DATE,
    gender TEXT CHECK (gender IN ('male', 'female', 'other')),
    address TEXT,
    village TEXT,
    role user_role NOT NULL DEFAULT 'patient',
    avatar_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create doctors table for additional doctor-specific information
CREATE TABLE public.doctors (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
    license_number TEXT NOT NULL UNIQUE,
    specialization TEXT NOT NULL,
    qualification TEXT NOT NULL,
    experience_years INTEGER DEFAULT 0,
    consultation_fee DECIMAL(10,2) DEFAULT 0,
    is_available BOOLEAN DEFAULT false,
    working_hours JSONB, -- Store schedule as JSON
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create patients table for patient-specific information
CREATE TABLE public.patients (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
    emergency_contact_name TEXT,
    emergency_contact_phone TEXT,
    blood_group TEXT,
    allergies TEXT[],
    chronic_conditions TEXT[],
    insurance_number TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create appointments table
CREATE TABLE public.appointments (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    patient_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    doctor_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    scheduled_at TIMESTAMP WITH TIME ZONE NOT NULL,
    duration_minutes INTEGER DEFAULT 30,
    consultation_type consultation_type DEFAULT 'video',
    status appointment_status DEFAULT 'scheduled',
    symptoms TEXT,
    notes TEXT,
    prescription TEXT,
    meeting_link TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create medical_records table
CREATE TABLE public.medical_records (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    patient_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    doctor_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    appointment_id UUID REFERENCES public.appointments(id) ON DELETE SET NULL,
    record_type TEXT NOT NULL, -- 'consultation', 'lab_report', 'prescription', etc.
    title TEXT NOT NULL,
    description TEXT,
    diagnosis TEXT,
    prescription TEXT,
    attachments JSONB, -- Store file URLs as JSON array
    vital_signs JSONB, -- Store vitals like BP, pulse, etc.
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create medicines table
CREATE TABLE public.medicines (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL,
    generic_name TEXT,
    manufacturer TEXT,
    strength TEXT,
    form TEXT, -- tablet, capsule, syrup, etc.
    description TEXT,
    price DECIMAL(10,2),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create pharmacy_inventory table
CREATE TABLE public.pharmacy_inventory (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    pharmacy_name TEXT NOT NULL,
    pharmacy_address TEXT NOT NULL,
    pharmacy_phone TEXT,
    medicine_id UUID REFERENCES public.medicines(id) ON DELETE CASCADE NOT NULL,
    quantity INTEGER DEFAULT 0,
    status medicine_status DEFAULT 'available',
    last_updated TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_by UUID REFERENCES auth.users(id),
    UNIQUE(pharmacy_name, medicine_id)
);

-- Create AI symptom checker logs
CREATE TABLE public.symptom_checks (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    symptoms TEXT[] NOT NULL,
    ai_response JSONB NOT NULL,
    severity_level TEXT,
    recommendations TEXT[],
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medical_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medicines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pharmacy_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.symptom_checks ENABLE ROW LEVEL SECURITY;

-- RLS Policies for profiles
CREATE POLICY "Users can view their own profile" ON public.profiles
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own profile" ON public.profiles
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own profile" ON public.profiles
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- RLS Policies for doctors
CREATE POLICY "Doctors can view their own data" ON public.doctors
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Doctors can update their own data" ON public.doctors
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Doctors can insert their own data" ON public.doctors
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Patients can view doctor info" ON public.doctors
    FOR SELECT USING (true);

-- RLS Policies for patients
CREATE POLICY "Patients can view their own data" ON public.patients
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Patients can update their own data" ON public.patients
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Patients can insert their own data" ON public.patients
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Doctors can view patient data for appointments" ON public.patients
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.appointments 
            WHERE doctor_id = auth.uid() AND patient_id = patients.user_id
        )
    );

-- RLS Policies for appointments
CREATE POLICY "Users can view their own appointments" ON public.appointments
    FOR SELECT USING (auth.uid() = patient_id OR auth.uid() = doctor_id);

CREATE POLICY "Patients can create appointments" ON public.appointments
    FOR INSERT WITH CHECK (auth.uid() = patient_id);

CREATE POLICY "Users can update their own appointments" ON public.appointments
    FOR UPDATE USING (auth.uid() = patient_id OR auth.uid() = doctor_id);

-- RLS Policies for medical records
CREATE POLICY "Patients can view their own medical records" ON public.medical_records
    FOR SELECT USING (auth.uid() = patient_id);

CREATE POLICY "Doctors can view medical records for their patients" ON public.medical_records
    FOR SELECT USING (auth.uid() = doctor_id);

CREATE POLICY "Doctors can create medical records" ON public.medical_records
    FOR INSERT WITH CHECK (auth.uid() = doctor_id);

CREATE POLICY "Doctors can update medical records they created" ON public.medical_records
    FOR UPDATE USING (auth.uid() = doctor_id);

-- RLS Policies for medicines (public read access)
CREATE POLICY "Anyone can view medicines" ON public.medicines
    FOR SELECT USING (true);

-- RLS Policies for pharmacy inventory (public read access)
CREATE POLICY "Anyone can view pharmacy inventory" ON public.pharmacy_inventory
    FOR SELECT USING (true);

CREATE POLICY "Authenticated users can update inventory" ON public.pharmacy_inventory
    FOR ALL USING (auth.role() = 'authenticated');

-- RLS Policies for symptom checks
CREATE POLICY "Users can view their own symptom checks" ON public.symptom_checks
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own symptom checks" ON public.symptom_checks
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Create function to update updated_at column
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create triggers for automatic timestamp updates
CREATE TRIGGER update_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_doctors_updated_at
    BEFORE UPDATE ON public.doctors
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_patients_updated_at
    BEFORE UPDATE ON public.patients
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_appointments_updated_at
    BEFORE UPDATE ON public.appointments
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_medical_records_updated_at
    BEFORE UPDATE ON public.medical_records
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_medicines_updated_at
    BEFORE UPDATE ON public.medicines
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- Create function to handle new user registration
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
    INSERT INTO public.profiles (user_id, full_name, role)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data ->> 'full_name', 'User'),
        COALESCE((NEW.raw_user_meta_data ->> 'role')::user_role, 'patient')
    );
    RETURN NEW;
END;
$$;

-- Create trigger for automatic profile creation
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();

-- Create indexes for better performance
CREATE INDEX idx_appointments_patient_id ON public.appointments(patient_id);
CREATE INDEX idx_appointments_doctor_id ON public.appointments(doctor_id);
CREATE INDEX idx_appointments_scheduled_at ON public.appointments(scheduled_at);
CREATE INDEX idx_medical_records_patient_id ON public.medical_records(patient_id);
CREATE INDEX idx_medical_records_doctor_id ON public.medical_records(doctor_id);
CREATE INDEX idx_pharmacy_inventory_medicine_id ON public.pharmacy_inventory(medicine_id);
CREATE INDEX idx_profiles_role ON public.profiles(role);