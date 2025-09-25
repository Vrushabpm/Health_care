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
    const { action, appointmentId, roomData } = await req.json();
    const authHeader = req.headers.get('Authorization')!;
    const token = authHeader.replace('Bearer ', '');

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      global: { headers: { Authorization: `Bearer ${token}` } }
    });

    const { data: { user }, error: userError } = await supabase.auth.getUser(token);
    if (userError || !user) {
      throw new Error('Unauthorized');
    }

    console.log('Video consultation action:', action, 'for user:', user.id);

    switch (action) {
      case 'create_session': {
        // Verify user has access to this appointment
        const { data: appointment, error: apptError } = await supabase
          .from('appointments')
          .select('*')
          .eq('id', appointmentId)
          .single();

        if (apptError || !appointment) {
          throw new Error('Appointment not found');
        }

        if (appointment.patient_id !== user.id && appointment.doctor_id !== user.id) {
          throw new Error('Unauthorized access to appointment');
        }

        // Generate session ID and room URL (simplified for demo)
        const sessionId = `session_${appointmentId}_${Date.now()}`;
        const roomUrl = `https://meet.jit.si/ruralcare_${appointmentId}`;

        // Create video session record
        const { data: videoSession, error: sessionError } = await supabase
          .from('video_sessions')
          .insert({
            appointment_id: appointmentId,
            session_id: sessionId,
            room_url: roomUrl,
            status: 'pending'
          })
          .select()
          .single();

        if (sessionError) {
          throw new Error('Failed to create video session');
        }

        // Update appointment status
        await supabase
          .from('appointments')
          .update({ status: 'in_progress' })
          .eq('id', appointmentId);

        // Notify both parties
        const participantIds = [appointment.patient_id, appointment.doctor_id];
        const notifications = participantIds.map(participantId => ({
          user_id: participantId,
          title: 'Video Consultation Ready',
          message: 'Your video consultation session is ready to join',
          type: 'appointment',
          data: { 
            appointment_id: appointmentId,
            session_id: sessionId,
            room_url: roomUrl
          }
        }));

        await supabase
          .from('notifications')
          .insert(notifications);

        return new Response(JSON.stringify({
          success: true,
          session: videoSession
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      case 'start_session': {
        // Update session status to active
        const { data: session, error: updateError } = await supabase
          .from('video_sessions')
          .update({
            status: 'active',
            started_at: new Date().toISOString()
          })
          .eq('appointment_id', appointmentId)
          .select()
          .single();

        if (updateError) {
          throw new Error('Failed to start session');
        }

        return new Response(JSON.stringify({
          success: true,
          session
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      case 'end_session': {
        const { duration } = roomData || {};

        // Update session status to ended
        const { data: session, error: updateError } = await supabase
          .from('video_sessions')
          .update({
            status: 'ended',
            ended_at: new Date().toISOString(),
            duration_minutes: duration || 0
          })
          .eq('appointment_id', appointmentId)
          .select()
          .single();

        if (updateError) {
          throw new Error('Failed to end session');
        }

        // Update appointment status
        await supabase
          .from('appointments')
          .update({ status: 'completed' })
          .eq('id', appointmentId);

        // Get appointment details for notification
        const { data: appointment } = await supabase
          .from('appointments')
          .select('patient_id, doctor_id')
          .eq('id', appointmentId)
          .single();

        if (appointment) {
          // Notify both parties
          const participantIds = [appointment.patient_id, appointment.doctor_id];
          const notifications = participantIds.map(participantId => ({
            user_id: participantId,
            title: 'Consultation Completed',
            message: 'Your video consultation has ended. A summary will be available shortly.',
            type: 'appointment',
            data: { 
              appointment_id: appointmentId,
              duration_minutes: duration 
            }
          }));

          await supabase
            .from('notifications')
            .insert(notifications);
        }

        return new Response(JSON.stringify({
          success: true,
          session
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      default:
        throw new Error('Invalid action');
    }

  } catch (error) {
    console.error('Error in video consultation:', error);
    return new Response(JSON.stringify({ 
      error: error.message || 'Internal server error' 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});