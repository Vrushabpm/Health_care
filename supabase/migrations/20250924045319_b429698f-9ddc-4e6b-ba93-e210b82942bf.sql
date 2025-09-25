-- Update the handle_new_user function to create doctor profiles automatically
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path = 'public'
AS $function$
BEGIN
    -- Insert into profiles table
    INSERT INTO public.profiles (user_id, full_name, role)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data ->> 'full_name', 'User'),
        COALESCE((NEW.raw_user_meta_data ->> 'role')::user_role, 'patient')
    );
    
    -- If the user is a doctor, also create a doctor record
    IF COALESCE((NEW.raw_user_meta_data ->> 'role')::user_role, 'patient') = 'doctor' THEN
        INSERT INTO public.doctors (
            user_id, 
            qualification, 
            specialization, 
            experience_years, 
            consultation_fee, 
            is_available,
            license_number
        ) VALUES (
            NEW.id,
            'MBBS', -- Default qualification
            'General Medicine', -- Default specialization  
            0, -- Default experience
            500.00, -- Default consultation fee
            true, -- Make new doctors available by default
            'TMP-' || substr(NEW.id::text, 1, 8) -- Temporary license number
        );
    END IF;
    
    RETURN NEW;
END;
$function$;