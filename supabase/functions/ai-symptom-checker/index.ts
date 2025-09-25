import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

function heuristicAnalysis(symptoms: string[], additionalInfo?: string) {
  const lower = symptoms.map((s) => s.toLowerCase());
  let severity: 'low' | 'medium' | 'high' | 'emergency' = 'medium';

  if (lower.includes('chest pain') || lower.includes('severe headache') || lower.includes('shortness of breath')) {
    severity = 'emergency';
  } else if (lower.includes('high fever') || lower.includes('breathlessness')) {
    severity = 'high';
  }

  const possible_conditions: string[] = [];
  if (lower.includes('fever') && lower.includes('cough')) possible_conditions.push('Viral upper respiratory infection');
  if (lower.includes('headache')) possible_conditions.push('Tension-type headache');
  if (lower.includes('diarrhea') || lower.includes('vomiting')) possible_conditions.push('Gastroenteritis');
  if (possible_conditions.length === 0) possible_conditions.push('Undifferentiated symptoms – monitoring advised');

  const recommendations = [
    'Rest and hydrate well',
    'Monitor symptoms for 24–48 hours',
  ];
  if (lower.includes('fever')) recommendations.push('Paracetamol for fever as directed');

  const warning_signs = [
    'Worsening pain or persistent high fever (>39°C)',
    'Difficulty breathing or chest pain',
    'Confusion, fainting, or severe weakness'
  ];

  return {
    severity_level: severity,
    possible_conditions,
    recommendations,
    warning_signs,
    seek_immediate_care: 'Seek urgent care for chest pain, severe shortness of breath, confusion, or persistent high fever.',
    followup_needed: true,
    source: 'rule_based_fallback'
  };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { symptoms, additionalInfo } = await req.json();
    const authHeader = req.headers.get('Authorization')!;
    const token = authHeader.replace('Bearer ', '');

    // Create authenticated Supabase client
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      global: { headers: { Authorization: `Bearer ${token}` } }
    });

    // Get user from token
    const { data: { user }, error: userError } = await supabase.auth.getUser(token);
    if (userError || !user) {
      throw new Error('Unauthorized');
    }

    console.log('Processing symptom check for user:', user.id);

    const openAIApiKey = Deno.env.get('OPENAI_API_KEY');
    const canUseAI = Boolean(openAIApiKey);

    // Create detailed prompt for AI analysis
    const prompt = `
You are a medical AI assistant for a rural healthcare platform. Analyze the following symptoms and provide a preliminary assessment.

SYMPTOMS: ${symptoms.join(', ')}
ADDITIONAL INFO: ${additionalInfo || 'None provided'}

Please provide:
1. Possible conditions (ranked by likelihood)
2. Severity level (low, medium, high, emergency)
3. Recommended actions
4. Warning signs to watch for
5. When to seek immediate medical attention

Important: This is for rural areas with limited healthcare access. Prioritize practical advice and clear escalation guidance.

Format your response as JSON with the following structure:
{
  "severity_level": "low|medium|high|emergency",
  "possible_conditions": ["condition1", "condition2"],
  "recommendations": ["recommendation1", "recommendation2"],
  "warning_signs": ["sign1", "sign2"],
  "seek_immediate_care": "clear guidance on when to get emergency care",
  "followup_needed": boolean
}
`;

    let analysisData: any;
    let usedFallback = false;

    if (canUseAI) {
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
                content: 'You are a medical AI assistant specialized in rural healthcare. Always provide practical, actionable advice while emphasizing the importance of professional medical consultation.'
              },
              { role: 'user', content: prompt }
            ],
            temperature: 0.3,
            max_tokens: 1000,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          console.error('OpenAI API error:', response.status, errorData);
          usedFallback = true;
          analysisData = heuristicAnalysis(symptoms, additionalInfo);
        } else {
          const aiResponse = await response.json();
          const analysisText = aiResponse.choices?.[0]?.message?.content ?? '';
          try {
            analysisData = JSON.parse(analysisText);
          } catch {
            analysisData = heuristicAnalysis(symptoms, additionalInfo);
            usedFallback = true;
          }
        }
      } catch (e) {
        console.error('OpenAI request failed:', e);
        analysisData = heuristicAnalysis(symptoms, additionalInfo);
        usedFallback = true;
      }
    } else {
      console.warn('OPENAI_API_KEY not configured, using heuristic fallback');
      analysisData = heuristicAnalysis(symptoms, additionalInfo);
      usedFallback = true;
    }

    // Save symptom check to database
    const { data: symptomCheck, error: insertError } = await supabase
      .from('symptom_checks')
      .insert({
        user_id: user.id,
        symptoms: symptoms,
        severity_level: analysisData.severity_level,
        ai_response: analysisData,
        recommendations: analysisData.recommendations
      })
      .select()
      .single();

    if (insertError) {
      console.error('Error saving symptom check:', insertError);
      throw new Error('Failed to save symptom check');
    }

    // Create notification for user
    await supabase
      .from('notifications')
      .insert({
        user_id: user.id,
        title: 'Symptom Check Complete',
        message: `Your symptom analysis is ready. Severity: ${analysisData.severity_level}`,
        type: 'system',
        data: { symptom_check_id: symptomCheck.id }
      });

    console.log('Symptom check completed successfully');

    return new Response(JSON.stringify({
      success: true,
      analysis: analysisData,
      symptom_check_id: symptomCheck.id
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Error in symptom checker:', error);
    return new Response(JSON.stringify({ 
      error: error.message || 'Internal server error' 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});