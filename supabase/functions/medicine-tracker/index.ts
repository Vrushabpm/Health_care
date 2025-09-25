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
    const url = new URL(req.url);
    // Parse JSON body if present (readable only once)
    let body: any = null;
    if (req.method !== 'GET') {
      try { body = await req.json(); } catch (_) { body = null; }
    }

    // Determine action from path or payload/query
    let action = url.pathname.split('/').pop() || '';
    if (!['search','nearby','availability','alert'].includes(action)) {
      action = (body?.action || url.searchParams.get('action') || '').toString();
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    console.log('Medicine tracker action:', action, { method: req.method, hasBody: !!body });

    switch (action) {
      case 'search': {
        const searchQuery = (body?.query ?? body?.q ?? url.searchParams.get('q') ?? '').toString();
        const location = (body?.location ?? url.searchParams.get('location') ?? '').toString();

        if (!searchQuery) {
          throw new Error('Search query is required');
        }

        // Search medicines
        const { data: medicines, error: medicineError } = await supabase
          .from('medicines')
          .select('*')
          .or(`name.ilike.%${searchQuery}%, generic_name.ilike.%${searchQuery}%`)
          .limit(20);

        if (medicineError) {
          throw new Error('Failed to search medicines');
        }

        // Get pharmacy inventory for found medicines
        let pharmacyInventory = [];
        if (medicines && medicines.length > 0) {
          const medicineIds = medicines.map(m => m.id);
          
          let query = supabase
            .from('pharmacy_inventory')
            .select(`
              *,
              medicines (
                name,
                generic_name,
                form,
                strength
              )
            `)
            .in('medicine_id', medicineIds)
            .eq('status', 'available')
            .gt('quantity', 0);

          // Filter by location if provided
          if (location) {
            query = query.ilike('pharmacy_address', `%${location}%`);
          }

          const { data: inventory, error: inventoryError } = await query;
          
          if (!inventoryError && inventory) {
            pharmacyInventory = inventory;
          }
        }

        return new Response(JSON.stringify({
          success: true,
          medicines,
          pharmacyInventory
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      case 'nearby': {
        const lat = parseFloat(String(body?.lat ?? url.searchParams.get('lat') ?? '0'));
        const lng = parseFloat(String(body?.lng ?? url.searchParams.get('lng') ?? '0'));
        const medicineId = (body?.medicine_id ?? body?.medicineId ?? url.searchParams.get('medicine_id') ?? null) as (string | null);

        let query = supabase
          .from('pharmacy_inventory')
          .select(`
            *,
            medicines (
              name,
              generic_name,
              form,
              strength
            )
          `)
          .eq('status', 'available')
          .gt('quantity', 0);

        if (medicineId) {
          query = query.eq('medicine_id', medicineId);
        }

        const { data: nearbyPharmacies, error } = await query.limit(50);

        if (error) {
          throw new Error('Failed to find nearby pharmacies');
        }

        // For demo purposes, we'll simulate distance calculation
        // In production, you'd use PostGIS or similar for proper geo queries
        const pharmaciesWithDistance = nearbyPharmacies?.map(pharmacy => ({
          ...pharmacy,
          estimated_distance: Math.random() * 20 + 1, // Random distance 1-20 km
          estimated_travel_time: Math.floor(Math.random() * 60 + 10) // 10-70 minutes
        })) || [];

        // Sort by distance
        pharmaciesWithDistance.sort((a, b) => a.estimated_distance - b.estimated_distance);

        return new Response(JSON.stringify({
          success: true,
          pharmacies: pharmaciesWithDistance.slice(0, 10) // Top 10 nearest
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      case 'availability': {
        const medicineId = (body?.medicine_id ?? body?.medicineId ?? url.searchParams.get('medicine_id')) as (string | null);
        
        if (!medicineId) {
          throw new Error('Medicine ID is required');
        }

        const { data: availability, error } = await supabase
          .from('pharmacy_inventory')
          .select(`
            *,
            medicines (
              name,
              generic_name,
              form,
              strength
            )
          `)
          .eq('medicine_id', medicineId)
          .eq('status', 'available')
          .gt('quantity', 0)
          .order('quantity', { ascending: false });

        if (error) {
          throw new Error('Failed to check availability');
        }

        // Calculate total availability
        const totalQuantity = availability?.reduce((sum, item) => sum + (item.quantity || 0), 0) || 0;
        const pharmacyCount = availability?.length || 0;

        return new Response(JSON.stringify({
          success: true,
          availability,
          summary: {
            total_quantity: totalQuantity,
            pharmacy_count: pharmacyCount,
            status: totalQuantity > 0 ? 'available' : 'out_of_stock'
          }
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      case 'alert': {
        const authHeader = req.headers.get('Authorization')!;
        const token = authHeader.replace('Bearer ', '');

        const supabaseAuth = createClient(supabaseUrl, supabaseServiceKey, {
          global: { headers: { Authorization: `Bearer ${token}` } }
        });

        const { data: { user }, error: userError } = await supabaseAuth.auth.getUser(token);
        if (userError || !user) {
          throw new Error('Unauthorized');
        }

        const { medicineId: mid1, medicine_id: mid2, alertType, alert_type, notifyWhenAvailable, notify_when_available } = body || {};
        const medicineId = mid1 ?? mid2;
        const finalAlertType = alertType ?? alert_type;
        const notify = notifyWhenAvailable ?? notify_when_available;

        // Create notification for medicine availability
        const { data: medicine } = await supabase
          .from('medicines')
          .select('name')
          .eq('id', medicineId)
          .single();

        if (medicine && notify) {
          await supabase
            .from('notifications')
            .insert({
              user_id: user.id,
              title: 'Medicine Alert Set',
              message: `You will be notified when ${medicine.name} becomes available`,
              type: 'medicine',
              data: { medicine_id: medicineId, alert_type: finalAlertType }
            });
        }

        return new Response(JSON.stringify({
          success: true,
          message: 'Alert set successfully'
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      default:
        throw new Error('Invalid endpoint');
    }

  } catch (error) {
    console.error('Error in medicine tracker:', error);
    return new Response(JSON.stringify({ 
      error: error.message || 'Internal server error' 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});