import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Pill, Search, MapPin, Clock, AlertCircle, CheckCircle, Phone } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface Medicine {
  id: string;
  name: string;
  generic_name: string;
  form: string;
  strength: string;
  manufacturer: string;
  price: number;
}

interface PharmacyInventory {
  id: string;
  pharmacy_name: string;
  pharmacy_address: string;
  pharmacy_phone: string;
  quantity: number;
  status: string;
  medicine_id: string;
  estimated_distance?: number;
  estimated_travel_time?: number;
  medicines?: Medicine;
}

export const MedicineTracker = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const [location, setLocation] = useState("");
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [pharmacyInventory, setPharmacyInventory] = useState<PharmacyInventory[]>([]);
  const [selectedMedicine, setSelectedMedicine] = useState<Medicine | null>(null);
  const [nearbyPharmacies, setNearbyPharmacies] = useState<PharmacyInventory[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isLoadingNearby, setIsLoadingNearby] = useState(false);
  const { toast } = useToast();

  const searchMedicines = async () => {
    if (!searchQuery.trim()) {
      toast({
        title: "Search query required",
        description: "Please enter a medicine name to search",
        variant: "destructive"
      });
      return;
    }

    setIsSearching(true);
    console.log("Starting medicine search with:", { searchQuery, location });
    
    try {
      const { data, error } = await supabase.functions.invoke('medicine-tracker', {
        body: { 
          action: 'search',
          query: searchQuery,
          location: location.trim()
        }
      });

      console.log("Medicine search response:", { data, error });

      if (error) throw error;

      if (data.success) {
        setMedicines(data.medicines || []);
        setPharmacyInventory(data.pharmacyInventory || []);
        
        if (data.medicines?.length === 0) {
          toast({
            title: "No medicines found",
            description: "Try different search terms or check spelling",
          });
        }
      } else {
        throw new Error(data.error || "Search failed");
      }
    } catch (error) {
      console.error("Medicine search error:", error);
      toast({
        title: "Search failed",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive"
      });
    } finally {
      setIsSearching(false);
    }
  };

  const findNearbyPharmacies = async (medicine?: Medicine) => {
    setIsLoadingNearby(true);
    try {
      const { data, error } = await supabase.functions.invoke('medicine-tracker', {
        body: {
          action: 'nearby',
          lat: 30.2654, // Default to Nabha coordinates
          lng: 76.1575,
          medicine_id: medicine?.id
        }
      });

      if (error) throw error;

      if (data.success) {
        setNearbyPharmacies(data.pharmacies || []);
        setSelectedMedicine(medicine || null);
      } else {
        throw new Error(data.error || "Failed to find nearby pharmacies");
      }
    } catch (error) {
      toast({
        title: "Error finding pharmacies",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive"
      });
    } finally {
      setIsLoadingNearby(false);
    }
  };

  const setMedicineAlert = async (medicineId: string) => {
    try {
      const { data, error } = await supabase.functions.invoke('medicine-tracker', {
        body: {
          action: 'alert',
          medicineId,
          alertType: 'availability',
          notifyWhenAvailable: true
        }
      });

      if (error) throw error;

      if (data.success) {
        toast({
          title: "Alert set successfully",
          description: "You'll be notified when this medicine becomes available"
        });
      } else {
        throw new Error(data.error || "Failed to set alert");
      }
    } catch (error) {
      toast({
        title: "Alert setup failed",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive"
      });
    }
  };

  const getAvailabilityStatus = (quantity: number) => {
    if (quantity > 10) return { status: "In Stock", color: "bg-green-100 text-green-800" };
    if (quantity > 0) return { status: "Low Stock", color: "bg-yellow-100 text-yellow-800" };
    return { status: "Out of Stock", color: "bg-red-100 text-red-800" };
  };

  return (
    <div className="space-y-6">
      {/* Search Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Pill className="w-5 h-5" />
            Medicine Tracker
          </CardTitle>
          <CardDescription>
            Find medicine availability across pharmacies in your area
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <Input
                placeholder="Search for medicine (e.g., Paracetamol, Aspirin)"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyPress={(e) => e.key === "Enter" && searchMedicines()}
              />
            </div>
            <div>
              <Input
                placeholder="Location (optional)"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>
          </div>
          
          <div className="flex gap-2">
            <Button onClick={searchMedicines} disabled={isSearching || !searchQuery.trim()}>
              <Search className="w-4 h-4 mr-2" />
              {isSearching ? "Searching..." : "Search Medicines"}
            </Button>
            <Button variant="outline" onClick={() => findNearbyPharmacies()} disabled={isLoadingNearby}>
              <MapPin className="w-4 h-4 mr-2" />
              {isLoadingNearby ? "Loading..." : "Find Nearby"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Search Results */}
      {medicines.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Search Results</CardTitle>
            <CardDescription>Found {medicines.length} medicine(s)</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4">
              {medicines.map((medicine) => {
                const inventory = pharmacyInventory.filter(inv => inv.medicine_id === medicine.id);
                const totalStock = inventory.reduce((sum, inv) => sum + inv.quantity, 0);
                const { status, color } = getAvailabilityStatus(totalStock);

                return (
                  <div key={medicine.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
                    <div className="flex items-start justify-between">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <h3 className="font-medium">{medicine.name}</h3>
                          <Badge className={color}>{status}</Badge>
                          {medicine.generic_name && (
                            <Badge variant="outline">{medicine.generic_name}</Badge>
                          )}
                        </div>
                        
                        <div className="text-sm text-muted-foreground">
                          {medicine.form} • {medicine.strength} • {medicine.manufacturer}
                          {medicine.price && <span> • ₹{medicine.price}</span>}
                        </div>

                        {inventory.length > 0 && (
                          <div className="text-sm">
                            Available at {inventory.length} pharmacy/pharmacies
                          </div>
                        )}
                      </div>

                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => findNearbyPharmacies(medicine)}
                          disabled={isLoadingNearby}
                        >
                          <MapPin className="w-4 h-4 mr-1" />
                          Find Nearby
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setMedicineAlert(medicine.id)}
                        >
                          <AlertCircle className="w-4 h-4 mr-1" />
                          Set Alert
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Nearby Pharmacies */}
      {nearbyPharmacies.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>
              {selectedMedicine ? `${selectedMedicine.name} - Nearby Pharmacies` : "Nearby Pharmacies"}
            </CardTitle>
            <CardDescription>
              Pharmacies near you with {selectedMedicine ? "this medicine" : "available medicines"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4">
              {nearbyPharmacies.map((pharmacy) => {
                const { status, color } = getAvailabilityStatus(pharmacy.quantity);
                
                return (
                  <div key={pharmacy.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
                    <div className="flex items-start justify-between">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <h3 className="font-medium">{pharmacy.pharmacy_name}</h3>
                          <Badge className={color}>{status}</Badge>
                          <Badge variant="outline">{pharmacy.quantity} units</Badge>
                        </div>
                        
                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <MapPin className="w-4 h-4" />
                            {pharmacy.pharmacy_address}
                          </div>
                          {pharmacy.estimated_distance && (
                            <div className="flex items-center gap-1">
                              <Clock className="w-4 h-4" />
                              {pharmacy.estimated_distance.toFixed(1)} km • {pharmacy.estimated_travel_time} min
                            </div>
                          )}
                        </div>

                        {pharmacy.medicines && (
                          <div className="text-sm">
                            <strong>{pharmacy.medicines.name}</strong>
                            {pharmacy.medicines.form && ` • ${pharmacy.medicines.form}`}
                            {pharmacy.medicines.strength && ` • ${pharmacy.medicines.strength}`}
                          </div>
                        )}
                      </div>

                      {pharmacy.pharmacy_phone && (
                        <Button variant="outline" size="sm">
                          <Phone className="w-4 h-4 mr-1" />
                          Call
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};