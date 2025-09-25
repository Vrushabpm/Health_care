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
    const { action, recordData } = await req.json();
    const authHeader = req.headers.get('Authorization')!;
    const token = authHeader.replace('Bearer ', '');

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      global: { headers: { Authorization: `Bearer ${token}` } }
    });

    const { data: { user }, error: userError } = await supabase.auth.getUser(token);
    if (userError || !user) {
      throw new Error('Unauthorized');
    }

    console.log('Medical records action:', action, 'for user:', user.id);

    switch (action) {
      case 'create_record': {
        const { 
          patientId, 
          appointmentId, 
          title, 
          recordType, 
          description, 
          diagnosis, 
          prescription, 
          vitalSigns, 
          attachments 
        } = recordData;

        // Verify user is a doctor
        const { data: doctorProfile } = await supabase
          .from('profiles')
          .select('role')
          .eq('user_id', user.id)
          .single();

        if (!doctorProfile || doctorProfile.role !== 'doctor') {
          throw new Error('Only doctors can create medical records');
        }

        // Create medical record
        const { data: medicalRecord, error: recordError } = await supabase
          .from('medical_records')
          .insert({
            patient_id: patientId,
            doctor_id: user.id,
            appointment_id: appointmentId,
            title,
            record_type: recordType,
            description,
            diagnosis,
            prescription,
            vital_signs: vitalSigns,
            attachments
          })
          .select()
          .single();

        if (recordError) {
          throw new Error('Failed to create medical record');
        }

        // Notify patient
        await supabase
          .from('notifications')
          .insert({
            user_id: patientId,
            title: 'New Medical Record',
            message: `A new medical record "${title}" has been added to your health profile`,
            type: 'medical_record',
            data: { medical_record_id: medicalRecord.id }
          });

        return new Response(JSON.stringify({
          success: true,
          medicalRecord
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      case 'get_patient_records': {
        const { patientId, recordType, limit = 50 } = recordData;

        // Check if user has access to this patient's records
        const { data: userProfile } = await supabase
          .from('profiles')
          .select('role')
          .eq('user_id', user.id)
          .single();

        if (user.id !== patientId && (!userProfile || userProfile.role !== 'doctor')) {
          throw new Error('Unauthorized access to medical records');
        }

        let query = supabase
          .from('medical_records')
          .select(`
            *,
            doctors!medical_records_doctor_id_fkey (
              qualification,
              specialization
            ),
            appointments (
              scheduled_at,
              consultation_type
            )
          `)
          .eq('patient_id', patientId)
          .order('created_at', { ascending: false })
          .limit(limit);

        if (recordType) {
          query = query.eq('record_type', recordType);
        }

        const { data: records, error: recordsError } = await query;

        if (recordsError) {
          throw new Error('Failed to retrieve medical records');
        }

        return new Response(JSON.stringify({
          success: true,
          records
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      case 'update_record': {
        const { recordId, updates } = recordData;

        // Verify doctor owns this record
        const { data: record, error: recordError } = await supabase
          .from('medical_records')
          .select('doctor_id, patient_id')
          .eq('id', recordId)
          .single();

        if (recordError || !record) {
          throw new Error('Medical record not found');
        }

        if (record.doctor_id !== user.id) {
          throw new Error('Unauthorized to update this record');
        }

        // Update record
        const { data: updatedRecord, error: updateError } = await supabase
          .from('medical_records')
          .update(updates)
          .eq('id', recordId)
          .select()
          .single();

        if (updateError) {
          throw new Error('Failed to update medical record');
        }

        // Notify patient of update
        await supabase
          .from('notifications')
          .insert({
            user_id: record.patient_id,
            title: 'Medical Record Updated',
            message: 'One of your medical records has been updated',
            type: 'medical_record',
            data: { medical_record_id: recordId }
          });

        return new Response(JSON.stringify({
          success: true,
          medicalRecord: updatedRecord
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      case 'generate_summary': {
        const { patientId, dateRange } = recordData;

        // Check access permissions
        const { data: userProfile } = await supabase
          .from('profiles')
          .select('role')
          .eq('user_id', user.id)
          .single();

        if (user.id !== patientId && (!userProfile || !['doctor', 'admin'].includes(userProfile.role))) {
          throw new Error('Unauthorized access');
        }

        // Get records within date range
        let query = supabase
          .from('medical_records')
          .select(`
            *,
            doctors!medical_records_doctor_id_fkey (
              qualification,
              specialization
            )
          `)
          .eq('patient_id', patientId)
          .order('created_at', { ascending: false });

        if (dateRange?.start) {
          query = query.gte('created_at', dateRange.start);
        }
        if (dateRange?.end) {
          query = query.lte('created_at', dateRange.end);
        }

        const { data: records, error: recordsError } = await query;

        if (recordsError) {
          throw new Error('Failed to retrieve records for summary');
        }

        // Generate AI summary using OpenAI
        const openAIApiKey = Deno.env.get('OPENAI_API_KEY');
        if (openAIApiKey && records && records.length > 0) {
          const recordSummary = records.map(record => ({
            date: record.created_at,
            type: record.record_type,
            diagnosis: record.diagnosis,
            prescription: record.prescription,
            description: record.description
          }));

          const prompt = `
Generate a comprehensive medical summary based on the following patient records:

${JSON.stringify(recordSummary, null, 2)}

Please provide:
1. Overall health status
2. Chronic conditions identified
3. Recent treatments and their outcomes
4. Medication history and current prescriptions
5. Key health metrics and trends
6. Recommendations for ongoing care

Format as a professional medical summary suitable for healthcare providers.
`;

          try {
            const response = await fetch('https://api.openai.com/v1/chat/completions', {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${openAIApiKey}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                model: 'gpt-4o-mini',
                messages: [
                  { 
                    role: 'system', 
                    content: 'You are a medical AI assistant helping to summarize patient records. Provide professional, accurate summaries while noting this is AI-generated and should be reviewed by healthcare professionals.' 
                  },
                  { role: 'user', content: prompt }
                ],
                temperature: 0.3,
                max_tokens: 1500,
              }),
            });

            if (response.ok) {
              const aiResponse = await response.json();
              const summary = aiResponse.choices[0].message.content;

              return new Response(JSON.stringify({
                success: true,
                records,
                aiSummary: summary,
                generatedAt: new Date().toISOString()
              }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
              });
            }
          } catch (error) {
            console.error('AI summary generation failed:', error);
            // Continue without AI summary
          }
        }

        // Return records without AI summary if API not available
        return new Response(JSON.stringify({
          success: true,
          records,
          aiSummary: null,
          message: 'Records retrieved successfully'
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      default:
        throw new Error('Invalid action');
    }

  } catch (error) {
    console.error('Error in medical records:', error);
    return new Response(JSON.stringify({ 
      error: error.message || 'Internal server error' 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});