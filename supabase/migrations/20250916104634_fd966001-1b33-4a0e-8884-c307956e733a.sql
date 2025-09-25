-- Enable real-time functionality for appointments and medical records
ALTER TABLE public.appointments REPLICA IDENTITY FULL;
ALTER TABLE public.medical_records REPLICA IDENTITY FULL;
ALTER TABLE public.pharmacy_inventory REPLICA IDENTITY FULL;

-- Add tables to realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE public.appointments;
ALTER PUBLICATION supabase_realtime ADD TABLE public.medical_records;
ALTER PUBLICATION supabase_realtime ADD TABLE public.pharmacy_inventory;

-- Create video call sessions table for consultations
CREATE TABLE public.video_sessions (
    id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    appointment_id uuid NOT NULL REFERENCES public.appointments(id) ON DELETE CASCADE,
    session_id text NOT NULL,
    room_url text,
    started_at timestamp with time zone,
    ended_at timestamp with time zone,
    duration_minutes integer,
    status text DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'ended', 'cancelled')),
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS on video sessions
ALTER TABLE public.video_sessions ENABLE ROW LEVEL SECURITY;

-- Video session policies
CREATE POLICY "Users can view their video sessions" 
ON public.video_sessions 
FOR SELECT 
USING (
    EXISTS (
        SELECT 1 FROM public.appointments a 
        WHERE a.id = video_sessions.appointment_id 
        AND (a.patient_id = auth.uid() OR a.doctor_id = auth.uid())
    )
);

CREATE POLICY "Doctors can create video sessions" 
ON public.video_sessions 
FOR INSERT 
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.appointments a 
        WHERE a.id = video_sessions.appointment_id 
        AND a.doctor_id = auth.uid()
    )
);

CREATE POLICY "Users can update their video sessions" 
ON public.video_sessions 
FOR UPDATE 
USING (
    EXISTS (
        SELECT 1 FROM public.appointments a 
        WHERE a.id = video_sessions.appointment_id 
        AND (a.patient_id = auth.uid() OR a.doctor_id = auth.uid())
    )
);

-- Add trigger for video sessions updated_at
CREATE TRIGGER update_video_sessions_updated_at
BEFORE UPDATE ON public.video_sessions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create notifications table for real-time updates
CREATE TABLE public.notifications (
    id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id uuid NOT NULL,
    title text NOT NULL,
    message text NOT NULL,
    type text NOT NULL CHECK (type IN ('appointment', 'medical_record', 'system', 'medicine', 'emergency')),
    read boolean DEFAULT false,
    data jsonb,
    created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS on notifications
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Notification policies
CREATE POLICY "Users can view their notifications" 
ON public.notifications 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can update their notifications" 
ON public.notifications 
FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "System can create notifications" 
ON public.notifications 
FOR INSERT 
WITH CHECK (true);

-- Create emergency contacts table
CREATE TABLE public.emergency_contacts (
    id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id uuid NOT NULL,
    name text NOT NULL,
    phone text NOT NULL,
    relationship text,
    is_primary boolean DEFAULT false,
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS on emergency contacts
ALTER TABLE public.emergency_contacts ENABLE ROW LEVEL SECURITY;

-- Emergency contacts policies
CREATE POLICY "Users can manage their emergency contacts" 
ON public.emergency_contacts 
FOR ALL 
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Add trigger for emergency contacts updated_at
CREATE TRIGGER update_emergency_contacts_updated_at
BEFORE UPDATE ON public.emergency_contacts
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();