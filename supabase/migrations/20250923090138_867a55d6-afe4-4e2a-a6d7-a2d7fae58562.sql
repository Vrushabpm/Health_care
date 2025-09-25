-- Create medicine_reminders table
CREATE TABLE public.medicine_reminders (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  medicine_name TEXT NOT NULL,
  dosage TEXT NOT NULL,
  frequency TEXT NOT NULL DEFAULT 'daily',
  times TEXT[] NOT NULL DEFAULT ARRAY['08:00'],
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  next_reminder TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create medicine_logs table
CREATE TABLE public.medicine_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  reminder_id UUID NOT NULL,
  taken_at TIMESTAMP WITH TIME ZONE NOT NULL,
  status TEXT NOT NULL DEFAULT 'taken',
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create health_reports table
CREATE TABLE public.health_reports (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  report_type TEXT NOT NULL,
  title TEXT NOT NULL,
  data JSONB NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create voice_consultations table  
CREATE TABLE public.voice_consultations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  appointment_id UUID NOT NULL,
  call_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  started_at TIMESTAMP WITH TIME ZONE,
  ended_at TIMESTAMP WITH TIME ZONE,
  duration_minutes INTEGER,
  recording_url TEXT,
  transcript TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.medicine_reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medicine_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.health_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.voice_consultations ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for medicine_reminders
CREATE POLICY "Users can manage their medicine reminders" 
ON public.medicine_reminders FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Create RLS policies for medicine_logs
CREATE POLICY "Users can manage their medicine logs" 
ON public.medicine_logs FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Create RLS policies for health_reports
CREATE POLICY "Users can manage their health reports" 
ON public.health_reports FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Create RLS policies for voice_consultations
CREATE POLICY "Users can view their voice consultations" 
ON public.voice_consultations FOR SELECT
USING (EXISTS (
  SELECT 1 FROM appointments a 
  WHERE a.id = voice_consultations.appointment_id 
  AND (a.patient_id = auth.uid() OR a.doctor_id = auth.uid())
));

CREATE POLICY "Doctors can create voice consultations" 
ON public.voice_consultations FOR INSERT
WITH CHECK (EXISTS (
  SELECT 1 FROM appointments a 
  WHERE a.id = voice_consultations.appointment_id 
  AND a.doctor_id = auth.uid()
));

CREATE POLICY "Users can update their voice consultations" 
ON public.voice_consultations FOR UPDATE
USING (EXISTS (
  SELECT 1 FROM appointments a 
  WHERE a.id = voice_consultations.appointment_id 
  AND (a.patient_id = auth.uid() OR a.doctor_id = auth.uid())
));

-- Create triggers for updated_at
CREATE TRIGGER update_medicine_reminders_updated_at
  BEFORE UPDATE ON public.medicine_reminders
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_health_reports_updated_at
  BEFORE UPDATE ON public.health_reports
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_voice_consultations_updated_at
  BEFORE UPDATE ON public.voice_consultations
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();