import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Calendar, Clock, User, Stethoscope, Video, MapPin } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

interface Doctor {
  id: string;
  user_id: string;
  qualification: string;
  specialization: string;
  experience_years: number;
  consultation_fee: number;
  is_available: boolean;
  working_hours: any;
  profiles?: {
    full_name: string;
    user_id: string;
  };
}

interface Appointment {
  id: string;
  scheduled_at: string;
  doctor_id: string;
  patient_id: string;
  symptoms: string;
  status: string;
  consultation_type: string;
  duration_minutes: number;
}

export const AppointmentBooking = () => {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [selectedDoctor, setSelectedDoctor] = useState<string>("");
  const [appointmentDate, setAppointmentDate] = useState("");
  const [appointmentTime, setAppointmentTime] = useState("");
  const [symptoms, setSymptoms] = useState("");
  const [consultationType, setConsultationType] = useState<"video" | "phone">("video");
  const [isLoading, setIsLoading] = useState(false);
  const [isBooking, setIsBooking] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    fetchDoctors();
    fetchAppointments();
    
    // Set up real-time subscription for new doctors
    const doctorsChannel = supabase
      .channel('doctors-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'doctors'
        },
        () => {
          // Refetch doctors when any change occurs
          fetchDoctors();
        }
      )
      .subscribe();

    // Set up real-time subscription for profile changes (doctor names)
    const profilesChannel = supabase
      .channel('profiles-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'profiles'
        },
        () => {
          // Refetch doctors when profiles change
          fetchDoctors();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(doctorsChannel);
      supabase.removeChannel(profilesChannel);
    };
  }, []);

  const fetchDoctors = async () => {
    setIsLoading(true);
    try {
      // First fetch all available doctors
      const { data: doctorsData, error: doctorsError } = await supabase
        .from('doctors')
        .select('*')
        .eq('is_available', true)
        .order('created_at', { ascending: false });
      
      if (doctorsError) {
        console.error('Doctors fetch error:', doctorsError);
        throw doctorsError;
      }
      
      console.log('Fetched doctors:', doctorsData);
      
      if (doctorsData && doctorsData.length > 0) {
        // Then fetch their profiles separately
        const userIds = doctorsData.map(doctor => doctor.user_id);
        const { data: profilesData, error: profilesError } = await supabase
          .from('profiles')
          .select('user_id, full_name, role')
          .in('user_id', userIds)
          .eq('role', 'doctor');
        
        if (profilesError) {
          console.error('Profiles fetch error:', profilesError);
          throw profilesError;
        }
        
        console.log('Fetched profiles:', profilesData);
        
        // Combine doctors with their profiles
        const doctorsWithProfiles = doctorsData.map(doctor => ({
          ...doctor,
          profiles: profilesData?.find(profile => profile.user_id === doctor.user_id)
        }));
        
        console.log('Combined doctors with profiles:', doctorsWithProfiles);
        setDoctors(doctorsWithProfiles);
      } else {
        setDoctors([]);
        console.log('No doctors found in database');
      }
    } catch (error) {
      console.error('Error fetching doctors:', error);
      toast({
        title: "Error fetching doctors",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive"
      });
      setDoctors([]);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchAppointments = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('appointments')
        .select('*')
        .eq('patient_id', user.id)
        .order('scheduled_at', { ascending: true });
      
      if (error) throw error;
      setAppointments(data || []);
    } catch (error) {
      console.error("Error fetching appointments:", error);
    }
  };

  const bookAppointment = async () => {
    if (!user || !selectedDoctor || !appointmentDate || !appointmentTime || !symptoms.trim()) {
      toast({
        title: "Missing information",
        description: "Please fill in all required fields",
        variant: "destructive"
      });
      return;
    }

    setIsBooking(true);
    try {
      const scheduledAt = new Date(`${appointmentDate}T${appointmentTime}`);
      
      // Validate future date
      if (scheduledAt <= new Date()) {
        toast({
          title: "Invalid date/time",
          description: "Please select a future date and time",
          variant: "destructive"
        });
        setIsBooking(false);
        return;
      }

      // Check for existing appointments at the same time
      const { data: existingAppointments } = await supabase
        .from('appointments')
        .select('id')
        .eq('patient_id', user.id)
        .eq('scheduled_at', scheduledAt.toISOString())
        .neq('status', 'cancelled');

      if (existingAppointments && existingAppointments.length > 0) {
        toast({
          title: "Appointment conflict",
          description: "You already have an appointment at this time",
          variant: "destructive"
        });
        setIsBooking(false);
        return;
      }
      
      const { data, error } = await supabase.functions.invoke('appointment-manager', {
        body: {
          action: 'book',
          appointmentData: {
            doctorId: selectedDoctor,
            scheduledAt: scheduledAt,
            symptoms,
            consultationType: consultationType
          }
        }
      });

      if (error) throw error;

      if (data.success) {
        toast({
          title: "Appointment booked successfully",
          description: "You will receive a confirmation notification"
        });
        
        // Reset form
        setSelectedDoctor("");
        setAppointmentDate("");
        setAppointmentTime("");
        setSymptoms("");
        
        // Refresh appointments
        fetchAppointments();
      } else {
        throw new Error(data.error || "Booking failed");
      }
    } catch (error) {
      console.error('Appointment booking error:', error);
      toast({
        title: "Booking failed",
        description: error instanceof Error ? error.message : "Please try again later",
        variant: "destructive"
      });
    } finally {
      setIsBooking(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "scheduled": return "bg-blue-100 text-blue-800";
      case "in_progress": return "bg-green-100 text-green-800";
      case "completed": return "bg-gray-100 text-gray-800";
      case "cancelled": return "bg-red-100 text-red-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  const formatDateTime = (dateTime: string) => {
    const date = new Date(dateTime);
    return {
      date: date.toLocaleDateString(),
      time: date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
  };

  return (
    <div className="space-y-6">
      {/* Book New Appointment */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="w-5 h-5" />
            Book New Appointment
          </CardTitle>
          <CardDescription>
            Schedule a consultation with available healthcare providers
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Doctor Selection */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium">Select Doctor</label>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={fetchDoctors}
                disabled={isLoading}
                className="h-8 px-2 text-xs"
              >
                {isLoading ? "Loading..." : "Refresh"}
              </Button>
            </div>
            
            {isLoading ? (
              <div className="border rounded-md p-3 text-center text-muted-foreground">
                Loading doctors...
              </div>
            ) : doctors.length === 0 ? (
              <div className="border rounded-md p-3 text-center text-muted-foreground">
                No doctors available. Please try refreshing or contact support.
              </div>
            ) : (
              <Select value={selectedDoctor} onValueChange={setSelectedDoctor}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a doctor" />
                </SelectTrigger>
                <SelectContent>
                  {doctors.map((doctor) => (
                    <SelectItem key={doctor.id} value={doctor.id}>
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4" />
                        <div>
                          <div className="font-medium">
                            {doctor.profiles?.full_name || 'Dr. Unknown'} – {doctor.specialization}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {doctor.qualification} • {doctor.experience_years} years experience • ₹{doctor.consultation_fee}
                          </div>
                        </div>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {/* Date and Time */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Date</label>
              <Input
                type="date"
                value={appointmentDate}
                onChange={(e) => setAppointmentDate(e.target.value)}
                min={new Date().toISOString().split('T')[0]}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Time</label>
              <Input
                type="time"
                value={appointmentTime}
                onChange={(e) => setAppointmentTime(e.target.value)}
              />
            </div>
          </div>

          {/* Consultation Type */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Consultation Type</label>
            <Select value={consultationType} onValueChange={(value: "video" | "phone") => setConsultationType(value)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="video">
                  <div className="flex items-center gap-2">
                    <Video className="w-4 h-4" />
                    Video Call
                  </div>
                </SelectItem>
                <SelectItem value="phone">
                  <div className="flex items-center gap-2">
                    <Stethoscope className="w-4 h-4" />
                    Phone Call
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Symptoms */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Symptoms & Concerns</label>
            <Textarea
              placeholder="Describe your symptoms, concerns, or reason for consultation"
              value={symptoms}
              onChange={(e) => setSymptoms(e.target.value)}
              rows={3}
            />
          </div>

          <Button 
            onClick={bookAppointment} 
            disabled={isBooking || !selectedDoctor || !appointmentDate || !appointmentTime || !symptoms.trim()}
            className="w-full"
          >
            {isBooking ? "Booking..." : "Book Appointment"}
          </Button>
        </CardContent>
      </Card>

      {/* My Appointments */}
      <Card>
        <CardHeader>
          <CardTitle>My Appointments</CardTitle>
          <CardDescription>View and manage your upcoming and past appointments</CardDescription>
        </CardHeader>
        <CardContent>
          {appointments.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Calendar className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>No appointments scheduled</p>
            </div>
          ) : (
            <div className="space-y-4">
              {appointments.map((appointment) => {
                const { date, time } = formatDateTime(appointment.scheduled_at);
                return (
                  <div key={appointment.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
                    <div className="flex items-start justify-between">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <Badge className={getStatusColor(appointment.status)}>
                            {appointment.status.replace('_', ' ').toUpperCase()}
                          </Badge>
                          <Badge variant="outline">
                            {appointment.consultation_type === "video" ? <Video className="w-3 h-3 mr-1" /> : <Stethoscope className="w-3 h-3 mr-1" />}
                            {appointment.consultation_type}
                          </Badge>
                        </div>
                        
                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <Calendar className="w-4 h-4" />
                            {date}
                          </div>
                          <div className="flex items-center gap-1">
                            <Clock className="w-4 h-4" />
                            {time}
                          </div>
                          <div className="flex items-center gap-1">
                            <Clock className="w-4 h-4" />
                            {appointment.duration_minutes} min
                          </div>
                        </div>

                        <p className="text-sm">{appointment.symptoms}</p>
                      </div>

                      {appointment.status === "scheduled" && (
                        <Button variant="outline" size="sm">
                          {appointment.consultation_type === "video" ? "Join Video" : "Join Call"}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};