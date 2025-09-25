import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { action, appointmentData } = await req.json();
    const authHeader = req.headers.get('Authorization')!;
    const token = authHeader.replace('Bearer ', '');

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      global: { headers: { Authorization: `Bearer ${token}` } }
    });

    const { data: { user }, error: userError } = await supabase.auth.getUser(token);
    if (userError || !user) {
      throw new Error('Unauthorized');
    }

    console.log('Appointment action:', action, 'for user:', user.id);

    switch (action) {
      case 'book':
      case 'book_appointment': {
        const ad = appointmentData || {};
        const doctorIdentifier: string | null = ad.doctorId ?? ad.doctor_id ?? null;
        const scheduledAt: string | null = ad.scheduledAt ?? ad.scheduled_at ?? null;
        const consultationType: string = ad.consultationType ?? ad.consultation_type ?? 'video';
        const symptoms: string = ad.symptoms ?? '';

        console.log('Booking appointment with data:', { doctorIdentifier, scheduledAt, consultationType, symptoms });

        if (!doctorIdentifier || !scheduledAt) {
          throw new Error('Missing required fields: doctorId and scheduledAt are required');
        }

        if (!symptoms.trim()) {
          throw new Error('Symptoms description is required');
        }

        // Verify doctor exists and is available (accept doctors.user_id or doctors.id)
        const { data: doctor, error: doctorError } = await supabase
          .from('doctors')
          .select('*')
          .or(`user_id.eq.${doctorIdentifier},id.eq.${doctorIdentifier}`)
          .eq('is_available', true)
          .maybeSingle();

        if (doctorError || !doctor) {
          throw new Error('Doctor not available');
        }

        const doctorUserId = doctor.user_id;

        // Check for scheduling conflicts
        const { data: conflicts } = await supabase
          .from('appointments')
          .select('id')
          .eq('doctor_id', doctorUserId)
          .eq('scheduled_at', scheduledAt)
          .neq('status', 'cancelled');

        if (conflicts && conflicts.length > 0) {
          throw new Error('Time slot not available');
        }

        // Create appointment
        const { data: appointment, error: appointmentError } = await supabase
          .from('appointments')
          .insert({
            patient_id: user.id,
            doctor_id: doctorUserId,
            scheduled_at: scheduledAt,
            consultation_type: consultationType,
            symptoms: symptoms,
            status: 'scheduled'
          })
          .select()
          .single();

        if (appointmentError) {
          console.error('Appointment creation error:', appointmentError);
          throw new Error(`Failed to create appointment: ${appointmentError.message}`);
        }

        // Send notifications
        const notifications = [
          {
            user_id: user.id,
            title: 'Appointment Booked',
            message: `Your appointment is scheduled for ${new Date(scheduledAt).toLocaleString()}`,
            type: 'appointment',
            data: { appointment_id: appointment.id }
          },
          {
            user_id: doctorUserId,
            title: 'New Appointment',
            message: `You have a new appointment scheduled for ${new Date(scheduledAt).toLocaleString()}`,
            type: 'appointment',
            data: { appointment_id: appointment.id }
          }
        ];

        await supabase
          .from('notifications')
          .insert(notifications);

        return new Response(JSON.stringify({
          success: true,
          appointment
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      case 'reschedule_appointment': {
        const { appointmentId, newScheduledAt } = appointmentData;

        // Verify user owns the appointment or is the doctor
        const { data: appointment, error: apptError } = await supabase
          .from('appointments')
          .select('*')
          .eq('id', appointmentId)
          .single();

        if (apptError || !appointment) {
          throw new Error('Appointment not found');
        }

        if (appointment.patient_id !== user.id && appointment.doctor_id !== user.id) {
          throw new Error('Unauthorized');
        }

        // Check for conflicts at new time
        const { data: conflicts } = await supabase
          .from('appointments')
          .select('id')
          .eq('doctor_id', appointment.doctor_id)
          .eq('scheduled_at', newScheduledAt)
          .neq('id', appointmentId)
          .neq('status', 'cancelled');

        if (conflicts && conflicts.length > 0) {
          throw new Error('New time slot not available');
        }

        // Update appointment
        const { data: updatedAppointment, error: updateError } = await supabase
          .from('appointments')
          .update({ 
            scheduled_at: newScheduledAt,
            status: 'rescheduled'
          })
          .eq('id', appointmentId)
          .select()
          .single();

        if (updateError) {
          throw new Error('Failed to reschedule appointment');
        }

        // Notify both parties
        const notifications = [
          {
            user_id: appointment.patient_id,
            title: 'Appointment Rescheduled',
            message: `Your appointment has been rescheduled to ${new Date(newScheduledAt).toLocaleString()}`,
            type: 'appointment',
            data: { appointment_id: appointmentId }
          },
          {
            user_id: appointment.doctor_id,
            title: 'Appointment Rescheduled',
            message: `An appointment has been rescheduled to ${new Date(newScheduledAt).toLocaleString()}`,
            type: 'appointment',
            data: { appointment_id: appointmentId }
          }
        ];

        await supabase
          .from('notifications')
          .insert(notifications);

        return new Response(JSON.stringify({
          success: true,
          appointment: updatedAppointment
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      case 'cancel_appointment': {
        const { appointmentId, reason } = appointmentData;

        // Verify user owns the appointment or is the doctor
        const { data: appointment, error: apptError } = await supabase
          .from('appointments')
          .select('*')
          .eq('id', appointmentId)
          .single();

        if (apptError || !appointment) {
          throw new Error('Appointment not found');
        }

        if (appointment.patient_id !== user.id && appointment.doctor_id !== user.id) {
          throw new Error('Unauthorized');
        }

        // Update appointment status
        const { data: cancelledAppointment, error: cancelError } = await supabase
          .from('appointments')
          .update({ 
            status: 'cancelled',
            notes: reason || 'Cancelled by user'
          })
          .eq('id', appointmentId)
          .select()
          .single();

        if (cancelError) {
          throw new Error('Failed to cancel appointment');
        }

        // Notify both parties
        const notifications = [
          {
            user_id: appointment.patient_id,
            title: 'Appointment Cancelled',
            message: `Your appointment scheduled for ${new Date(appointment.scheduled_at).toLocaleString()} has been cancelled`,
            type: 'appointment',
            data: { appointment_id: appointmentId }
          },
          {
            user_id: appointment.doctor_id,
            title: 'Appointment Cancelled',
            message: `An appointment scheduled for ${new Date(appointment.scheduled_at).toLocaleString()} has been cancelled`,
            type: 'appointment',
            data: { appointment_id: appointmentId }
          }
        ];

        await supabase
          .from('notifications')
          .insert(notifications);

        return new Response(JSON.stringify({
          success: true,
          appointment: cancelledAppointment
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      case 'get_available_slots': {
        const ad = appointmentData || {};
        const doctorIdentifier: string | null = ad.doctorId ?? ad.doctor_id ?? null;
        const date: string = ad.date ?? '';

        if (!doctorIdentifier || !date) {
          throw new Error('Missing required fields');
        }

        // Get doctor's working hours (accept doctors.user_id or doctors.id)
        const { data: doctor } = await supabase
          .from('doctors')
          .select('working_hours,user_id')
          .or(`user_id.eq.${doctorIdentifier},id.eq.${doctorIdentifier}`)
          .maybeSingle();

        // Get existing appointments for the date
        const startOfDay = new Date(date);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(date);
        endOfDay.setHours(23, 59, 59, 999);

        const doctorUserId = doctor?.user_id ?? doctorIdentifier;

        const { data: bookedSlots } = await supabase
          .from('appointments')
          .select('scheduled_at, duration_minutes')
          .eq('doctor_id', doctorUserId)
          .gte('scheduled_at', startOfDay.toISOString())
          .lte('scheduled_at', endOfDay.toISOString())
          .neq('status', 'cancelled');

        // Generate available slots (simplified logic)
        const workingHours = doctor?.working_hours || { start: '09:00', end: '17:00' };
        const availableSlots = generateTimeSlots(date, workingHours, bookedSlots || []);

        return new Response(JSON.stringify({ success: true, availableSlots }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      default:
        throw new Error('Invalid action');
    }

  } catch (error) {
    console.error('Error in appointment manager:', error);
    return new Response(JSON.stringify({ 
      error: error.message || 'Internal server error' 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

function generateTimeSlots(date: string, workingHours: any, bookedSlots: any[]): string[] {
  const slots: string[] = [];
  const targetDate = new Date(date);
  const [startHour, startMinute] = workingHours.start.split(':').map(Number);
  const [endHour, endMinute] = workingHours.end.split(':').map(Number);

  // Generate 30-minute slots
  for (let hour = startHour; hour < endHour; hour++) {
    for (let minute = 0; minute < 60; minute += 30) {
      if (hour === endHour - 1 && minute >= endMinute) break;
      
      const slotTime = new Date(targetDate);
      slotTime.setHours(hour, minute, 0, 0);
      
      // Check if slot is available
      const isBooked = bookedSlots.some(booking => {
        const bookingTime = new Date(booking.scheduled_at);
        const duration = booking.duration_minutes || 30;
        const bookingEnd = new Date(bookingTime.getTime() + duration * 60000);
        
        return slotTime >= bookingTime && slotTime < bookingEnd;
      });

      if (!isBooked && slotTime > new Date()) {
        slots.push(slotTime.toISOString());
      }
    }
  }

  return slots;
}