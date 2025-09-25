import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function normalizePhoneE164(input: string) {
  let v = (input || '').trim().replace(/[()\s-]/g, '');
  if (!/^\+?\d+$/.test(v)) return null;
  if (/^0\d{10}$/.test(v)) v = v.slice(1);
  if (/^\d{10}$/.test(v)) v = `+91${v}`; // default India if 10 digits
  if (!v.startsWith('+')) v = `+${v}`;
  if (!/^\+\d{8,15}$/.test(v)) return null;
  return v;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    if (req.method !== 'POST') {
      return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const TWILIO_ACCOUNT_SID = Deno.env.get('TWILIO_ACCOUNT_SID');
    const TWILIO_AUTH_TOKEN = Deno.env.get('TWILIO_AUTH_TOKEN');
    const TWILIO_MESSAGING_SERVICE_SID = Deno.env.get('TWILIO_MESSAGING_SERVICE_SID');
    const TWILIO_FROM = Deno.env.get('TWILIO_FROM');

    if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || (!TWILIO_MESSAGING_SERVICE_SID && !TWILIO_FROM)) {
      return new Response(JSON.stringify({
        error: 'Missing Twilio configuration. Provide TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and either TWILIO_MESSAGING_SERVICE_SID or TWILIO_FROM as Edge Function secrets.'
      }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const { to, body } = await req.json();
    const normalizedTo = normalizePhoneE164(to);
    if (!normalizedTo) {
      return new Response(JSON.stringify({ error: 'Invalid phone number. Use E.164 format (e.g., +919876543210).' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const url = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`;
    const form = new URLSearchParams();
    form.append('To', normalizedTo);
    if (TWILIO_MESSAGING_SERVICE_SID) {
      form.append('MessagingServiceSid', TWILIO_MESSAGING_SERVICE_SID);
    } else if (TWILIO_FROM) {
      form.append('From', TWILIO_FROM);
    }
    form.append('Body', body || 'RuralCare test: Your OTP is 123456');

    const authHeader = 'Basic ' + btoa(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`);

    const twilioResp = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': authHeader,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
    });

    const result = await twilioResp.json().catch(() => ({}));

    if (!twilioResp.ok) {
      return new Response(JSON.stringify({
        error: 'Twilio send failed',
        status: twilioResp.status,
        result
      }), { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    return new Response(JSON.stringify({
      success: true,
      sid: result.sid,
      status: result.status,
      to: result.to,
      messaging_service_sid: result.messaging_service_sid || TWILIO_MESSAGING_SERVICE_SID || null,
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (err) {
    return new Response(JSON.stringify({ error: err?.message || 'Internal error' }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
