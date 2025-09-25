-- Fix pharmacy inventory security vulnerability
-- Remove the overly permissive policy that allows any authenticated user to modify inventory
DROP POLICY IF EXISTS "Authenticated users can update inventory" ON public.pharmacy_inventory;

-- Create separate policies with proper role-based access control
-- Only users with 'admin' or 'pharmacist' roles should be able to modify inventory
CREATE POLICY "Pharmacy staff can insert inventory" 
ON public.pharmacy_inventory 
FOR INSERT 
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE user_id = auth.uid() 
    AND role IN ('admin', 'pharmacist')
  )
);

CREATE POLICY "Pharmacy staff can update inventory" 
ON public.pharmacy_inventory 
FOR UPDATE 
USING (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE user_id = auth.uid() 
    AND role IN ('admin', 'pharmacist')
  )
);

CREATE POLICY "Pharmacy staff can delete inventory" 
ON public.pharmacy_inventory 
FOR DELETE 
USING (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE user_id = auth.uid() 
    AND role IN ('admin', 'pharmacist')
  )
);

-- Keep the existing SELECT policy for public viewing
-- (Anyone can view pharmacy inventory - this is needed for patients to see medicine availability)